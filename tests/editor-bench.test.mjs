// The editor working on workbench rockets, through the real panels: every control has to change the
// rocket (its mass, balance, shape, flight) or, for the few that are only looks, its design.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

/** Stands in for three.js and the canvas: any property, call or `new` gives back another stand-in. */
function anything() {
  const kept = new Map();
  return new Proxy(function stand() {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return function* none() { /* empty */ };
      if (k === 'then') return undefined;
      if (!kept.has(k)) kept.set(k, anything());
      return kept.get(k);
    },
    set(t, k, v) { kept.set(k, v); return true; },
    apply: () => anything(),
    construct: () => anything(),
  });
}

const { window } = new JSDOM(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), { url: 'http://localhost/' });
for (const k of ['window', 'document', 'Event', 'CustomEvent', 'localStorage', 'location']) Object.defineProperty(globalThis, k, { value: k === 'window' ? window : window[k], configurable: true, writable: true });
window.HTMLCanvasElement.prototype.getContext = () => anything();
window.HTMLElement.prototype.scrollIntoView = () => {};
window.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.requestAnimationFrame = () => 0;
const THREE = globalThis.THREE = window.THREE = anything();
THREE.WebGLRenderer = function renderer() { const r = anything(); r.domElement = document.createElement('canvas'); return r; };

const { state, loadConfig } = await import('../src/core/state.js');
const { findComponent, walkComponents } = await import('../src/core/components.js');
const { isAsBuilt } = await import('../src/core/bench-parts.js');
const { refreshAll, switchMode } = await import('../src/app/controller.js');
const { runFlightSimulation } = await import('../src/physics/flight-simulation.js');
const { selectComponent } = await import('../src/ui/component-tree.js');
const m = await import('../src/workshop/model.js');
const { CATALOG } = await import('../src/workshop/catalog.js');
await import('../src/main.js');
// The app still has short timers running when the last test ends.
after(async () => { await new Promise(r => setTimeout(r, 1000)); window.close(); });

const el = (id) => document.getElementById(id);
const clone = (o) => JSON.parse(JSON.stringify(o));
const fire = (node, type) => node.dispatchEvent(new window.Event(type, { bubbles: true }));
function slide(id, v) { const n = el(id); assert.ok(n, `${id} is on screen`); n.value = v; fire(n, 'input'); fire(n, 'change'); }
const flight = () => runFlightSimulation().simSummary;
const part = (test) => { let hit = null; walkComponents(state.config, (c) => { if (!hit && test(c)) hit = c; }); return hit; };

function bench(item, kind = null, more = () => {}) {
  const doc = m.emptyDoc();
  m.addBody(doc, item);
  for (let i = 0; i < 8 && m.nextStep(doc); i++) m.doStep(doc, m.nextStep(doc));
  if (kind) doc.power.kind = kind;
  more(doc);
  return doc;
}
const open = (doc) => { switchMode('editor'); loadConfig(m.compile(doc)); refreshAll(); };

test('the Editor tab shows the rocket that is on the bench, not the one that was open before', () => {
  selectComponent('motor'); // propulsion panel of the design that is open at the start
  const old = state.config;
  el('btn-new').click();
  document.querySelector('[data-new="bottle"]').click();
  assert.equal(state.currentMode, 'bench');
  assert.notEqual(state.config, old);
  el('tab-editor').click();
  const before = flight().range;
  slide('in-pet-psi', 40);
  assert.equal(state.config.pet.pressurePSI, 40);
  assert.ok(flight().range < before, 'less pressure, shorter flight');
  assert.equal(el('preview-range').textContent, `${flight().range.toFixed(1)} m`);
  assert.notEqual(old.pet.pressurePSI, 40);
});

test('going back to the bench keeps the propulsion set in the editor', () => {
  slide('in-pet-psi', 95); slide('in-pet-water', 28); slide('in-pet-noz', 15); slide('in-pet-dry', 60);
  const range = flight().range;
  el('tab-bench').click();
  assert.equal(state.currentMode, 'bench');
  el('tab-editor').click();
  const { pet } = state.config;
  assert.deepEqual([pet.pressurePSI, pet.waterPct, pet.nozzleMm, pet.dryMassG], [95, 28, 15, 60]);
  assert.ok(Math.abs(flight().range - range) < 0.01);
});

test('no slider takes a bottle past its pressure, and a returnable one takes more', () => {
  open(bench('pet2')); selectComponent('motor');
  slide('in-pet-psi', 180);
  assert.equal(state.config.pet.pressurePSI, 100);
  assert.equal(+el('in-pet-psi-num').value, 100, 'the number on screen is the one in use');
  el('in-pet-returnable').click();
  slide('in-pet-psi', 180);
  assert.equal(state.config.pet.pressurePSI, 180);
  el('in-pet-returnable').click();
  assert.equal(state.config.pet.pressurePSI, 100);
  open(bench('pet15thick', 'vinegar')); selectComponent('motor');
  slide('in-vin-bic', 900);
  flight();
  assert.ok(state.config.pet.pressurePSI > 100 && state.config.pet.pressurePSI <= 200, `${state.config.pet.pressurePSI}`);
  slide('in-pet-temp', 60);
  flight();
  assert.ok(state.config.pet.pressurePSI <= 200, `warm: ${state.config.pet.pressurePSI}`);
});

test('the empty bottle mass weighs on the rocket gram by gram', () => {
  open(bench('pet2'));
  selectComponent('motor');
  const mass = () => { flight(); return state.aeroMetrics.totalMassDry; };
  const m0 = mass(), v0 = flight().maxVel, d0 = state.config.pet.dryMassG;
  slide('in-pet-dry', d0 + 100);
  assert.ok(Math.abs(mass() - m0 - 100) < 0.01, `${m0} -> ${mass()}`);
  assert.ok(flight().maxVel < v0);
});

test('a longer or thicker workbench bottle holds and weighs more', () => {
  open(bench('pet2'));
  const bottle = part(c => c.kit?.vessel);
  selectComponent(bottle.id);
  const { pet } = state.config, vol = pet.volumeL, dry = pet.dryMassG;
  slide('in-tube-len', bottle.length + 5);
  const added = Math.PI * (bottle.diameter / 2) ** 2 * 5 / 1000;
  assert.ok(Math.abs(pet.volumeL - vol - added) < 0.01, `${pet.volumeL}`);
  assert.ok(pet.dryMassG > dry * 1.1);
  slide('in-tube-len', bottle.length - 5);
  assert.ok(Math.abs(pet.volumeL - vol) < 0.001 && Math.abs(pet.dryMassG - dry) < 0.01, 'and back');
  slide('in-tube-wall', bottle.wallThickness * 2);
  assert.ok(Math.abs(pet.dryMassG / dry - 2) < 0.05, `${pet.dryMassG}`);
  assert.equal(+el('in-tube-bottle-mass-num').value, +pet.dryMassG.toFixed(3));
});

/** Everything about a rocket that can be measured. */
function measure() {
  const s = flight(), a = state.aeroMetrics;
  const at = [];
  const visit = (e) => { at.push([e.comp.type, e.x0, e.length, e.foreD, e.aftD, e.outerR, e.innerR, e.parentR, e.radial]); (e.children || []).forEach(visit); e.pods?.items.forEach(visit); };
  a.layout.items.forEach(visit);
  return JSON.stringify([s, a.totalMassDry, a.totalMassWet, a.cgDry, a.cgWet, a.cp, a.CN_total, a.drag, at]);
}

// Settings that change how the rocket looks (or is named) and nothing that flies.
const LOOKS = /^(in-(name|col|tube-style|mat-color|tex-.*|mass-kind|mass-pd|chute-pack|chute-packd|packedLength|packedDiameter|fin-rot|fin-cant|fin-tabo|lug-ang|angleDeg|radialValue|pos-ref|cluster.*|nose-param|tr-param)|om-.*)$/;
// Settings that only count together with another one that is off here (a returnable bottle only allows more pressure), or at another moment of the flight.
const LATER = /^(in-(chute-(alt|delay|autocd|mode)|deploy.*|autoCd|nose-auto|tube-auto|tr-auto|tr-autoaft|tube-mount|it-mount|pet-returnable|autoDiameter|autoInnerDiameter|motor-delay)|)$/;

function controls() {
  const box = el('inspector-content');
  return [...box.querySelectorAll('input[type="range"]'), ...box.querySelectorAll('select'), ...box.querySelectorAll('input[type="checkbox"]')].filter(n => n.id && !n.closest('details')).map(n => n.id);
}

/** Moves a control to another value; returns false when it has only one. */
function move(id) {
  const n = el(id);
  if (n.type === 'checkbox') { n.click(); return true; }
  if (n.tagName === 'SELECT') {
    const other = [...n.options].map(o => o.value).find(v => v !== n.value && v !== 'custom');
    if (other == null) return false;
    n.value = other; fire(n, 'input'); fire(n, 'change'); return true;
  }
  const lo = +n.min, hi = +n.max, v = +el(`${id}-num`).value;
  slide(id, v + (hi - v > v - lo ? 1 : -1) * Math.max(+n.step, Math.round(Math.max(hi - v, v - lo) * 0.2 / n.step) * n.step));
  return true;
}

const BUILDS = {
  'water bottle': () => bench('pet2', 'water', (d) => { d.guide = CATALOG.find(i => i.kind === 'guide').id; const c = CATALOG.find(i => i.kind === 'chute' && !i.streamer); d.chute = { item: c.id, size: c.size }; }),
  'vinegar bottle': () => bench('pet15', 'vinegar'),
  'bottle with molded fins and no skirt': () => bench('pet2', 'water', (d) => { m.discard(d, d.stack.at(-1)); d.fins = []; m.doStep(d, 'fins'); }),
  'cardboard tube with a motor': () => bench('towelRoll'),
  'can with a motor': () => bench('snackCan'),
};
for (const [name, make] of Object.entries(BUILDS)) {
  test(`every editor control changes a workbench rocket: ${name}`, () => {
    const design = m.compile(make());
    // The mixture of the bench is already at the pressure the bottle takes, where nothing can add gas.
    if (design.propulsionMode === 'vinegar') Object.assign(design.pet, { vinegarML: 250, bakingSodaG: 20 });
    const reset = () => { loadConfig(clone(design)); refreshAll(); };
    const targets = [];
    reset();
    walkComponents(state.config, c => { if (!c.kit?.stub) targets.push(c.id); });
    targets.push('motor', 'env', 'rocket');
    const dead = [];
    let tried = 0;
    for (const id of targets) {
      reset(); selectComponent(id);
      for (const ctl of controls()) {
        reset(); selectComponent(id);
        const what = `${findComponent(state.config, id)?.comp.type || id} ${ctl}`;
        const before = measure(), look = JSON.stringify(state.config);
        if (!el(ctl) || !move(ctl)) continue;
        tried++;
        if (JSON.stringify(state.config) === look) dead.push(`${what}: design`);
        else if (!LOOKS.test(ctl) && !LATER.test(ctl) && measure() === before) dead.push(`${what}: flight`);
      }
    }
    assert.ok(tried > 40, `${tried} controls tried`);
    assert.deepEqual(dead, []);
  });
}

test('color, texture and material of a workbench part show in the 3D view', () => {
  open(bench('pet2'));
  for (const [ctl, v] of [['in-col', '#ff0000'], ['in-mat', 'carbon']]) {
    for (const c of [part(k => k.type === 'nosecone'), part(k => k.kit?.vessel), part(k => k.type === 'finset')]) {
      open(bench('pet2'));
      const same = part(k => k.type === c.type && !!k.kit?.vessel === !!c.kit?.vessel);
      selectComponent(same.id);
      const n = el(ctl); n.value = v; fire(n, 'input');
      if (ctl === 'in-mat' || c.type !== 'finset') assert.equal(isAsBuilt(same), false, `${c.type} ${ctl}`);
    }
  }
});

test('the best flight button finds a longer flight and applies it', () => {
  for (const kind of ['water', 'vinegar']) {
    open(bench('pet2', kind));
    selectComponent('motor');
    const before = flight().range, psi = state.config.pet.pressurePSI;
    el('btn-best-flight').click();
    const after2 = flight().range;
    assert.ok(after2 > before * 1.02, `${kind}: ${before} -> ${after2}`);
    if (kind === 'water') assert.equal(state.config.pet.pressurePSI, psi); else assert.ok(state.config.pet.pressurePSI <= 100);
    assert.ok(el('motor-flight').textContent.includes(`${after2.toFixed(1)} m`));
    el('btn-undo').click();
    assert.ok(Math.abs(flight().range - before) < 0.01, 'one undo brings the old settings back');
  }
});

test('the stability alert only says unstable when the CP is ahead of the CG', () => {
  const alert = () => (el('stability-alert').classList.contains('hidden') ? '' : el('stability-alert').textContent);
  const margin = () => Number(el('hud-stab').textContent.replace(' cal', ''));
  open(bench('pet2', 'water', (d) => { d.weights = []; d.fins = []; }));
  assert.ok(margin() < 0, `${margin()}`); assert.match(alert(), /Unstable/);
  open(bench('pet2', 'water', (d) => { d.weights = []; }));
  // More weight in the nose moves the CG forward, from less than 1 caliber of margin to more
  const nose = part(c => c.type === 'nosecone'), seen = new Set();
  for (let g = 0; g <= 100; g += 2) {
    nose.ballast = g; refreshAll();
    seen.add(margin() < 1);
    if (margin() < 1) assert.match(alert(), /Low stability/, `${margin()}`); else assert.equal(alert(), '', `${margin()}`);
  }
  assert.equal(seen.size, 2);
});
