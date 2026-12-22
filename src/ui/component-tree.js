/**
 * Component tree (left panel): shows the rocket structure and lets the user add, remove,
 * reorder and duplicate components, like the OpenRocket component tree.
 */
import { onComponentPicked } from './layout.js';
import { refreshAll } from '../app/controller.js';
import { rocketName, state } from '../core/state.js';
import {
  AXIAL_TYPES, CHILD_TYPES, COMPONENT_META,
  addComponent, duplicateComponent, findComponent, moveComponent, removeComponent,
} from '../core/components.js';
import { canRedo, canUndo, discardLastHistory, pushHistory, redo, undo } from '../core/history.js';
import { getMotor } from '../data/motors.js';
import { t } from '../i18n/index.js';
import { renderInspector } from './inspector/index.js';
import { showToast } from './modals.js';

/** Display name of a component: its own name or the translated type name. */
export function componentLabel(c) {
  return c.name || (c.nameKey ? t(c.nameKey) : t(`comp.${c.type}`));
}

function subtitle(c) {
  const cfg = state.config;
  switch (c.type) {
    case 'nosecone': return `${c.length} cm · ${t(`profile.${c.profile}`)}${c.ballast ? ` · ${c.ballast} g` : ''}`;
    case 'bodytube': return c.style === 'refpet' ? t('tree.petBottle', { v: cfg.pet.volumeL }) : `${c.length} × Ø${c.diameter} cm`;
    case 'transition': return `${c.length} cm · Ø→${c.aftDiameter} cm`;
    case 'finset': return `${c.count}× · ${t(`finmode.${c.mode}`)}`;
    case 'launchlug': return `${c.length} cm · Ø${c.diameter} cm`;
    case 'innertube': return `Ø${c.diameter} × ${c.length} cm${c.motorMount ? ` · ${t('tree.motorMount')}` : ''}`;
    case 'mass': return `${c.mass} g · ${t(`masskind.${c.kind || 'payload'}`)}`;
    case 'parachute': return c.enabled === false ? t('common.disabled') : `Ø${c.diameter} cm · Cd ${c.cd}`;
    case 'custom': return `${c.mass} g · ${state.assets[c.assetId]?.name || t('tree.fileMissing')}`;
    default: return '';
  }
}

function itemHTML(c, depth) {
  const meta = COMPONENT_META[c.type] || { icon: 'help', color: 'text-slate-400' };
  const active = c.id === state.selectedComp ? 'comp-item-active' : 'text-slate-300 hover:bg-space-800/70 border-l-3 border-transparent';
  return `
    <button data-comp="${c.id}" class="comp-btn w-full text-left py-1.5 pr-2 rounded-lg transition flex items-center gap-2 ${active}" style="padding-left:${10 + depth * 16}px">
      ${depth ? '<span class="ms ms-sm text-slate-600 -ml-1">subdirectory_arrow_right</span>' : ''}
      <span class="ms ${meta.color}">${meta.icon}</span>
      <div class="min-w-0">
        <div class="text-xs font-semibold truncate">${escapeHtml(componentLabel(c))}</div>
        <div class="text-[10px] font-mono text-slate-400 truncate">${escapeHtml(subtitle(c))}</div>
      </div>
    </button>`;
}

function fixedItemHTML(id, icon, color, label, sub) {
  const active = id === state.selectedComp ? 'comp-item-active' : 'text-slate-300 hover:bg-space-800/70 border-l-3 border-transparent';
  return `
    <button data-comp="${id}" class="comp-btn w-full text-left px-2.5 py-1.5 rounded-lg transition flex items-center gap-2 ${active}">
      <span class="ms ${color}">${icon}</span>
      <div class="min-w-0">
        <div class="text-xs font-semibold truncate">${escapeHtml(label)}</div>
        <div class="text-[10px] font-mono text-slate-400 truncate">${escapeHtml(sub)}</div>
      </div>
    </button>`;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function renderComponentTree() {
  const container = document.getElementById('component-tree');
  const cfg = state.config;
  let html = fixedItemHTML('rocket', 'rocket', 'text-sky-300', rocketName(cfg, t) || t('comp.rocket'), t(`finish.${cfg.finish}`));
  html += '<div class="h-px bg-slate-800 my-1"></div>';
  for (const c of cfg.components) {
    html += itemHTML(c, 0);
    for (const ch of c.children || []) html += itemHTML(ch, 1);
  }
  html += '<div class="h-px bg-slate-800 my-1"></div>';
  const motorSub = cfg.propulsionMode === 'solid'
    ? (() => { const m = getMotor(cfg.motor.id); return `${m.mfr} ${m.name}-${cfg.motor.delay ?? '?'}`; })()
    : `${t(`propulsion.${cfg.propulsionMode}`)} · ${cfg.pet.pressurePSI} PSI`;
  html += fixedItemHTML('motor', 'local_fire_department', 'text-orange-400', t('comp.motor'), motorSub);
  html += fixedItemHTML('env', 'airwave', 'text-indigo-400', t('comp.env'), `${cfg.env.elevationAngle}° · ${t('tree.wind')} ${cfg.env.windSpeed} m/s`);
  container.innerHTML = html;

  container.querySelectorAll('.comp-btn').forEach(btn => {
    btn.addEventListener('click', () => { selectComponent(btn.dataset.comp); onComponentPicked(); });
  });
  updateToolbar();
}

export function selectComponent(id) {
  state.selectedComp = id;
  renderComponentTree();
  renderInspector();
  // Highlight in 3D / 2D without a full rebuild
  import('../render/rocket-model.js').then(m => m.highlightSelection());
  if (state.currentMode === 'editor' && state.editorView !== '3d') import('../render/blueprint-2d.js').then(m => m.draw2DView());
}

/* ------------------------------------------------------------------ */
/* Toolbar: add / move / duplicate / delete / undo / redo              */
/* ------------------------------------------------------------------ */

function updateToolbar() {
  const f = findComponent(state.config, state.selectedComp);
  const isComp = !!f;
  const set = (id, enabled) => { const el = document.getElementById(id); if (el) el.disabled = !enabled; };
  set('btn-comp-up', isComp && f.index > 0 && !(f.comp.type === 'nosecone') && !(!f.parent && f.list[f.index - 1]?.type === 'nosecone'));
  set('btn-comp-down', isComp && f.index < f.list.length - 1 && f.comp.type !== 'nosecone');
  set('btn-comp-dup', isComp && f.comp.type !== 'nosecone');
  set('btn-comp-del', isComp && f.comp.type !== 'nosecone');
  set('btn-undo', canUndo());
  set('btn-redo', canRedo());
}

/** Target body tube for a new child: the selected tube, the parent of the selected child, or the last tube. */
function targetTubeId() {
  const f = findComponent(state.config, state.selectedComp);
  if (!f) return null;
  if (f.comp.type === 'bodytube') return f.comp.id;
  if (f.parent) return f.parent.id;
  return null;
}

export function addNewComponent(type, overrides = {}) {
  pushHistory();
  const f = findComponent(state.config, state.selectedComp);
  const afterId = f ? (f.parent ? f.parent.id : f.comp.id) : null;
  const comp = addComponent(state.config, type, { afterId, parentId: targetTubeId(), overrides });
  if (!comp) {
    discardLastHistory();
    showToast(t(type === 'nosecone' ? 'toast.oneNose' : 'toast.needBodyTube'));
    return null;
  }
  state.selectedComp = comp.id;
  refreshAll();
  return comp;
}

function renderAddMenu() {
  const menu = document.getElementById('add-comp-menu');
  const hasNose = state.config.components.some(c => c.type === 'nosecone');
  const entry = (type, disabled) => {
    const meta = COMPONENT_META[type];
    return `<button data-add="${type}" class="add-comp-item w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left hover:bg-space-800 disabled:opacity-40" ${disabled ? 'disabled' : ''}>
      <span class="ms ms-sm ${meta.color}">${meta.icon}</span><span>${t(`comp.${type}`)}</span></button>`;
  };
  menu.innerHTML = `
    <div class="px-2.5 pt-1 pb-0.5 text-[10px] uppercase tracking-wider text-slate-500">${t('tree.addBody')}</div>
    ${AXIAL_TYPES.map(type => entry(type, type === 'nosecone' && hasNose)).join('')}
    <div class="px-2.5 pt-2 pb-0.5 text-[10px] uppercase tracking-wider text-slate-500">${t('tree.addAttached')}</div>
    ${CHILD_TYPES.filter(type => type !== 'custom').map(type => entry(type, false)).join('')}
    <button data-add="custom-import" class="add-comp-item w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left hover:bg-space-800">
      <span class="ms ms-sm text-fuchsia-400">deployed_code</span><span>${t('tree.import3d')}</span></button>`;
  menu.querySelectorAll('.add-comp-item').forEach(btn => btn.addEventListener('click', () => {
    menu.classList.add('hidden');
    if (btn.dataset.add === 'custom-import') document.getElementById('input-import-3d').click();
    else addNewComponent(btn.dataset.add);
  }));
}

export function initComponentToolbar() {
  const menu = document.getElementById('add-comp-menu');
  document.getElementById('btn-comp-add').addEventListener('click', (e) => {
    e.stopPropagation();
    renderAddMenu();
    menu.classList.toggle('hidden');
  });
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) menu.classList.add('hidden');
  });
  document.getElementById('btn-comp-up').addEventListener('click', () => structural(() => moveComponent(state.config, state.selectedComp, -1)));
  document.getElementById('btn-comp-down').addEventListener('click', () => structural(() => moveComponent(state.config, state.selectedComp, +1)));
  document.getElementById('btn-comp-dup').addEventListener('click', () => structural(() => {
    const copy = duplicateComponent(state.config, state.selectedComp);
    if (copy) state.selectedComp = copy.id;
    return !!copy;
  }));
  document.getElementById('btn-comp-del').addEventListener('click', () => {
    const f = findComponent(state.config, state.selectedComp);
    if (!f) return;
    const name = componentLabel(f.comp);
    const ok = structural(() => {
      const next = f.list[f.index + 1] || f.list[f.index - 1] || f.parent;
      const removed = removeComponent(state.config, f.comp.id);
      if (removed) state.selectedComp = next?.id || state.config.components[0].id;
      return removed;
    });
    showToast(ok ? t('toast.removed', { name }) : t('toast.cannotRemove'));
  });
  document.getElementById('btn-undo').addEventListener('click', () => { if (undo()) refreshAll(); });
  document.getElementById('btn-redo').addEventListener('click', () => { if (redo()) refreshAll(); });
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); if (undo()) refreshAll(); }
    else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); if (redo()) refreshAll(); }
  });
}

/** Runs a structural change with undo support. Returns whether something changed. */
function structural(fn) {
  pushHistory();
  const changed = fn();
  if (changed) refreshAll();
  else discardLastHistory();
  return changed;
}
