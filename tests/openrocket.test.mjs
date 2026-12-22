// OpenRocket (.ork) compatibility.
//
// 1. RocketForge's own examples survive an export to OpenRocket and back.
// 2. OpenRocket's official example files (downloaded by the CI into .cache/openrocket-examples, or
//    found through OPENROCKET_EXAMPLES) open with every part, save back without changing the
//    rocket, and give masses, centers of gravity and pressure, drag and flights close to the
//    results OpenRocket stored in the files. The examples are GPL files from the OpenRocket
//    project and are not part of this repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import JSZip from 'jszip';
import { PRESETS } from '../src/data/presets.js';
import { buildOrk, parseOrk } from '../src/io/ork-format.js';
import { layoutRocket, walkComponents } from '../src/core/components.js';
import { loadConfig, state } from '../src/core/state.js';
import { computeRocketPhysics, dragBreakdown } from '../src/physics/rocket-physics.js';
import { runFlightSimulation } from '../src/physics/flight-simulation.js';

const win = new JSDOM('').window;
globalThis.DOMParser = win.DOMParser;
globalThis.XMLSerializer = win.XMLSerializer;

// A disabled parachute is written with deployment "never".
const types = (cfg) => { const t = []; walkComponents(cfg, c => t.push(c.type)); return t.sort().join(','); };

for (const id of ['intermediario', 'potencia', 'mobfog']) {
  test(`${id} survives an OpenRocket export and import`, () => {
    const cfg = JSON.parse(JSON.stringify(PRESETS[id]));
    const back = parseOrk(buildOrk(cfg).xml, {}, cfg);
    assert.equal(types(back), types(cfg));
    const a = layoutRocket(cfg), b = layoutRocket(back);
    assert.ok(Math.abs(a.totalLength - b.totalLength) < 0.05, `${a.totalLength} vs ${b.totalLength}`);
    assert.ok(Math.abs(a.maxDiameter - b.maxDiameter) < 0.05);
    if (cfg.propulsionMode === 'solid') assert.equal(back.motor.id, cfg.motor.id);
  });
}

test('a file that is not OpenRocket is rejected', () => {
  assert.throws(() => parseOrk('<html></html>', {}, PRESETS.intermediario));
});

/* ------------------------------------------------------------------ */
/* OpenRocket's own examples                                           */
/* ------------------------------------------------------------------ */

const EXAMPLES = process.env.OPENROCKET_EXAMPLES || path.resolve('.cache/openrocket-examples');
const exampleFiles = fs.existsSync(EXAMPLES) ? fs.readdirSync(EXAMPLES).filter(f => f.endsWith('.ork')).sort() : [];

async function readExample(file) {
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(EXAMPLES, file)));
  const files = {};
  for (const name of Object.keys(zip.files)) {
    if (name === 'rocket.ork' || zip.files[name].dir) continue;
    files[name] = /\.(rse|eng)$/i.test(name) ? await zip.files[name].async('string') : `base64:${await zip.files[name].async('base64')}`;
  }
  return { xml: await zip.file('rocket.ork').async('string'), files };
}

/** Every element under <rocket>, as "path=value" lines (numbers rounded, legacy <position> left out). */
function rocketLines(xml) {
  const doc = new win.DOMParser().parseFromString(xml, 'text/xml');
  const out = [];
  const walk = (el, p) => {
    const here = `${p}/${el.tagName}`;
    if (el.tagName === 'position') return;
    const attrs = Array.from(el.attributes).map(a => `${a.name}=${a.value}`).sort().join(' ');
    const kids = Array.from(el.children);
    const text = kids.length ? '' : el.textContent.trim();
    const num = parseFloat(text);
    out.push(`${here}[${attrs}]=${Number.isFinite(num) && /^[-\d.eE+]+$/.test(text) ? +num.toPrecision(9) : text}`);
    kids.forEach(k => walk(k, here));
  };
  walk(doc.documentElement.getElementsByTagName('rocket')[0], '');
  return out;
}

function metrics(cfg) {
  loadConfig(cfg);
  const a = computeRocketPhysics();
  return { mass: a.totalMassWet, cg: a.cgWet, cp: a.cp, drag: a.drag, flight: runFlightSimulation().simSummary };
}

const near = (ours, theirs, tol, what) => {
  const rel = Math.abs(ours - theirs) / Math.max(1e-9, Math.abs(theirs));
  assert.ok(rel <= tol, `${what}: RocketForge ${ours.toFixed(3)} vs OpenRocket ${theirs.toFixed(3)} (${(rel * 100).toFixed(1)}% > ${(tol * 100).toFixed(0)}%)`);
};

test('OpenRocket examples are available (skipped when not downloaded)', { skip: exampleFiles.length ? false : `no examples in ${EXAMPLES}` }, () => {
  assert.ok(exampleFiles.length >= 10);
});

for (const file of exampleFiles) {
  const name = file.replace(/\.ork$/, '');

  test(`${name}: opens and saves back without changing the rocket`, async () => {
    const { xml, files } = await readExample(file);
    const cfg = parseOrk(xml, files, PRESETS.intermediario);
    assert.equal(cfg.ork.unknownMotors.length, 0, `motors not found: ${cfg.ork.unknownMotors}`);
    loadConfig(cfg);
    const out = buildOrk(JSON.parse(JSON.stringify(state.config))).xml;
    assert.deepEqual(rocketLines(out), rocketLines(xml));
  });

  test(`${name}: an edited design is written from the model with the same physics`, async () => {
    const { xml, files } = await readExample(file);
    const cfg = parseOrk(xml, files, PRESETS.intermediario);
    const before = metrics(cfg);
    const edited = JSON.parse(JSON.stringify(state.config));
    walkComponents(edited, c => { if (c.ork) c.ork.sig = 'edited'; });
    (edited.stages || []).forEach(s => { if (s.ork) s.ork.sig = 'edited'; });
    const after = metrics(parseOrk(buildOrk(edited).xml, files, PRESETS.intermediario));
    for (const k of ['mass', 'cg', 'cp']) near(after[k], before[k], 0.001, k);
    near(after.flight.apogeeAlt, before.flight.apogeeAlt, 0.002, 'apogee');
  });

  test(`${name}: matches OpenRocket's stored results`, async (t) => {
    const { xml, files } = await readExample(file);
    const cfg = parseOrk(xml, files, PRESETS.intermediario);
    const sim = cfg.ork.simulations.find(s => s.configId === cfg.ork.defaultConfig) || cfg.ork.simulations[0];
    if (!sim?.launch) return t.skip('no stored results');
    const m = metrics(cfg);
    near(m.mass, sim.launch.mass * 1000, 0.01, 'launch mass');
    near(m.cg, sim.launch.cg_location * 100, 0.01, 'CG');
    // Simulation extensions and scripts change the flight (and its aerodynamics) in ways RocketForge does not run.
    const extensions = /<extension\b/.test(xml);
    if (!extensions) near(m.cp, sim.launch.cp_location * 100, 0.04, 'CP');
    const c = sim.coast;
    // Drag at full speed while coasting (multi-stage rockets have dropped stages by then).
    if (c && cfg.stages.length < 2) {
      const d = dragBreakdown(m.drag, c.velocity_total, c.mach_number, c.velocity_total * (layoutRocket(cfg).totalLength / 100) / c.reynolds_number);
      near(d.total, c.drag_coeff, 0.05, 'drag coefficient');
    }
    if (extensions) return;
    near(m.flight.apogeeAlt, sim.results.maxaltitude, 0.05, 'apogee');
    near(m.flight.maxVel, sim.results.maxvelocity, 0.05, 'max velocity');
  });
}
