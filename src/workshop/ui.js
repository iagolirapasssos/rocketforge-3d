/**
 * Workbench screens: the shelf of materials, the guided steps, the actions for what is selected
 * and the "Create a new rocket" window. It owns the workbench document and its undo list.
 */
import { launchRocketNow, switchMode, syncSimControls } from '../app/controller.js';
import { createComponent, migrateConfig } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { moldOutline } from '../core/shapes.js';
import { loadConfig, state } from '../core/state.js';
import { PRESETS } from '../data/presets.js';
import { t } from '../i18n/index.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { bottleLimitPSI } from '../physics/bottle-limits.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';
import { updateTopHUD } from '../ui/hud.js';
import { closeModal, openModal, showToast } from '../ui/modals.js';
import {
  cutOrigins, cutTagPosition, endCut, enterBench, frameBench, getPose, leaveBench, markShown, pumpStroke, runCut, runStringTest, setBalance, setCut, setPose, setSelection, startCut, stopStringTest, syncBench,
} from './bench-scene.js';
import { GROUPS, SHEET_COLORS, getItem, itemsOf, CATALOG } from './catalog.js';
import { initFinCutter, openFinCutter } from './fin-cutter.js';
import * as model from './model.js';
import { clearThumbnailQueue, thumbnail } from './shelf-thumbs.js';
import { isMuted, playSound, setMuted } from './sounds.js';

const byId = (id) => document.getElementById(id);
const STORE = 'rocketforge.bench';
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (n, cls = 'ms-sm') => `<span class="ms ${cls}">${n}</span>`;

let doc = null;
let undoList = [], redoList = [];
let group = 'bottles';
let selected = null;       // piece, fin, weight or side id; 'chute' | 'guide' | 'motor'
let brush = null;          // finish item in use
let cutting = null;        // { pid, s }
let metrics = null, flight = null;
let active = false;
let testing = false;
let sliding = false;
let built = '';            // design made from the bench, to notice changes made in the editor

/* ------------------------------------------------------------------ */
/* Document changes                                                    */
/* ------------------------------------------------------------------ */

/** Applies a change with undo and updates everything. */
function commit(change, { sound = null, from = null } = {}) {
  undoList.push(JSON.stringify(doc)); if (undoList.length > 80) undoList.shift();
  redoList = [];
  const out = change(doc);
  if (sound) playSound(sound);
  refresh({ from });
  return out;
}

function step(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify(doc)); doc = JSON.parse(from.pop());
  if (!exists(selected)) selected = null;
  playSound('drop'); refresh(); frameBench();
}

const exists = (id) => !!id && (!!doc.pieces[id] || doc.fins.some(f => f.id === id) || doc.weights.some(w => w.id === id) || doc.sides.some(s => s.id === id)
  || (id === 'chute' && doc.chute) || (id === 'guide' && doc.guide) || (id === 'motor' && doc.power.kind === 'motor'));

/** Physics of a bench document without touching the screen. */
function measure(d) {
  const cfg = model.compile(d);
  if (!cfg) return null;
  const before = state.config;
  state.config = cfg;
  try { return { ...computeRocketPhysics() }; } finally { state.config = before; }
}
const stabilityOf = (d) => measure(d)?.stabilityRef ?? -9;
/** Stability in calibers as the screen shows it, so 1.00 cal already counts as 1 caliber. */
const shownMargin = (m) => Math.round(m.stabilityRef * 100) / 100;

// Older projects have no outline in their parts.
const shape = (cfg, skip = ['id', 'pid', 'outline']) => JSON.stringify(cfg.components, (k, v) => (skip.includes(k) ? undefined : v));

function refresh({ from = null } = {}) {
  if (!exists(selected)) selected = null;
  const cfg = model.compile(doc);
  metrics = flight = null;
  if (cfg) {
    // Launch settings chosen in the simulation tab stay.
    if (state.config.workbench && state.config.propulsionMode === cfg.propulsionMode) cfg.env = state.config.env;
    state.config = migrateConfig(cfg);
    built = shape(state.config);
    // The propulsion, launch and rocket panels stay open when going back to the editor.
    if (!['motor', 'env', 'rocket'].includes(state.selectedComp)) state.selectedComp = cfg.components[0].id;
    metrics = { ...computeRocketPhysics() };
    if (!model.issues(doc).length) flight = runFlightSimulation().simSummary;
    updateTopHUD();
  }
  try { localStorage.setItem(STORE, JSON.stringify(doc)); } catch { /* storage unavailable */ }
  if (!active) return;
  syncBench(doc, { from });
  setBalance(metrics && doc.fins.length ? metrics.cgRef : null, metrics?.cp);
  setSelection(selected);
  renderAll();
}

/* ------------------------------------------------------------------ */
/* Opening and leaving                                                 */
/* ------------------------------------------------------------------ */

function resetTo(d) { doc = d; undoList = []; redoList = []; selected = null; brush = null; cutting = null; }

/** True while the parts of the design are the ones the bench document makes (settings may differ). */
function sameBuild(wb) {
  const { config } = state;
  const skip = ['id', 'pid', 'outline', ...(config.benchUpgraded ? ['kit', 'overrideMass', 'overrideCG'] : [])];
  const cfg = model.compile(wb);
  return !!cfg && (cfg.propulsionMode === 'solid') === (config.propulsionMode === 'solid')
    // Files saved by version 2.3.0 kept the masses in another way.
    && shape(migrateConfig(cfg), skip) === shape(config, skip);
}

/** Called by the Workbench tab: goes on with the current rocket or asks what to build. */
export function openWorkbenchTab() {
  if (active) return;
  const wb = state.config.workbench;
  if (wb && sameBuild(wb)) {
    if (!doc || shape(state.config) !== built) resetTo(JSON.parse(JSON.stringify(wb)));
    model.keepTuning(doc, state.config);
    switchMode('bench'); return;
  }
  openNewRocket();
}

export function openNewRocket() {
  const saved = savedDoc();
  byId('new-continue').classList.toggle('hidden', !saved);
  byId('modal-new').querySelectorAll('img[data-item]').forEach(img => { if (!img.src) thumbnail(img, getItem(img.dataset.item)); });
  const sel = byId('new-example');
  sel.innerHTML = Object.keys(PRESETS).map(k => `<option value="${k}">${esc(t(`preset.${k}`))}</option>`).join('');
  openModal('modal-new');
}

function savedDoc() {
  if (doc?.stack.length || doc?.loose.length) return doc;
  try { const d = JSON.parse(localStorage.getItem(STORE) || 'null'); return d?.v === 1 && Object.keys(d.pieces).length && Object.values(d.pieces).every(p => getItem(p.item)) ? d : null; } catch { return null; }
}

function startNew(kind) {
  closeModal('modal-new');
  if (!state.webglAvailable && kind !== 'editor') { showToast(t('ws.toast.no3d')); return; }
  pushHistory();
  if (kind === 'editor') {
    const cfg = JSON.parse(JSON.stringify(PRESETS.intermediario));
    cfg.components = [createComponent('nosecone'), createComponent('bodytube', { motorMount: true })];
    delete cfg.nameKey; cfg.name = '';
    loadConfig(cfg); syncSimControls();
    switchMode('editor'); window.dispatchEvent(new Event('rf:designloaded'));
    return;
  }
  if (kind === 'continue') resetTo(JSON.parse(JSON.stringify(savedDoc())));
  else {
    const d = model.emptyDoc();
    if (kind === 'bottle') { model.addBody(d, 'pet2'); d.power.kind = 'water'; }
    if (kind === 'returnable') { model.addBody(d, 'pet15thick'); d.power.kind = 'water'; }
    if (kind === 'tube') { model.addBody(d, 'towelRoll'); d.fix = 'maskingTape'; model.doStep(d, 'power'); }
    resetTo(d);
  }
  group = kind === 'tube' ? 'noses' : 'bottles';
  if (active) { stopStringTest(); testing = false; setPose(false); refresh(); frameBench(); } else switchMode('bench');
  playSound('drop');
}

/** Pixels covered by the panels at the top and bottom of the 3D view. */
function freeArea() {
  const r = byId('viewport-container').getBoundingClientRect(), narrow = r.width < 700;
  const top = narrow ? byId('tool-test').closest('.ws-top').getBoundingClientRect().bottom - r.top : byId('bench-hint').getBoundingClientRect().bottom - r.top + 12;
  const act = byId('bench-actions');
  return { top: Math.min(top, r.height * 0.45), bottom: act.classList.contains('hidden') ? 10 : Math.min(r.bottom - act.getBoundingClientRect().top, r.height * 0.35) };
}

/** switchMode('bench') calls this. */
export function enterWorkbench() {
  if (active) return;
  if (!doc) resetTo(savedDoc() || model.emptyDoc());
  active = true;
  document.body.classList.add('bench-on');
  byId('bench-panel').classList.remove('hidden'); byId('bench-ui').classList.remove('hidden');
  enterBench({ onTap, onGrab, onDrop, onCutMove, onFrame, freeArea });
  renderShelf();
  refresh();
  setTimeout(() => { frameBench({ instant: true }); markShown(); }, 60);
}

export function leaveWorkbench() {
  if (!active) return;
  cancelCut(); testing = false;
  setPose(false);
  leaveBench();
  clearThumbnailQueue();
  active = false;
  document.body.classList.remove('bench-on');
  byId('bench-panel').classList.add('hidden'); byId('bench-ui').classList.add('hidden');
}

/* ------------------------------------------------------------------ */
/* Shelf                                                               */
/* ------------------------------------------------------------------ */

const n1 = (v) => (v >= 10 ? Math.round(v) : +v.toFixed(1)).toLocaleString();

function itemInfo(it) {
  switch (it.kind) {
    case 'body': return it.bottle ? `${n1(it.H)} cm · ${n1(it.mass)} g` : `${n1(it.R * 20)} mm · ${n1(it.mass)} g`;
    case 'sheet': return `${it.thickness.toLocaleString()} mm · ${it.gsm} g/m²`;
    case 'weight': return `${it.unit} g`;
    case 'chute': return `${it.gsm} g/m²`;
    case 'motor': { const [d, L] = model.motorSize(it.motorId); return `${n1(d * 10)} × ${n1(L * 10)} mm`; }
    default: return '';
  }
}

export function renderShelf() {
  byId('shelf-groups').innerHTML = GROUPS.map(g => `<button data-group="${g.id}" class="ws-group ${g.id === group ? 'on' : ''}" aria-pressed="${g.id === group}">${icon(g.icon, '')}<span>${t(`ws.group.${g.id}`)}</span></button>`).join('');
  renderCards();
  byId('shelf-groups').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function renderCards() {
  const q = byId('shelf-search').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const list = q ? CATALOG.filter(i => plain(t(`kit.${i.id}`)).includes(q)) : itemsOf(group);
  const used = (i) => (i.kind === 'fix' && doc?.fix === i.id) || brush === i.id || doc?.guide === i.id || doc?.chute?.item === i.id
    || (i.group === 'power' && doc?.power.kind === i.kind && (i.kind !== 'motor' || doc.power.motor === i.motorId));
  clearThumbnailQueue();
  byId('shelf-cards').innerHTML = list.length ? list.map(i => `<button data-item="${i.id}" class="ws-card ${used(i) ? 'on' : ''}"><img alt="" draggable="false" /><b>${esc(t(`kit.${i.id}`))}</b><small>${itemInfo(i)}</small></button>`).join('')
    : `<p class="p-3 text-xs text-slate-400">${t('ws.noResults')}</p>`;
  byId('shelf-cards').querySelectorAll('[data-item]').forEach(b => thumbnail(b.querySelector('img'), getItem(b.dataset.item)));
}

function showGroup(g) { if (group === g && !byId('shelf-search').value) return; group = g; byId('shelf-search').value = ''; renderShelf(); byId('shelf-cards').scrollTo?.(0, 0); }

/** Takes an item from the shelf. `drop` is { slot, x, z } when it was dragged to a place. */
function takeItem(id, drop = null) {
  const it = getItem(id);
  if (cutting) cancelCut();
  if (it.kind !== 'finish') brush = null;
  if (it.group !== 'power' && getPose()) { setPose(false); }
  const needBody = () => { if (doc.stack.length) return false; showToast(t('ws.toast.needBody')); showGroup('bottles'); return true; };
  switch (it.kind) {
    case 'body': {
      const p = commit(d => {
        const q = model.addBody(d, id, drop ? { loose: true } : {});
        if (drop?.slot != null) model.attach(d, q.id, drop.slot);
        else if (drop) { q.x = drop.x; q.z = drop.z; } else if (it.nose && d.stack.length && !noseDone(d)) model.attach(d, q.id, 0);
        else if (it.tail && model.isPressureBottle(d.pieces[d.stack[d.stack.length - 1]] || q)) model.attach(d, q.id, d.stack.length);
        return q;
      }, { sound: 'drop' });
      select(p.id); frameBench();
      break;
    }
    case 'sheet': if (!needBody()) cutFins(id); break;
    case 'weight': if (!needBody()) select(commit(d => model.addWeight(d, id), { sound: 'drop' }).id); break;
    case 'chute': if (!needBody()) { commit(d => { d.chute = { item: id, size: it.size }; }, { sound: 'drop' }); select('chute'); } break;
    case 'fix': commit(d => { d.fix = id; }, { sound: it.bead ? 'drop' : 'tape' }); showToast(t('ws.fix.hint', { name: t(`kit.${id}`) })); break;
    case 'guide': if (!needBody()) { commit(d => { d.guide = id; }, { sound: 'snap' }); select('guide'); } break;
    case 'finish':
      brush = brush === id ? null : id;
      if (brush && doc.pieces[selected]) paint(selected);
      renderAll();
      break;
    case 'water': case 'vinegar':
      if (needBody()) break;
      commit(d => { d.power.kind = it.kind; }, { sound: 'pour' }); select(null);
      if (model.mainBottle(doc)) setPose(true);
      break;
    case 'motor': if (!needBody()) { commit(d => { Object.assign(d.power, { kind: 'motor', motor: it.motorId }); }, { sound: 'snap' }); select('motor'); } break;
    default:
  }
  renderCardsState();
}

function renderCardsState() { if (!byId('shelf-search').value) { const el = byId('shelf-cards'), y = el.scrollTop, x = el.scrollLeft; renderCards(); el.scrollTop = y; el.scrollLeft = x; } }

const noseDone = (d) => !!model.buildSteps(d).find(s => s.id === 'nose')?.done;

function paint(pid) {
  commit(d => { d.pieces[pid].finish = brush; }, { sound: getItem(brush).can ? 'spray' : 'tape' });
}

/** Cards can also be dragged onto the bench. */
function bindShelfDrag() {
  const el = byId('shelf-cards');
  let d = null;
  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-item]');
    if (b && !e.button) d = { id: b.dataset.item, x: e.clientX, y: e.clientY, img: b.querySelector('img').src, ghost: null };
  });
  window.addEventListener('pointermove', (e) => {
    if (!d) return;
    if (!d.ghost && e.pointerType === 'mouse' && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) {
      d.ghost = document.createElement('img'); d.ghost.className = 'ws-ghost'; d.ghost.src = d.img; document.body.append(d.ghost);
    }
    if (d.ghost) { d.ghost.style.left = `${e.clientX}px`; d.ghost.style.top = `${e.clientY}px`; }
  });
  const drop = async (e) => {
    const k = d; d = null;
    if (!k?.ghost) return;
    k.ghost.remove();
    const r = byId('viewport-container').getBoundingClientRect();
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    if (e.type !== 'pointerup' || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    const { pointOnPlane, slotAt } = await import('./bench-scene.js');
    const pt = pointOnPlane(e, 6);
    takeItem(k.id, getItem(k.id).kind === 'body' && pt ? { slot: doc.stack.length ? slotAt(pt) : 0, x: +Math.max(-45, Math.min(45, pt.x)).toFixed(1), z: +Math.max(18, Math.min(44, pt.z)).toFixed(1) } : null);
  };
  window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
}
let suppressClick = false;

/* ------------------------------------------------------------------ */
/* What the hands do on the bench                                      */
/* ------------------------------------------------------------------ */

function select(id) { selected = exists(id) ? id : null; setSelection(selected); renderActions(); }

function onTap(hit) {
  if (testing) return;
  const id = hit?.pid || hit?.part || null;
  if (brush && hit?.pid) { paint(hit.pid); return; }
  select(id);
}
function onGrab(pid) { select(pid); }
function onDrop(pid, { slot, x, z }) {
  if (slot != null) {
    const same = doc.stack.indexOf(pid) === slot && doc.stack.includes(pid);
    if (same) refresh(); else { commit(d => model.attach(d, pid, slot >= d.stack.indexOf(pid) && d.stack.includes(pid) ? slot + 1 : slot), { sound: 'tape' }); }
  } else commit(d => { model.detach(d, pid); d.pieces[pid].x = Math.max(-44, Math.min(44, x)); d.pieces[pid].z = Math.min(42, z); }, { sound: 'drop' });
  select(pid);
}

/* ---- cutting ---- */

function beginCut(pid, s = null) {
  const p = doc.pieces[pid];
  if (!p || !model.canCut(p)) { showToast(t('ws.toast.noCut')); return; }
  setPose(false); brush = null;
  const cuts = model.suggestedCuts(p);
  cutting = { pid, s: s ?? cuts[0]?.s ?? model.pieceInfo(p).L / 2 };
  select(pid);
  startCut(pid, cutting.s);
  renderAll();
}
function onCutMove(s) {
  if (!cutting) return;
  const [lo, hi] = model.cutLimits(doc.pieces[cutting.pid]);
  cutting.s = Math.round(Math.max(lo, Math.min(hi, s)) * 10) / 10;
  setCut(cutting.s); updateCutBar();
}
function cancelCut() { if (!cutting) return; cutting = null; endCut(); byId('cut-tag').classList.add('hidden'); if (active) renderAll(); }
function doCut() {
  if (!cutting || cutting.running) return;
  const { pid, s } = cutting;
  cutting.running = true;
  playSound('cut'); renderActions();
  runCut(() => {
    cutting = null; byId('cut-tag').classList.add('hidden');
    let parts;
    const p = doc.pieces[pid], wasLoose = doc.loose.includes(pid);
    delete p.x; delete p.z;
    undoList.push(JSON.stringify(doc)); redoList = [];
    // Work out the origins while the scene still shows the whole piece.
    const spare = cutOrigins(pid, s, 'a', 'b');
    parts = model.cutPiece(doc, pid, s);
    const from = { [parts[0].id]: spare.a, [parts[1].id]: spare.b };
    playSound('snap');
    // The part with the neck, or the longer one, is the useful one.
    const useful = parts.find(q => model.pieceInfo(q).hasMouth) || parts.reduce((a, b) => (model.pieceInfo(a).L > model.pieceInfo(b).L ? a : b));
    selected = wasLoose ? useful.id : null;
    refresh({ from }); frameBench();
  });
}
function onFrame() {
  if (!cutting) return;
  const at = cutTagPosition(), tag = byId('cut-tag');
  if (!at) return;
  tag.classList.remove('hidden');
  tag.style.left = `${at.x}px`; tag.style.top = `${at.y}px`;
}

/* ---- fins ---- */

function cutFins(sheetId, edit = null, on = null) {
  const host = on || edit?.on || model.defaultFinHost(doc);
  const size = model.finSizeFor(doc, host), it = getItem(sheetId);
  // Behind the bottle that is filled there is no wall to glue on, so its fins start out molded.
  const mold = model.canMold(doc, host) ? {
    on: edit ? !!edit.molded : host === model.mainBottle(doc) || !!getItem(doc.pieces[host].item).tail, size: model.finSizeFor(doc, host, true), flat: size,
    line: (root) => model.finPlace(doc, { on: host, molded: true, offset: edit?.offset || 0, points: [[0, 0], [root / 2, 1], [root, 0]] }).line,
  } : null;
  openFinCutter({
    sheet: sheetId, color: edit ? edit.color : it.colors ? it.look.tone : null, points: edit?.points || null, count: edit?.count || 3, ...size, mold,
    stability: (f) => {
      const d = JSON.parse(JSON.stringify(doc));
      d.fins = d.fins.filter(k => k.id !== edit?.id);
      model.addFins(d, { ...f, on: host });
      return stabilityOf(d);
    },
    onDone: (f) => {
      const made = commit(d => {
        if (edit) { const k = d.fins.find(q => q.id === edit.id); Object.assign(k, f); if (!f.molded) delete k.molded; return k; }
        return model.addFins(d, { ...f, on: host });
      }, { sound: 'tape' });
      select(made?.id); frameBench();
    },
  });
}

/* ------------------------------------------------------------------ */
/* Guided steps                                                        */
/* ------------------------------------------------------------------ */

const next = () => model.nextStep(doc, doc.stack.length && doc.fins.length && metrics ? shownMargin(metrics) : null);

/** Guides the hands of the builder through the next step. */
function letsGo() {
  const s = next();
  const main = model.mainBottle(doc);
  const bottleItem = main && doc.pieces[main].item;
  switch (s) {
    case 'body': showGroup('bottles'); break;
    case 'nose':
      if (!bottleItem) { showGroup('noses'); break; }
      { const ready = looseWith(p => model.pieceInfo(p).hasMouth && !model.pieceInfo(p).whole); if (ready) { mount(ready, 0); break; } }
      cutBottle(bottleItem, 'nose');
      break;
    case 'skirt': {
      const ring = looseWith(p => !model.pieceInfo(p).hasMouth && p.y0 > 1 && model.pieceInfo(p).L >= 6 && model.pieceInfo(p).L <= 15);
      if (ring) { mount(ring, doc.stack.length); break; }
      const rest = looseWith(p => !model.pieceInfo(p).hasMouth && model.pieceInfo(p).L > 9 && getItem(p.item).bottle);
      if (rest) { const cut = model.suggestedCuts(doc.pieces[rest]); beginCut(rest, (cut.find(c => c.key === 'base') || cut[0])?.s); } else cutBottle(bottleItem, 'nose');
      break;
    }
    case 'fins': showGroup('fins'); break;
    case 'weight': if (doc.weights.length) { select(doc.weights[0].id); } showGroup('weights'); break;
    case 'power': showGroup('power'); break;
    default: launch();
  }
}
const looseWith = (test) => doc.loose.find(id => test(doc.pieces[id])) || null;

function mount(id, index) { commit(d => model.attach(d, id, index), { sound: 'tape' }); select(id); frameBench(); }

function cutBottle(itemId, key) {
  let id = looseWith(p => p.item === itemId && model.pieceInfo(p).whole);
  if (!id) id = commit(d => { const p = model.addBody(d, itemId, { loose: true }); p.flip = false; return p; }, { sound: 'drop' }).id;
  setTimeout(() => { if (active && doc.pieces[id]) beginCut(id, model.suggestedCuts(doc.pieces[id]).find(c => c.key === key)?.s); }, 620);
}

function doForMe() {
  const s = next();
  if (!s) { launch(); return; }
  if (s === 'weight') { balance(); return; }
  const ids = commit(d => model.doStep(d, s), { sound: s === 'fins' || s === 'nose' || s === 'skirt' ? 'tape' : 'drop' });
  select(ids[0] || null);
  if (s === 'power' && doc.power.kind === 'water') setPose(true); else frameBench();
}

function balance() {
  const before = JSON.stringify(doc);
  const g = model.balanceWeight(doc, stabilityOf);
  if (g == null) { doc = JSON.parse(before); showToast(t('ws.toast.cannotBalance')); return; }
  undoList.push(before); redoList = [];
  playSound('drop'); refresh();
  select(doc.weights.find(w => !getItem(w.item).payload)?.id);
  showToast(t('ws.toast.balanced', { g }));
}

function launch() {
  const iss = model.issues(doc);
  if (iss.length) { showToast(t(`ws.issue.${iss[0]}`)); showGroup(iss[0] === 'body' ? 'bottles' : iss[0] === 'bottle' ? 'bottles' : 'power'); return; }
  playSound('done');
  syncSimControls();
  launchRocketNow();
}

function stringTest() {
  if (testing) { testing = false; stopStringTest(); renderAll(); return; }
  if (!metrics) { showToast(t('ws.issue.body')); return; }
  cancelCut(); testing = true; select(null); setPose(false);
  const s = metrics.stabilityRef;
  runStringTest(s, metrics.cgRef, () => { testing = false; showToast(t(s >= 0.5 ? 'ws.test.good' : 'ws.test.bad')); renderAll(); });
  renderAll();
}

/* ------------------------------------------------------------------ */
/* Drawing the panels                                                  */
/* ------------------------------------------------------------------ */

function renderAll() { renderSteps(); renderGauge(); renderActions(); renderTools(); }

function renderSteps() {
  const stab = doc.fins.length && metrics ? shownMargin(metrics) : null;
  const cur = model.nextStep(doc, stab);
  byId('bench-steps').innerHTML = model.buildSteps(doc, stab).map(s => `<button data-step="${s.id}" class="ws-step ${s.done ? 'done' : ''} ${s.id === cur ? 'now' : ''}">${icon(s.done ? 'check_circle' : s.id === cur ? 'radio_button_checked' : 'radio_button_unchecked')}${t(`ws.step.${s.id}`)}</button>`).join('');
  const box = byId('bench-hint');
  const bottle = !!model.mainBottle(doc);
  let text, buttons = '';
  if (testing) text = t('ws.test.running');
  else if (cutting) text = t('ws.cut.title');
  else if (brush) text = t('ws.paint.hint');
  else {
    text = t(cur ? (cur === 'nose' && !bottle ? 'ws.do.noseTube' : `ws.do.${cur}`) : 'ws.do.done');
    const go = cur === 'nose' && bottle ? 'ws.cutHere' : 'ws.letsGo';
    if (cur) buttons = `<button data-go class="btn-ui btn-primary h-8">${t(go)}</button><button data-auto class="btn-ui h-8">${icon('auto_fix_high')}${t('ws.doForMe')}</button>`;
    if (cur === 'skirt') buttons += `<button data-noskirt class="btn-ui h-8">${icon('polyline')}${t('ws.noSkirt')}</button>`;
  }
  box.innerHTML = `<p>${text}</p>${buttons ? `<div class="flex flex-wrap gap-1.5">${buttons}</div>` : ''}`;
}

function renderGauge() {
  const m = metrics;
  const liquid = state.config.propulsionMode !== 'solid';
  byId('gauge-mass').textContent = m ? `${Math.round(liquid ? m.totalMassDry : m.totalMassWet)} g` : '0 g';
  byId('gauge-len').textContent = m ? `${m.totalLength.toFixed(1)} cm` : '0 cm';
  byId('gauge-far-label').textContent = t(liquid ? 'ws.gauge.range' : 'ws.gauge.height');
  byId('gauge-far').textContent = flight && doc.fins.length && m.stabilityRef >= 0.3 ? `${Math.round(liquid ? flight.range : flight.apogeeAlt)} m` : '-';
  const s = m && doc.fins.length ? shownMargin(m) : m ? Math.min(m.stabilityRef, 0) : null;
  const key = s == null ? 'none' : s < 0.3 ? 'bad' : s < 1 ? 'almost' : s <= 3 ? 'good' : 'over';
  const el = byId('gauge-stab');
  el.dataset.level = key;
  el.querySelector('i').style.left = `${s == null ? 0 : Math.max(3, Math.min(97, (s + 1) / 5 * 100))}%`;
  el.querySelector('span').textContent = t(`ws.stab.${key}`);
  byId('bench-launch').classList.toggle('opacity-50', !!model.issues(doc).length);
}

function renderTools() {
  byId('tool-undo').disabled = !undoList.length; byId('tool-redo').disabled = !redoList.length;
  byId('tool-sound').innerHTML = icon(isMuted() ? 'volume_off' : 'volume_up');
  byId('tool-test').classList.toggle('active', testing);
  byId('tool-stand').title = t(getPose() ? 'ws.view.lay' : 'ws.view.stand');
  byId('tool-stand').innerHTML = icon(getPose() ? 'align_horizontal_center' : 'vertical_align_top');
}

const btn = (act, ic, key, cls = '') => `<button data-act="${act}" class="btn-ui h-8 ${cls}">${icon(ic)}${t(key)}</button>`;
const slider = (id, label, value, min, max, stepBy, unit) => `<label class="ws-slider"><span>${label}<b id="${id}-val">${value} ${unit}</b></span><input id="${id}" type="range" min="${min}" max="${max}" step="${stepBy}" value="${value}" data-unit="${unit}" /></label>`;
const counter = (act, label, v) => `<span class="ws-count"><small>${label}</small><button data-act="${act}-" class="btn-ui h-8 w-8 px-0" aria-label="-">${icon('remove')}</button><b>${v}</b><button data-act="${act}+" class="btn-ui h-8 w-8 px-0" aria-label="+">${icon('add')}</button></span>`;

/** Area of one fin (cm²), with the part of a molded fin that reaches down to the body. */
const finArea = (f) => model.finMetrics(moldOutline(f.points, model.finPlace(doc, f)?.line)).area;

function renderActions() {
  if (sliding) return; // keep the slider under the finger
  const el = byId('bench-actions');
  let title = '', body = '';
  if (cutting) {
    const p = doc.pieces[cutting.pid];
    body = `${model.suggestedCuts(p).map(c => `<button data-cutat="${c.s}" class="btn-ui h-8">${t(`ws.cut.${c.key}`)}</button>`).join('')}
      <input id="cut-slider" type="range" min="0" max="${model.pieceInfo(p).L.toFixed(1)}" step="0.1" value="${cutting.s}" class="min-w-[120px] flex-1" aria-label="${t('ws.act.cut')}" />
      ${btn('cut-go', 'content_cut', 'ws.act.cut', 'btn-primary')}${btn('cut-cancel', 'close', 'ws.act.cancel')}`;
    title = `<b>${esc(t(`kit.${p.item}`))}</b><small id="cut-label"></small>`;
  } else if (doc.pieces[selected]) ({ title, body } = pieceActions(doc.pieces[selected]));
  else if (doc.fins.some(f => f.id === selected)) {
    const f = doc.fins.find(q => q.id === selected);
    title = `<b>${esc(t(`kit.${f.sheet}`))}</b><small>${(finArea(f) * getItem(f.sheet).gsm / 10000 * f.count).toFixed(1)} g</small>`;
    const free = doc.pieces[f.on] ? model.straightRange(doc.pieces[f.on]) : [0, 1];
    body = `${counter('fins', t('ws.fins.count'), f.count)}${slider('sl-finoff', t('ws.fins.offset'), f.offset || 0, 0, Math.max(1, Math.round(free[1] - free[0])), 0.5, 'cm')}${btn('fins-edit', 'edit', 'ws.act.editFins')}
      ${getItem(f.sheet).colors ? `<span class="flex gap-1">${SHEET_COLORS.map(c => `<button data-fincol="${c}" class="ws-swatch ${f.color === c ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('')}</span>` : ''}${btn('part-trash', 'delete', 'ws.act.trash', 'text-rose-300')}`;
  } else if (doc.weights.some(w => w.id === selected)) {
    const w = doc.weights.find(q => q.id === selected), it = getItem(w.item);
    title = `<b>${esc(t(`kit.${w.item}`))}</b><small>${w.grams} g</small>`;
    body = `${slider('sl-weight', t('ws.weight.grams'), w.grams, it.unit, Math.max(200, Math.ceil(w.grams / it.unit) * it.unit, it.unit * 10), it.unit, 'g')}${btn('balance', 'balance', 'ws.act.balance')}${btn('part-trash', 'delete', 'ws.act.trash', 'text-rose-300')}`;
  } else if (selected === 'chute') {
    const it = getItem(doc.chute.item);
    title = `<b>${esc(t(`kit.${it.id}`))}</b>`;
    body = `${slider('sl-chute', t(it.streamer ? 'ws.chute.long' : 'ws.chute.size'), doc.chute.size, it.streamer ? 40 : 20, it.streamer ? 400 : 150, 5, 'cm')}${btn('part-trash', 'delete', 'ws.act.trash', 'text-rose-300')}`;
  } else if (selected === 'guide') {
    title = `<b>${esc(t(`kit.${doc.guide}`))}</b>`; body = btn('part-trash', 'delete', 'ws.act.trash', 'text-rose-300');
  } else if (doc.power.kind && doc.stack.length && (selected === 'motor' || group === 'power' || getPose())) ({ title, body } = powerActions());
  el.classList.toggle('hidden', !body);
  el.innerHTML = body ? `<div class="ws-title">${title}</div><div class="ws-row">${body}</div>` : '';
  if (cutting) updateCutBar();
}

function pieceActions(p) {
  const i = model.pieceInfo(p), it = i.item, loose = doc.loose.includes(p.id), at = doc.stack.indexOf(p.id);
  const side = doc.sides.find(s => s.stack.includes(p.id));
  const out = [];
  if (loose && doc.stack.length) out.push(btn('front', 'first_page', 'ws.act.front', 'btn-primary'), btn('back', 'last_page', 'ws.act.back'));
  else if (loose) out.push(btn('front', 'first_page', 'ws.act.front', 'btn-primary'));
  if (model.canCut(p)) out.push(btn('cut', 'content_cut', 'ws.act.cut'));
  if (!side) out.push(btn('flip', 'swap_horiz', 'ws.act.flip'));
  if (loose && doc.stack.length) out.push(btn('sides', 'splitscreen', 'ws.act.sides'));
  if (side) {
    out.push(counter('sides', t('ws.sides.count'), side.count));
    if (doc.power.kind === 'motor' && model.motorTube(doc, side.stack)) out.push(`<button data-act="side-motor" class="btn-ui h-8 ${side.motor ? 'active' : ''}">${icon('local_fire_department')}${t('ws.act.motorSides')}</button>`);
  }
  if (at > 0) {
    const j = model.joint({ ...doc.pieces[doc.stack[at - 1]] }, { ...p, slide: 0 }).overlap;
    out.push(slider('sl-slide', t('ws.slide'), +(j - (p.slide || 0)).toFixed(1), 0, +(j + 6).toFixed(1), 0.5, 'cm'));
  }
  if (at >= 0 && model.isPressureBottle(p)) out.push(btn('join', 'add_link', 'ws.act.join', 'btn-primary'));
  if (!loose) out.push(btn('take-off', 'eject', 'ws.act.takeOff'));
  if (i.hasMouth) out.push(btn('cap', 'radio_button_unchecked', p.cap ? 'ws.act.capOff' : 'ws.act.capOn'));
  if (it.look.label && !p.finish && it.bottle) out.push(btn('label', 'label', p.label ? 'ws.act.labelOff' : 'ws.act.labelOn'));
  if (loose && !i.solid && sheetOf(it) && model.straightRange(p)[1] - model.straightRange(p)[0] > 5) out.push(btn('make-fins', 'polyline', 'ws.act.makeFins'));
  if (p.finish) out.push(btn('unpaint', 'format_color_reset', 'ws.act.unpaint'));
  out.push(btn('copy', 'content_copy', 'ws.act.copy'), btn('trash', 'delete', 'ws.act.trash', 'text-rose-300'));
  return { title: `<b>${esc(t(`kit.${p.item}`))}</b><small>${i.L.toFixed(1)} cm · ${(i.mass + model.finishMass(p)).toFixed(1)} g</small>`, body: out.join('') };
}

const sheetOf = (it) => (it.bottle ? 'petSheet' : it.look.surface === 'can' ? 'canSheet' : it.look.surface === 'spiral' || it.look.surface === 'cardstock' ? 'cerealBox' : null);

function powerActions() {
  const pw = doc.power, iss = model.issues(doc);
  const id = pw.kind === 'motor' ? itemsOf('power').find(i => i.motorId === pw.motor)?.id : pw.kind === 'vinegar' ? 'vinegarSoda' : 'waterPump';
  const title = `<b>${esc(t(`kit.${id}`))}</b>`;
  if (iss.length) return { title, body: `<p class="text-xs text-amber-200">${t(`ws.issue.${iss[0]}`)}</p>` };
  if (pw.kind === 'motor') return { title, body: slider('sl-delay', t('ws.power.delay'), pw.delay, 0, 8, 1, 's') + btn('no-power', 'delete', 'ws.act.trash', 'text-rose-300') };
  const many = doc.stack.filter(q => model.isPressureBottle(doc.pieces[q])).length > 1;
  const splice = many ? `<button data-act="splice" class="btn-ui h-8 ${pw.spliced ? 'active' : ''}">${icon('link')}${t('ws.power.spliced')}</button>` : '';
  if (pw.kind === 'vinegar') return { title, body: `<p class="text-xs text-slate-300">${state.config.pet.vinegarML} ml + ${state.config.pet.bakingSodaG} g · ${Math.round(state.config.pet.pressurePSI)} PSI</p>${splice}` };
  return { title, body: `${slider('sl-water', t('ws.power.water'), pw.waterPct, 0, 80, 1, '%')}
    <span class="ws-count"><small>${t('ws.power.pressure')}</small><b class="min-w-[58px]">${pw.psi} PSI</b></span>${btn('pump', 'keyboard_double_arrow_down', 'ws.act.pump', 'btn-primary')}${btn('release', 'air', 'ws.act.release')}${splice}` };
}

function updateCutBar() {
  if (!cutting) return;
  const L = model.pieceInfo(doc.pieces[cutting.pid]).L, s = cutting.s;
  const txt = t('ws.cut.tag', { a: s.toFixed(1), b: (L - s).toFixed(1) });
  byId('cut-tag').textContent = txt;
  const lab = byId('cut-label'); if (lab) lab.textContent = txt;
  const sl = byId('cut-slider'); if (sl && document.activeElement !== sl) sl.value = s;
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

function onAction(act) {
  const id = selected, p = doc.pieces[id];
  const f = doc.fins.find(q => q.id === id), side = doc.sides.find(s => p && s.stack.includes(id));
  switch (act) {
    case 'front': if (doc.stack.length || p) mount(id, 0); break;
    case 'back': mount(id, doc.stack.length); break;
    case 'sides': commit(d => model.attachSide(d, id, 2), { sound: 'tape' }); select(id); frameBench(); break;
    case 'cut': beginCut(id); break;
    case 'cut-go': doCut(); break;
    case 'cut-cancel': cancelCut(); break;
    case 'flip': commit(d => model.flipPiece(d, id), { sound: 'drop' }); break;
    case 'take-off': commit(d => model.detach(d, id), { sound: 'snap' }); select(id); frameBench(); break;
    case 'join': commit(d => model.joinBottle(d, id), { sound: 'tape' }); select(id); frameBench(); break;
    case 'cap': commit(d => { d.pieces[id].cap = !p.cap; }, { sound: 'snap' }); break;
    case 'label': commit(d => { d.pieces[id].label = !p.label; }, { sound: 'tape' }); break;
    case 'unpaint': commit(d => { d.pieces[id].finish = null; }, { sound: 'tape' }); break;
    case 'make-fins': { if (!doc.stack.length) { showToast(t('ws.toast.needBody')); break; } const sh = sheetOf(getItem(p.item)); cutFins(sh); break; }
    case 'copy': { const q = commit(d => { const k = { ...JSON.parse(JSON.stringify(p)), id: model.newPiece(getItem(p.item)).id, slide: 0 }; delete k.x; delete k.z; d.pieces[k.id] = k; d.loose.push(k.id); return k; }, { sound: 'drop' }); select(q.id); frameBench(); break; }
    case 'trash': commit(d => model.discard(d, id), { sound: 'trash' }); frameBench(); break;
    case 'sides-': case 'sides+': commit(d => { const s = d.sides.find(q => q.id === side.id); s.count = Math.max(1, Math.min(6, s.count + (act.endsWith('+') ? 1 : -1))); }, { sound: 'tape' }); break;
    case 'side-motor': commit(d => { const s = d.sides.find(q => q.id === side.id); s.motor = !s.motor; }, { sound: 'snap' }); break;
    case 'fins-': case 'fins+': commit(d => { const k = d.fins.find(q => q.id === id); k.count = Math.max(2, Math.min(8, k.count + (act.endsWith('+') ? 1 : -1))); }, { sound: 'tape' }); break;
    case 'fins-edit': cutFins(f.sheet, f); break;
    case 'balance': balance(); break;
    case 'part-trash':
      commit(d => { d.fins = d.fins.filter(q => q.id !== id); d.weights = d.weights.filter(q => q.id !== id); if (id === 'chute') d.chute = null; if (id === 'guide') d.guide = null; }, { sound: 'trash' });
      renderCardsState(); break;
    case 'no-power': commit(d => { d.power.kind = null; }, { sound: 'trash' }); renderCardsState(); break;
    case 'splice': commit(d => { d.power.spliced = !d.power.spliced; }, { sound: 'snap' }); break;
    case 'pump': pumpStroke(); setPose(true); commit(d => { d.power.psi = Math.min(bottleLimitPSI(state.config.pet), d.power.psi + 5); }, { sound: 'pump' }); break;
    case 'release': commit(d => { d.power.psi = Math.max(20, d.power.psi - 10); }, { sound: 'spray' }); break;
    default:
  }
}

function onSlide(e) {
  const el = e.target, v = parseFloat(el.value);
  if (el.id === 'cut-slider') { onCutMove(v); return; }
  const val = byId(`${el.id}-val`); if (val) val.textContent = `${v} ${el.dataset.unit}`;
  // One undo step for the whole drag.
  if (!sliding) { undoList.push(JSON.stringify(doc)); redoList = []; sliding = true; }
  const p = doc.pieces[selected];
  if (el.id === 'sl-finoff') doc.fins.find(q => q.id === selected).offset = v;
  if (el.id === 'sl-weight') doc.weights.find(q => q.id === selected).grams = v;
  if (el.id === 'sl-chute') doc.chute.size = v;
  if (el.id === 'sl-water') doc.power.waterPct = v;
  if (el.id === 'sl-delay') doc.power.delay = v;
  if (el.id === 'sl-slide') { const at = doc.stack.indexOf(selected); p.slide = +(model.joint(doc.pieces[doc.stack[at - 1]], { ...p, slide: 0 }).overlap - v).toFixed(1); }
  refresh();
}

export function initWorkbench() {
  if (!byId('bench-panel')) return;
  initFinCutter();
  byId('btn-new').addEventListener('click', openNewRocket);
  byId('tab-bench').addEventListener('click', openWorkbenchTab);
  byId('modal-new').addEventListener('click', (e) => { const k = e.target.closest('[data-new]')?.dataset.new; if (k) startNew(k); });
  byId('new-example-open').addEventListener('click', () => {
    closeModal('modal-new');
    const sel = byId('preset-select');
    if (state.currentMode === 'bench') switchMode('editor');
    sel.value = byId('new-example').value; sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  byId('shelf-groups').addEventListener('click', (e) => { const g = e.target.closest('[data-group]')?.dataset.group; if (g) { if (g !== 'finish') brush = null; showGroup(g); renderAll(); } });
  byId('shelf-cards').addEventListener('click', (e) => { const id = e.target.closest('[data-item]')?.dataset.item; if (id && !suppressClick) takeItem(id); });
  byId('shelf-search').addEventListener('input', renderCards);
  bindShelfDrag();
  byId('bench-steps').addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]')?.dataset.step;
    if (s) showGroup({ body: 'bottles', nose: model.mainBottle(doc) ? 'bottles' : 'noses', skirt: 'bottles', fins: 'fins', weight: 'weights', power: 'power' }[s]);
  });
  byId('bench-hint').addEventListener('click', (e) => { if (e.target.closest('[data-noskirt]')) { commit(d => { d.noSkirt = true; }); showGroup('fins'); } else if (e.target.closest('[data-go]')) letsGo(); else if (e.target.closest('[data-auto]')) doForMe(); });
  const actions = byId('bench-actions');
  actions.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act], [data-cutat], [data-fincol]');
    if (!b) return;
    if (b.dataset.cutat) onCutMove(parseFloat(b.dataset.cutat));
    else if (b.dataset.fincol) commit(d => { d.fins.find(q => q.id === selected).color = b.dataset.fincol; }, { sound: 'spray' });
    else onAction(b.dataset.act);
  });
  actions.addEventListener('input', onSlide);
  actions.addEventListener('change', (e) => { if (e.target.type === 'range' && e.target.id !== 'cut-slider') { sliding = false; renderAll(); } });
  byId('tool-undo').addEventListener('click', () => { cancelCut(); step(undoList, redoList); });
  byId('tool-redo').addEventListener('click', () => { cancelCut(); step(redoList, undoList); });
  byId('tool-frame').addEventListener('click', () => frameBench());
  byId('tool-stand').addEventListener('click', () => { if (!doc.stack.length) return; cancelCut(); setPose(!getPose()); renderAll(); });
  byId('tool-test').addEventListener('click', stringTest);
  byId('tool-sound').addEventListener('click', () => { setMuted(!isMuted()); renderTools(); });
  byId('bench-launch').addEventListener('click', launch);
  byId('bench-to-editor').addEventListener('click', () => { switchMode('editor'); window.dispatchEvent(new Event('rf:designloaded')); showToast(t('ws.toast.openedInEditor')); });
  window.addEventListener('keydown', (e) => {
    if (!active || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) step(redoList, undoList); else step(undoList, redoList); }
    if (e.key === 'Escape') { if (cutting) cancelCut(); else { brush = null; select(null); renderAll(); } }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected && !cutting) onAction(doc.pieces[selected] ? 'trash' : selected === 'motor' ? 'no-power' : 'part-trash');
  });
  window.addEventListener('rf:languagechange', () => { if (active) { renderShelf(); renderAll(); } });
}
