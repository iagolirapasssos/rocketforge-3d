// Rocket design model: adding, moving, removing and laying out components.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addComponent, addStage, clusterOffsets, componentsOfType, duplicateComponent, findComponent, findMotorMount, getRecovery, layoutRocket, motorMounts, moveComponent, podRadialDistance, removeComponent, stageCount, walkComponents,
} from '../src/core/components.js';
import { state, loadConfig } from '../src/core/state.js';
import { pushHistory, undo, redo } from '../src/core/history.js';
import { PRESETS } from '../src/data/presets.js';
import { computeRocketPhysics } from '../src/physics/rocket-physics.js';

const fresh = () => JSON.parse(JSON.stringify(PRESETS.intermediario));

test('every example rocket has one nose cone first and at least one body tube', () => {
  for (const [id, cfg] of Object.entries(PRESETS)) {
    assert.equal(cfg.components[0].type, 'nosecone', id);
    assert.equal(cfg.components.filter(c => c.type === 'nosecone').length, 1, id);
    assert.ok(cfg.components.some(c => c.type === 'bodytube'), id);
  }
});

test('component ids are unique', () => {
  for (const cfg of Object.values(PRESETS)) {
    const ids = [];
    walkComponents(cfg, (c) => ids.push(c.id));
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('layout stacks body parts end to end', () => {
  const cfg = fresh();
  const tr = addComponent(cfg, 'transition');
  const tube = addComponent(cfg, 'bodytube', { overrides: { length: 12 } });
  const layout = layoutRocket(cfg);
  const sum = cfg.components.reduce((s, c) => s + c.length, 0);
  assert.equal(layout.totalLength, sum);
  const iTr = layout.items.findIndex(it => it.comp.id === tr.id);
  assert.equal(layout.items[iTr + 1].comp.id, tube.id);
  assert.equal(layout.items[iTr + 1].x0, layout.items[iTr].x0 + tr.length);
  // A new tube after a transition takes the transition's aft diameter.
  assert.equal(tube.diameter, tr.aftDiameter);
});

test('only one nose cone is allowed and it cannot be removed or moved', () => {
  const cfg = fresh();
  assert.equal(addComponent(cfg, 'nosecone'), null);
  const nose = cfg.components[0];
  assert.equal(removeComponent(cfg, nose.id), false);
  assert.equal(moveComponent(cfg, nose.id, 1), false);
  assert.equal(moveComponent(cfg, cfg.components[1].id, -1), false);
});

test('the last body tube cannot be removed', () => {
  const cfg = fresh();
  const tubes = cfg.components.filter(c => c.type === 'bodytube');
  for (const t of tubes.slice(0, -1)) assert.ok(removeComponent(cfg, t.id));
  assert.equal(removeComponent(cfg, tubes[tubes.length - 1].id), false);
});

test('attached parts go into a body tube and are positioned like in OpenRocket', () => {
  const cfg = fresh();
  const lug = addComponent(cfg, 'launchlug', { overrides: { length: 3, positionRef: 'bottom', offset: -1 } });
  const f = findComponent(cfg, lug.id);
  assert.equal(f.parent.type, 'bodytube');
  const at = () => layoutRocket(cfg).items.find(it => it.comp.id === f.parent.id).children.find(ch => ch.comp.id === lug.id).x0;
  const parentItem = layoutRocket(cfg).items.find(it => it.comp.id === f.parent.id);
  // Bottom: a positive offset moves the part toward the tail (OpenRocket's convention).
  assert.equal(at(), parentItem.x0 + f.parent.length - 3 - 1);
  lug.positionRef = 'top'; lug.offset = 1;
  assert.equal(at(), parentItem.x0 + 1);
  lug.positionRef = 'middle'; lug.offset = 0;
  assert.equal(at(), parentItem.x0 + (f.parent.length - 3) / 2);
  lug.positionRef = 'absolute'; lug.offset = 12;
  assert.equal(at(), 12);
});

test('duplicating a fin set adds fins and moves the center of pressure back', () => {
  const cfg = fresh();
  loadConfig(cfg);
  computeRocketPhysics();
  const cpBefore = state.aeroMetrics.cp;
  const fins = [];
  walkComponents(state.config, (c) => { if (c.type === 'finset') fins.push(c); });
  const copy = duplicateComponent(state.config, fins[0].id);
  assert.notEqual(copy.id, fins[0].id);
  computeRocketPhysics();
  assert.ok(state.aeroMetrics.cp > cpBefore - 1e-9);
  assert.ok(state.aeroMetrics.CN_total > 0);
});

test('an inner tube marked as motor mount holds the motor', () => {
  const cfg = fresh();
  const mm = addComponent(cfg, 'innertube', { overrides: { motorMount: true, length: 7, diameter: 1.9, positionRef: 'bottom', offset: 0 } });
  const mount = findMotorMount(layoutRocket(cfg));
  assert.equal(mount.diameter, mm.diameter);
  assert.equal(mount.length, 7);
});

test('the first enabled parachute is used for recovery', () => {
  const cfg = fresh();
  const first = getRecovery(cfg);
  assert.ok(first);
  first.enabled = false;
  const second = addComponent(cfg, 'parachute', { overrides: { diameter: 50 } });
  assert.equal(getRecovery(cfg).id, second.id);
});

test('undo and redo restore the design', () => {
  loadConfig(fresh());
  const before = JSON.stringify(state.config);
  pushHistory();
  addComponent(state.config, 'bodytube');
  const after = JSON.stringify(state.config);
  assert.ok(undo());
  assert.equal(JSON.stringify(state.config), before);
  assert.ok(redo());
  assert.equal(JSON.stringify(state.config), after);
});

test('pods sit on the body by OpenRocket radius methods', () => {
  assert.equal(podRadialDistance({ radialMethod: 'surface' }, 2, 1), 3);
  assert.equal(podRadialDistance({ radialMethod: 'relative', radialValue: 0.5 }, 2, 1), 3.5);
  assert.equal(podRadialDistance({ radialMethod: 'free', radialValue: 7 }, 2, 1), 7);
  assert.equal(podRadialDistance({ radialMethod: 'coaxial' }, 2, 1), 0);
});

test('a clustered inner tube holds one motor per tube', () => {
  const cfg = fresh();
  const tube = componentsOfType(cfg, 'bodytube').pop();
  tube.children = (tube.children || []).filter(c => c.type !== 'innertube');
  const mount = addComponent(cfg, 'innertube', { parentId: tube.id, overrides: { motorMount: true, cluster: '4-ring', diameter: 1.9 } });
  assert.equal(clusterOffsets(mount).length, 4);
  cfg.propulsionMode = 'solid';
  const mounts = motorMounts(cfg, layoutRocket(cfg));
  assert.equal(mounts.find(m => m.comp === mount).count, 4);
});

test('an added stage goes below and its motor becomes the main motor', () => {
  const cfg = fresh();
  const n = stageCount(cfg);
  const tube = addStage(cfg);
  assert.equal(stageCount(cfg), n + 1);
  assert.equal(findMotorMount(layoutRocket(cfg)).comp, tube);
});
