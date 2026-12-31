// Workbench: cutting, fitting and turning a build into a rocket design.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeRocketPhysics } from '../src/physics/rocket-physics.js';
import { runFlightSimulation } from '../src/physics/flight-simulation.js';
import { loadConfig, state } from '../src/core/state.js';
import { LOCALES } from '../src/i18n/index.js';
import { CATALOG, GROUPS, getItem, outlineVolume } from '../src/workshop/catalog.js';
import * as m from '../src/workshop/model.js';
import { strokeToOutline } from '../src/workshop/fin-cutter.js';

const fly = (doc) => { loadConfig(m.compile(doc)); const a = { ...computeRocketPhysics() }; return { a, s: runFlightSimulation().simSummary }; };
const stability = (doc) => fly(doc).a.stabilityRef;
function buildAll(first) {
  const doc = m.emptyDoc();
  m.addBody(doc, first);
  for (let i = 0; i < 8 && m.nextStep(doc); i++) m.doStep(doc, m.nextStep(doc));
  return doc;
}

test('the catalogue is complete: unique ids, known groups, a name in every language', () => {
  assert.ok(CATALOG.length >= 150);
  assert.equal(new Set(CATALOG.map(i => i.id)).size, CATALOG.length);
  for (const i of CATALOG) {
    assert.ok(GROUPS.some(g => g.id === i.group), i.id);
    for (const l of Object.values(LOCALES)) assert.ok(l[`kit.${i.id}`], i.id);
  }
});

test('bottles hold their volume and match manufacturer sizes', () => {
  for (const b of CATALOG.filter(i => i.bottle)) assert.ok(Math.abs((outlineVolume(b.profile) - b.solid) / (b.vol * 1000) - 1.03) < 0.01, b.id);
  // Data sheets: 1.5 L 317 x 94.4 mm, 1 L 259 x 80 mm, 0.5 L class about 200 mm tall.
  assert.ok(Math.abs(getItem('pet15').H - 31.7) < 3.2);
  assert.ok(Math.abs(getItem('pet1').H - 25.9) < 1.5);
  // Returnable 1.5 L: its crate takes bottles up to 344 x 93.5 mm.
  const ref = getItem('pet15thick');
  assert.ok(ref.H > 33.5 && ref.H <= 34.4 && ref.R * 2 <= 9.35 && ref.returnable, `${ref.H}`);
  assert.ok(Math.abs(getItem('pet2').H - 31.5) < 1.5);
});

test('cutting keeps the material: both parts weigh and measure the same as the whole', () => {
  for (const id of ['pet2', 'pet600', 'towelRoll', 'snackCan', 'foamCone', 'sodaCan']) {
    const doc = m.emptyDoc();
    const p = m.addBody(doc, id, { loose: true });
    const whole = m.pieceInfo(p);
    const [a, b] = m.cutPiece(doc, p.id, whole.L * 0.4).map(q => m.pieceInfo(q));
    assert.ok(Math.abs(a.L + b.L - whole.L) < 0.02, id);
    assert.ok(Math.abs(a.mass + b.mass - whole.mass) / whole.mass < 0.02, `${id} ${a.mass + b.mass} ${whole.mass}`);
    assert.equal(doc.loose.length, 2);
  }
});

test('the top of a bottle fits over the base of another, and a ring covers the neck', () => {
  const doc = buildAll('pet2');
  const lay = m.layoutStack(doc, doc.stack);
  assert.equal(lay.items.length, 3);
  assert.equal(lay.items[1].joint.outer, 'a');
  assert.ok(lay.items[1].joint.overlap > 2 && lay.items[1].joint.overlap < 8);
  assert.equal(lay.items[2].joint.outer, 'b');
  assert.ok(lay.items[2].joint.overlap > 8);
  assert.ok(lay.length > 35 && lay.length < 60);
});

test('step by step builds fly, and balancing makes them stable', () => {
  for (const id of ['pet2', 'pet3', 'pet600', 'water15', 'towelRoll', 'kraftMid', 'mailTube', 'snackCan']) {
    const doc = buildAll(id);
    assert.deepEqual(m.issues(doc), [], id);
    if (stability(doc) < 1.2) assert.ok(m.balanceWeight(doc, stability) > 0, id);
    const { a, s } = fly(doc);
    assert.ok(a.stabilityRef >= 1.2, `${id} ${a.stabilityRef}`);
    assert.ok((state.config.propulsionMode === 'solid' ? s.apogeeAlt : s.range) > 15, `${id} ${s.range} ${s.apogeeAlt}`);
  }
});

test('the design weighs what is on the bench', () => {
  const doc = buildAll('pet2');
  const pieces = doc.stack.reduce((sum, id) => sum + m.pieceInfo(doc.pieces[id]).mass, 0);
  const { a } = fly(doc);
  const extra = doc.weights[0].grams + a.parts.filter(p => p.type === 'finset').reduce((sum, p) => sum + p.mass, 0);
  assert.ok(Math.abs(a.totalMassDry - pieces - extra) < 15, `${a.totalMassDry} ${pieces + extra}`);
});

test('water needs an uncut bottle and motors an open tube', () => {
  const doc = m.emptyDoc();
  m.addBody(doc, 'towelRoll'); doc.power.kind = 'water';
  assert.deepEqual(m.issues(doc), ['bottle']);
  Object.assign(doc.power, { kind: 'motor', motor: 'Estes C6' });
  assert.deepEqual(m.issues(doc), []);
  const thin = m.emptyDoc();
  m.addBody(thin, 'pvc20'); Object.assign(thin.power, { kind: 'motor', motor: 'Estes F15' });
  assert.deepEqual(m.issues(thin), ['motorFit']);
});

test('random builds never break the simulator', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const any = (list) => list[Math.floor(rnd() * list.length)];
  const of = (k) => CATALOG.filter(i => i.kind === k);
  for (let n = 0; n < 150; n++) {
    const doc = m.emptyDoc();
    for (let i = 0; i < 4; i++) { const p = m.addBody(doc, any(of('body')).id); if (rnd() < 0.5 && m.canCut(p)) m.cutPiece(doc, p.id, rnd() * 40); }
    for (const id of [...doc.loose]) { if (rnd() < 0.7) m.attach(doc, id, Math.floor(rnd() * 4)); else if (rnd() < 0.5) m.attachSide(doc, id, 1 + Math.floor(rnd() * 4)); }
    if (!doc.stack.length) continue;
    m.addFins(doc, { sheet: any(of('sheet')).id, points: m.finFromTemplate(any(Object.keys(m.FIN_TEMPLATES)), 3 + rnd() * 9, 2 + rnd() * 8), count: 2 + Math.floor(rnd() * 5) });
    m.addWeight(doc, any(of('weight')).id); m.addWeight(doc, any(of('weight')).id);
    const c = any(of('chute')); doc.chute = { item: c.id, size: c.size };
    doc.guide = any(of('guide')).id;
    m.doStep(doc, 'power');
    for (const s of doc.sides) s.motor = true;
    const { a, s } = fly(doc);
    for (const v of [a.totalMassDry, a.cgDry, a.cp, a.stabilityRef, s.range, s.apogeeAlt]) assert.ok(Number.isFinite(v), JSON.stringify(doc.stack.map(id => doc.pieces[id])));
    assert.ok(a.totalMassDry > 0);
  }
});

test('a freehand stroke becomes a fin that touches the body', () => {
  const stroke = Array.from({ length: 60 }, (_, i) => [i / 59 * 9, Math.sin(Math.PI * i / 59) * 6]);
  const out = strokeToOutline(stroke);
  assert.ok(out.length >= 4 && out.length <= 24);
  assert.equal(out[0][1], 0); assert.equal(out[out.length - 1][1], 0);
  assert.ok(Math.abs(m.finMetrics(out).root - 9) < 0.1);
  assert.equal(strokeToOutline([[0, 0], [0.2, 0.1], [0.3, 0], [0.4, 0]]), null);
});

test('a workbench rocket survives an OpenRocket .ork round trip', async () => {
  const { JSDOM } = await import('jsdom');
  const { window } = new JSDOM('');
  globalThis.DOMParser = window.DOMParser; globalThis.XMLSerializer = window.XMLSerializer;
  const { buildOrk, parseOrk } = await import('../src/io/ork-format.js');
  for (const id of ['pet2', 'towelRoll']) {
    const cfg = m.compile(buildAll(id));
    loadConfig(cfg);
    const before = { ...computeRocketPhysics() };
    const built = buildOrk(state.config);
    const back = parseOrk(built.xml, {}, cfg);
    back.propulsionMode = cfg.propulsionMode; // OpenRocket files have no water propulsion
    loadConfig(back);
    const after = computeRocketPhysics();
    for (const k of ['totalLength', 'totalMassDry', 'cgDry', 'cp', 'CN_total']) assert.ok(Math.abs(after[k] - before[k]) <= Math.max(0.3, 0.02 * Math.abs(before[k])), `${id} ${k}: ${before[k]} -> ${after[k]}`);
  }
});

test('a project saved by version 2.3.0 keeps its mass, and the bottle mass now works', () => {
  const doc = buildAll('pet2');
  const cfg = m.compile(doc);
  loadConfig(cfg);
  const { parts } = computeRocketPhysics();
  // 2.3.0 wrote the whole mass of a piece as an override of its first part.
  for (const c of cfg.components) {
    if (!c.kit.pid) continue;
    const mates = cfg.components.filter(k => k.kit.pid === c.kit.pid);
    c.overrideMass = c === mates[0] ? mates.reduce((s, k) => s + parts.find(p => p.id === k.id).mass, 0) : 0;
    c.overrideCG = c.length / 2;
  }
  for (const c of cfg.components) for (const k of ['mass', 'cg', 'extra', 'extraCg', 'built', 'vessel']) delete c.kit[k];
  const total = parts.reduce((s, p) => s + p.mass, 0);
  loadConfig(cfg);
  assert.ok(Math.abs(computeRocketPhysics().totalMassDry - total) < 0.05);
  state.config.pet.dryMassG += 50;
  assert.ok(Math.abs(computeRocketPhysics().totalMassDry - total - 50) < 0.05);
});

test('fins mold to the shoulder of the bottle, with no skirt', () => {
  const doc = m.emptyDoc();
  const body = m.addBody(doc, 'pet2'), nose = m.addBody(doc, 'printedBig', { loose: true });
  m.attach(doc, nose.id, 0);
  doc.power.kind = 'water';
  assert.ok(m.canMold(doc, body.id));
  assert.equal(m.nextStep(doc), 'skirt');
  doc.noSkirt = true;
  assert.equal(m.nextStep(doc), 'fins', 'the skirt can be skipped');
  const { root, span } = m.finSizeFor(doc, body.id, true), points = m.finFromTemplate('swept', root, span);
  m.addFins(doc, { sheet: 'printed2', points, molded: true });
  delete doc.noSkirt;
  assert.ok(!m.buildSteps(doc).some(s => s.id === 'skirt'), 'molded fins take its place');

  // The fin ends before the mouth and its root is the real outline of the bottle.
  const lay = m.layoutStack(doc, doc.stack), place = m.finPlace(doc, doc.fins[0], lay), it = lay.items[1];
  assert.ok(Math.abs(place.x + place.root - (lay.length - 3)) < 0.01);
  for (const [s, y] of place.line) assert.ok(Math.abs(it.info.rAt(place.x + s - it.x) - it.info.rMax - y) < 0.02);
  assert.ok(place.line.at(-1)[1] < -3);

  const molded = fly(doc), fin = state.aeroMetrics.finsets[0].geom;
  assert.ok(fin.area > fin.liftArea * 1.1 && fin.liftArea >= m.finMetrics(points).area - 0.1);
  assert.ok(Math.abs(fin.depth + place.line.at(-1)[1]) < 0.05, 'the simulator sees the same curve');

  // The same fin on the straight wall sits further forward and steers less.
  const flat = JSON.parse(JSON.stringify(doc)); delete flat.fins[0].molded;
  const straight = fly(flat);
  assert.ok(molded.a.stabilityRef > straight.a.stabilityRef + 0.3);
  assert.ok(molded.a.totalMassDry > straight.a.totalMassDry, 'the part that reaches the body weighs too');

  // With a skirt behind the bottle there is nothing to mold to.
  m.doStep(flat, 'skirt');
  assert.ok(!m.canMold(flat, body.id));
});

test('a nose or a shoulder has no step where it meets its own straight wall', () => {
  const cfg = m.compile(buildAll('pet2')), list = cfg.components.filter(c => ['nosecone', 'bodytube', 'transition'].includes(c.type));
  list.slice(1).forEach((c, i) => {
    const a = list[i];
    if (a.kit.pid !== c.kit.pid) return;
    assert.ok(Math.abs((a.aftDiameter ?? a.diameter) - (c.foreDiameter ?? c.diameter)) < 0.02, `${a.type} ${a.diameter ?? a.aftDiameter} -> ${c.type}`);
  });
});

test('bottles joined on the bench make one long tank and never go inside each other', () => {
  const doc = m.emptyDoc();
  const first = m.addBody(doc, 'pet2');
  m.addBody(doc, 'printedBig', { loose: true });
  m.attach(doc, doc.loose[0], 0);
  m.addFins(doc, { sheet: 'printed2', points: [[0, 0], [12.5, 13.5], [14, 13.5], [5, 0]], count: 3, molded: true });
  const finHost = doc.fins[0].on;
  let front = first;
  for (let i = 2; i <= 4; i++) {
    front = m.joinBottle(doc, front.id);
    const { items } = m.layoutStack(doc, doc.stack), whole = items.filter(o => m.isPressureBottle(o.piece));
    assert.equal(whole.length, i);
    for (let k = 1; k < whole.length; k++) {
      const gap = whole[k].x - whole[k - 1].x - whole[k - 1].info.L;
      assert.ok(gap >= -1e-6 && gap < 1, `gap ${gap}`);
    }
    assert.ok(items.every(o => !o.joint?.weak), 'every ring holds both bottles');
    assert.equal(m.compile(doc).pet.volumeL, 2 * i);
  }
  assert.equal(doc.fins[0].on, finHost, 'the fins stay on the last bottle');
  // A short ring between two bottles leaves a gap in the hold, not one bottle inside the other.
  const ring = doc.pieces[doc.stack[2]]; ring.y1 = ring.y0 + 6;
  const { items } = m.layoutStack(doc, doc.stack), whole = items.filter(o => m.isPressureBottle(o.piece));
  assert.ok(whole[1].x >= whole[0].x + whole[0].info.L - 1e-6);
});

test('a rocket with almost no stability margin glides, a stable one falls like a stone', () => {
  const air = (grams) => {
    const doc = m.emptyDoc();
    m.addBody(doc, 'pet2');
    m.attach(doc, m.addBody(doc, 'printedBig', { loose: true }).id, 0);
    m.addFins(doc, { sheet: 'printed2', points: [[0, 0], [7.4, 8], [8.9, 8], [5, 0]], count: 3, molded: true });
    m.addWeight(doc, 'sinkers').grams = grams;
    doc.power.kind = 'water';
    const cfg = m.compile(doc);
    Object.assign(cfg.pet, { waterPct: 30, pressurePSI: 175 });
    cfg.env.elevationAngle = 30;
    loadConfig(cfg);
    const { simSummary } = runFlightSimulation();
    // Flight time against a fall from the same height with no air at all.
    return { margin: state.aeroMetrics.stabilityDry, hang: simSummary.flightTime / (2 * Math.sqrt(2 * simSummary.apogeeAlt / 9.80665)) };
  };
  const list = [80, 90, 100, 110, 120, 170, 260].map(air).filter(r => r.margin > 0);
  const loose = list[0], firm = list.at(-1);
  assert.ok(loose.margin < 0.15 && firm.margin > 0.2, `${loose.margin} ${firm.margin}`);
  assert.ok(firm.hang < 1.06, `stable: ${firm.hang}`);
  assert.ok(loose.hang > firm.hang + 0.03, `glide: ${loose.hang} against ${firm.hang}`);
});

test('printed nose and tail close a returnable bottle, and only that bottle goes to 200 PSI', () => {
  const build = (bottle, nose, tail) => {
    const doc = m.emptyDoc(), b = m.addBody(doc, bottle);
    m.attach(doc, m.addBody(doc, nose, { loose: true }).id, 0);
    const t = m.addBody(doc, tail, { loose: true });
    m.attach(doc, t.id, doc.stack.length);
    assert.equal(m.defaultFinHost(doc), t.id, 'the tail holds the fins');
    m.addFins(doc, { sheet: 'printed1', points: [[0, 0], [9, 10], [12, 10], [5, 0]], count: 3, on: t.id, molded: true });
    Object.assign(doc.power, { kind: 'water', psi: 200 });
    // The neck stays inside the tail and the wall of the tail never cuts into the bottle.
    const { items } = m.layoutStack(doc, doc.stack), bot = items.find(o => o.id === b.id), end = items[items.length - 1];
    for (let x = end.x; x < Math.min(bot.x + bot.info.L, end.x + end.info.L); x += 0.25) {
      assert.ok(end.info.rAt(x - end.x) - end.info.wall >= bot.info.rAt(x - bot.x) - 0.06, `${bottle} at ${x.toFixed(1)} cm`);
    }
    return doc;
  };
  for (const [bottle, nose, tail, psi] of [['pet15thick', 'printedNose15', 'printedTail15', 200], ['pet15thick', 'printedLong15', 'printedShort15', 200], ['pet2thick', 'printedNose2', 'printedTail2', 200], ['pet15', 'printedNose15', 'printedTail15', 100]]) {
    const doc = build(bottle, nose, tail), cfg = m.compile(doc);
    assert.equal(cfg.pet.pressurePSI, psi, bottle);
    assert.equal(cfg.pet.returnable, psi === 200);
    doc.power.kind = 'vinegar';
    const { a, s } = fly(doc);
    assert.ok(state.config.pet.pressurePSI <= psi, `${bottle} ${state.config.pet.pressurePSI} PSI`);
    assert.ok(a.totalMassDry > 90 && a.totalMassDry < 260 && s.range > 20, `${a.totalMassDry} g, ${s.range} m`);
    assert.ok(cfg.components.some(c => c.type === 'transition' && c.children.some(k => k.type === 'finset' && k.crossSection === 'airfoil')) || cfg.components.some(c => c.children?.some(k => k.type === 'finset')));
  }
  // The temperature set in the Editor comes back with the rocket.
  const doc = build('pet2thick', 'printedNose2', 'printedTail2'); doc.power.kind = 'vinegar';
  const cfg = m.compile(doc); cfg.pet.liquidTempC = 60;
  m.keepTuning(doc, cfg);
  assert.equal(m.compile(doc).pet.liquidTempC, 60);
});

test('turning a piece does not change another one just like it', () => {
  const doc = m.emptyDoc(), a = m.addBody(doc, 'printedTail2', { loose: true });
  assert.ok(m.pieceInfo(a).rAt(0) > 5);
  m.flipPiece(doc, a.id);
  const b = m.addBody(doc, 'printedTail2', { loose: true });
  assert.ok(m.pieceInfo(b).rAt(0) > 5 && m.pieceInfo(a).rAt(0) < 2);
});
