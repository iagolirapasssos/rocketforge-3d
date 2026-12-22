/**
 * OpenRocket (.ork) export and import.
 * Supports nose cones, body tubes, transitions, trapezoidal / elliptical / freeform fin sets,
 * launch lugs, inner tubes (motor mounts), mass components, parachutes and streamers.
 * OpenRocket uses meters and kilograms; RocketForge uses cm, mm (thickness) and g.
 */
import { refreshAll, syncSimControls } from '../app/controller.js';
import { createComponent } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { loadConfig, rocketFileName, rocketName, state } from '../core/state.js';
import { allMotors, getMotor } from '../data/motors.js';
import { PRESETS } from '../data/presets.js';
import { MATERIALS } from '../data/materials.js';
import { t } from '../i18n/index.js';
import { closeModal, showToast } from '../ui/modals.js';
import { downloadBlob } from './download.js';

const SHAPE_TO_ORK = { vonkarman: ['haack', 0], ogive: ['ogive', 1], conical: ['conical', 0], ellipsoid: ['ellipsoid', 0], parabolic: ['parabolic', 1] };
const ORK_TO_SHAPE = { haack: 'vonkarman', ogive: 'ogive', conical: 'conical', ellipsoid: 'ellipsoid', parabolic: 'parabolic', power: 'parabolic' };

const m = (cm) => (cm / 100).toFixed(5);
const esc = (s) => String(s ?? '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

function materialXml(key) {
  const d = (MATERIALS[key] || MATERIALS.glossy).density * 1000; // g/cm3 -> kg/m3
  return `<material type="bulk" density="${d.toFixed(1)}">${esc(key)}</material>`;
}

function positionXml(c) {
  const ref = c.positionRef === 'bottom' ? 'bottom' : 'top';
  // RocketForge: positive offset moves a bottom-referenced part forward; OpenRocket moves it aft.
  const off = ref === 'bottom' ? -(c.offset || 0) : (c.offset || 0);
  return `<position type="${ref}">${m(off)}</position><axialoffset method="${ref}">${m(off)}</axialoffset>`;
}

function motorXml(cfg) {
  if (cfg.propulsionMode !== 'solid') return '';
  const mo = getMotor(cfg.motor.id);
  const delay = typeof cfg.motor.delay === 'number' ? cfg.motor.delay.toFixed(1) : 'none';
  return `<motormount><ignitionevent>automatic</ignitionevent><ignitiondelay>0.0</ignitiondelay><overhang>${m(cfg.motor.overhang || 0)}</overhang>
<motor configid="rf-config"><type>single</type><manufacturer>${esc(mo.manufacturer)}</manufacturer><designation>${esc(mo.designation)}</designation><diameter>${(mo.diameter / 100).toFixed(4)}</diameter><length>${(mo.length / 100).toFixed(4)}</length><delay>${delay}</delay></motor></motormount>`;
}

function childXml(c, cfg, mountHere) {
  const name = `<name>${esc(c.name || (c.nameKey ? t(c.nameKey) : t(`comp.${c.type}`)))}</name>`;
  switch (c.type) {
    case 'finset': {
      const common = `${name}<color red="0" green="0" blue="0"/>${positionXml(c)}${materialXml(c.material)}<fincount>${c.count}</fincount><rotation>${c.rotationDeg || 0}</rotation><thickness>${(c.thickness / 1000).toFixed(4)}</thickness><crosssection>square</crosssection><cant>0.0</cant>`;
      if (c.mode === 'freeform') return `<freeformfinset>${common}<finpoints>${c.points.map(p => `<point x="${m(p[0])}" y="${m(p[1])}"/>`).join('')}</finpoints></freeformfinset>`;
      if (c.mode === 'elliptical') return `<ellipticalfinset>${common}<rootchord>${m(c.rootChord)}</rootchord><height>${m(c.span)}</height></ellipticalfinset>`;
      return `<trapezoidfinset>${common}<rootchord>${m(c.rootChord)}</rootchord><tipchord>${m(c.tipChord)}</tipchord><sweeplength>${m(c.sweep)}</sweeplength><height>${m(c.span)}</height></trapezoidfinset>`;
    }
    case 'launchlug':
      return `<launchlug>${name}${positionXml(c)}${materialXml('glossy')}<radius>${m(c.diameter / 2)}</radius><length>${m(c.length)}</length><thickness>0.0005</thickness><radialdirection>${c.angleDeg || 0}</radialdirection></launchlug>`;
    case 'innertube':
      return `<innertube>${name}${positionXml(c)}${materialXml(c.material)}<length>${m(c.length)}</length><outerradius>${m(c.diameter / 2)}</outerradius><thickness>${(c.wallThickness / 1000).toFixed(4)}</thickness>${c.motorMount && mountHere ? motorXml(cfg) : ''}</innertube>`;
    case 'mass':
      return `<masscomponent>${name}${positionXml(c)}<packedlength>${m(c.length)}</packedlength><packedradius>0.01</packedradius><mass>${(c.mass / 1000).toFixed(5)}</mass></masscomponent>`;
    case 'parachute': {
      if (c.enabled === false) return '';
      const ev = { apogee: 'apogee', delay: 'ejection', altitude: 'altitude' }[c.deployMode] || 'apogee';
      return `<parachute>${name}${positionXml(c)}<packedlength>${m(c.packedLength || 4)}</packedlength><packedradius>0.01</packedradius><cd>${c.cd}</cd><deployevent>${ev}</deployevent><deployaltitude>${c.deployAltitude || 200}</deployaltitude><deploydelay>${c.deployDelay || 0}</deploydelay><diameter>${m(c.diameter)}</diameter><linecount>6</linecount><linelength>0.3</linelength></parachute>`;
    }
    case 'custom':
      // OpenRocket has no free-form 3D parts: export the mass so the CG stays right.
      return `<masscomponent><name>${esc(c.name || 'Imported part')}</name>${positionXml(c)}<packedlength>0.02</packedlength><packedradius>0.01</packedradius><mass>${(c.mass / 1000).toFixed(5)}</mass></masscomponent>`;
    default: return '';
  }
}

export function buildOrkXml(cfg = state.config) {
  const tubes = cfg.components.filter(c => c.type === 'bodytube');
  const hasInnerMount = tubes.some(tb => (tb.children || []).some(ch => ch.type === 'innertube' && ch.motorMount));
  const lastTube = tubes[tubes.length - 1];
  const axial = cfg.components.map(c => {
    const name = `<name>${esc(c.name || (c.nameKey ? t(c.nameKey) : t(`comp.${c.type}`)))}</name>`;
    if (c.type === 'nosecone') {
      const [shape, param] = SHAPE_TO_ORK[c.profile] || ['ogive', 1];
      return `<nosecone>${name}${materialXml(c.material)}<finish>normal</finish><length>${m(c.length)}</length><thickness>${(c.wallThickness / 1000).toFixed(4)}</thickness><shape>${shape}</shape><shapeclipped>false</shapeclipped><shapeparameter>${param}</shapeparameter><aftradius>${c.autoDiameter ? 'auto' : m(c.diameter / 2)}</aftradius><aftshoulderradius>0.0</aftshoulderradius><aftshoulderlength>0.0</aftshoulderlength><aftshoulderthickness>0.0</aftshoulderthickness><aftshouldercapped>false</aftshouldercapped>${c.ballast > 0 ? `<subcomponents><masscomponent><name>Nose ballast</name><position type="top">${m(c.length * 0.2)}</position><packedlength>0.01</packedlength><packedradius>0.005</packedradius><mass>${(c.ballast / 1000).toFixed(5)}</mass></masscomponent></subcomponents>` : ''}</nosecone>`;
    }
    if (c.type === 'transition') {
      const [shape, param] = SHAPE_TO_ORK[c.shape] || ['conical', 0];
      return `<transition>${name}${materialXml(c.material)}<finish>normal</finish><length>${m(c.length)}</length><thickness>${(c.wallThickness / 1000).toFixed(4)}</thickness><shape>${shape}</shape><shapeclipped>false</shapeclipped><shapeparameter>${param}</shapeparameter><foreradius>${c.autoForeDiameter ? 'auto' : m(c.foreDiameter / 2)}</foreradius><aftradius>${m(c.aftDiameter / 2)}</aftradius><foreshoulderradius>0.0</foreshoulderradius><foreshoulderlength>0.0</foreshoulderlength><foreshoulderthickness>0.0</foreshoulderthickness><foreshouldercapped>false</foreshouldercapped><aftshoulderradius>0.0</aftshoulderradius><aftshoulderlength>0.0</aftshoulderlength><aftshoulderthickness>0.0</aftshoulderthickness><aftshouldercapped>false</aftshouldercapped></transition>`;
    }
    const kids = (c.children || []).map(ch => childXml(ch, cfg, true)).join('\n');
    const mount = !hasInnerMount && c === lastTube ? motorXml(cfg) : '';
    return `<bodytube>${name}${materialXml(c.material)}<finish>normal</finish><length>${m(c.length)}</length><thickness>${(c.wallThickness / 1000).toFixed(4)}</thickness><radius>${m(c.diameter / 2)}</radius>${mount}${kids ? `<subcomponents>\n${kids}\n</subcomponents>` : ''}</bodytube>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<openrocket version="1.8" creator="RocketForge 3D">
<rocket>
<name>${esc(rocketName(cfg, t) || 'RocketForge rocket')}</name>
<motorconfiguration configid="rf-config" default="true"/>
<referencetype>maximum</referencetype>
<subcomponents>
<stage>
<name>Sustainer</name>
<subcomponents>
${axial}
</subcomponents>
</stage>
</subcomponents>
</rocket>
<simulations/>
</openrocket>`;
}

export async function exportORK() {
  const zip = new JSZip();
  zip.file('rocket.ork', buildOrkXml());
  const safe = rocketFileName(state.config, t);
  downloadBlob(await zip.generateAsync({ type: 'blob' }), `${safe}.ork`);
  showToast(t('toast.orkExported'));
}

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

function guessMaterial(el) {
  const n = (el?.querySelector(':scope > material')?.textContent || '').toLowerCase();
  const table = [['balsa', 'balsa'], ['cardboard', 'kraft'], ['kraft', 'kraft'], ['paper', 'kraft'], ['fiberglass', 'fiberglass'], ['glass', 'fiberglass'],
    ['plywood', 'plywood'], ['birch', 'plywood'], ['alumin', 'aluminum'], ['carbon', 'carbon'], ['pla', 'pla'], ['abs', 'abs'], ['pvc', 'pvc'], ['pet', 'pet']];
  for (const [k, v] of table) if (n.includes(k)) return v;
  return 'glossy';
}

/** Reads a direct child value. Returns { auto: true } for "auto", a number, or the default. */
function val(el, tag, def = 0) {
  const n = el.querySelector(`:scope > ${tag}`);
  if (!n) return def;
  const txt = n.textContent.trim();
  if (txt === 'auto') return 'auto';
  const v = parseFloat(txt);
  return Number.isFinite(v) ? v : def;
}

function readPosition(el, childLenCm) {
  const p = el.querySelector(':scope > axialoffset') || el.querySelector(':scope > position');
  if (!p) return { positionRef: 'top', offset: 0 };
  const type = (p.getAttribute('method') || p.getAttribute('type') || 'top').toLowerCase();
  const v = (parseFloat(p.textContent) || 0) * 100;
  if (type === 'bottom') return { positionRef: 'bottom', offset: +(-v).toFixed(2) };
  if (type === 'middle') return { positionRef: 'top', offset: +v.toFixed(2), middle: true, len: childLenCm };
  return { positionRef: 'top', offset: +v.toFixed(2) };
}

function finFromOrk(el) {
  const tag = el.tagName.toLowerCase();
  const base = {
    name: el.querySelector(':scope > name')?.textContent || '',
    count: val(el, 'fincount', 3) || 3,
    rotationDeg: val(el, 'rotation', 0) || 0,
    thickness: +((val(el, 'thickness', 0.003) || 0.003) * 1000).toFixed(2),
    material: guessMaterial(el),
  };
  if (tag === 'freeformfinset') {
    const pts = [...el.querySelectorAll(':scope > finpoints > point')].map(p => [+(parseFloat(p.getAttribute('x')) * 100).toFixed(2), +(parseFloat(p.getAttribute('y')) * 100).toFixed(2)]);
    const xs = pts.map(p => p[0]);
    return createComponent('finset', { ...base, mode: 'freeform', points: pts, rootChord: Math.max(...xs) - Math.min(...xs) });
  }
  if (tag === 'ellipticalfinset') {
    return createComponent('finset', { ...base, mode: 'elliptical', rootChord: val(el, 'rootchord', 0.08) * 100, span: val(el, 'height', 0.05) * 100 });
  }
  return createComponent('finset', {
    ...base, mode: 'trapezoidal',
    rootChord: +(val(el, 'rootchord', 0.08) * 100).toFixed(2), tipChord: +(val(el, 'tipchord', 0.04) * 100).toFixed(2),
    sweep: +(val(el, 'sweeplength', 0.03) * 100).toFixed(2), span: +(val(el, 'height', 0.05) * 100).toFixed(2),
  });
}

function childrenFromOrk(tubeEl, motorRef) {
  const out = [];
  const subs = tubeEl.querySelector(':scope > subcomponents');
  if (!subs) return out;
  for (const el of subs.children) {
    const tag = el.tagName.toLowerCase();
    let comp = null;
    if (tag.endsWith('finset')) comp = finFromOrk(el);
    else if (tag === 'launchlug') comp = createComponent('launchlug', { length: val(el, 'length', 0.05) * 100, diameter: val(el, 'radius', 0.003) * 200, angleDeg: val(el, 'radialdirection', 0) });
    else if (tag === 'innertube') {
      const mm = el.querySelector(':scope > motormount');
      comp = createComponent('innertube', { length: val(el, 'length', 0.07) * 100, diameter: val(el, 'outerradius', 0.01) * 200, wallThickness: val(el, 'thickness', 0.0005) * 1000, motorMount: !!mm, material: guessMaterial(el) });
      if (mm) motorRef.el = mm;
    } else if (tag === 'masscomponent' || tag === 'shockcord') {
      comp = createComponent('mass', { kind: 'other', mass: +((val(el, 'mass', 0) || 0) * 1000).toFixed(1), length: (val(el, 'packedlength', 0.02) || 0.02) * 100 });
    } else if (tag === 'parachute' || tag === 'streamer') {
      const ev = (el.querySelector(':scope > deployevent')?.textContent || 'apogee').toLowerCase();
      const diameter = tag === 'parachute' ? val(el, 'diameter', 0.3) * 100 : Math.sqrt((val(el, 'striplength', 1) * val(el, 'stripwidth', 0.05)) * 4 / Math.PI) * 100;
      comp = createComponent('parachute', {
        enabled: true, diameter: +diameter.toFixed(1), cd: val(el, 'cd', 0.8) === 'auto' ? 0.8 : (val(el, 'cd', 0.8) || 0.8),
        deployMode: ev === 'ejection' ? 'delay' : ev === 'altitude' ? 'altitude' : 'apogee',
        deployAltitude: val(el, 'deployaltitude', 200), packedLength: (val(el, 'packedlength', 0.04) || 0.04) * 100,
      });
    }
    if (!comp) continue;
    comp.name = el.querySelector(':scope > name')?.textContent || comp.name;
    const len = comp.type === 'finset' ? comp.rootChord : (comp.type === 'parachute' ? comp.packedLength : comp.length);
    const pos = readPosition(el, len);
    comp.positionRef = pos.positionRef;
    comp.offset = pos.middle ? +(pos.offset + (tubeEl._lenCm || 0) / 2 - len / 2).toFixed(2) : pos.offset;
    out.push(comp);
  }
  return out;
}

/** Converts OpenRocket XML to a RocketForge design (keeps launch conditions and PET data of the current design). */
export function parseOrkXml(xml, base = state.config) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror') || !doc.querySelector('rocket')) throw new Error('invalid');
  const comps = [];
  const motorRef = { el: null };
  let lastAft = null;
  const stages = [...doc.querySelectorAll('rocket > subcomponents > stage')];
  for (const stage of stages) {
    for (const el of stage.querySelector(':scope > subcomponents')?.children || []) {
      const tag = el.tagName.toLowerCase();
      const name = el.querySelector(':scope > name')?.textContent || '';
      if (tag === 'nosecone' && !comps.some(c => c.type === 'nosecone')) {
        const ar = val(el, 'aftradius', 'auto');
        const shape = (el.querySelector(':scope > shape')?.textContent || 'ogive').toLowerCase();
        const nose = createComponent('nosecone', {
          name, profile: ORK_TO_SHAPE[shape] || 'ogive', length: +(val(el, 'length', 0.1) * 100).toFixed(2),
          autoDiameter: ar === 'auto', diameter: ar === 'auto' ? 4 : +(ar * 200).toFixed(2),
          wallThickness: +((val(el, 'thickness', 0.002) || 0.002) * 1000).toFixed(2), material: guessMaterial(el),
        });
        const ballast = [...el.querySelectorAll(':scope > subcomponents > masscomponent')].reduce((s, mc) => s + (val(mc, 'mass', 0) || 0) * 1000, 0);
        nose.ballast = +ballast.toFixed(1);
        comps.push(nose);
      } else if (tag === 'bodytube') {
        const r = val(el, 'radius', 'auto');
        const lenCm = +(val(el, 'length', 0.3) * 100).toFixed(2);
        el._lenCm = lenCm;
        const tube = createComponent('bodytube', {
          name, length: lenCm, diameter: r === 'auto' ? (lastAft ?? 4) : +(r * 200).toFixed(2),
          wallThickness: +((val(el, 'thickness', 0.001) || 0.001) * 1000).toFixed(2), material: guessMaterial(el), children: [],
        });
        tube.children = childrenFromOrk(el, motorRef);
        if (!motorRef.el && el.querySelector(':scope > motormount')) motorRef.el = el.querySelector(':scope > motormount');
        comps.push(tube);
        lastAft = tube.diameter;
      } else if (tag === 'transition') {
        const fr = val(el, 'foreradius', 'auto'), ar = val(el, 'aftradius', 'auto');
        const shape = (el.querySelector(':scope > shape')?.textContent || 'conical').toLowerCase();
        const aft = ar === 'auto' ? (lastAft ?? 4) * 0.7 : ar * 200;
        comps.push(createComponent('transition', {
          name, shape: ['ogive', 'parabolic'].includes(shape) ? shape : 'conical', length: +(val(el, 'length', 0.04) * 100).toFixed(2),
          autoForeDiameter: fr === 'auto', foreDiameter: fr === 'auto' ? (lastAft ?? 4) : +(fr * 200).toFixed(2), aftDiameter: +aft.toFixed(2),
          wallThickness: +((val(el, 'thickness', 0.001) || 0.001) * 1000).toFixed(2), material: guessMaterial(el),
        }));
        lastAft = +aft.toFixed(2);
      }
    }
  }
  if (!comps.some(c => c.type === 'bodytube')) throw new Error('invalid');
  if (!comps.some(c => c.type === 'nosecone')) comps.unshift(createComponent('nosecone', { diameter: comps[0].diameter }));

  const cfg = JSON.parse(JSON.stringify(base || PRESETS.intermediario));
  cfg.name = doc.querySelector('rocket > name')?.textContent || 'OpenRocket design';
  cfg.components = comps;
  // Motor: find a catalogue motor with the same designation
  const mEl = motorRef.el?.querySelector('motor');
  if (mEl) {
    const des = mEl.querySelector('designation')?.textContent?.trim() || '';
    const mfr = (mEl.querySelector('manufacturer')?.textContent || '').toLowerCase();
    const found = findCatalogueMotor(des, mfr);
    cfg.propulsionMode = 'solid';
    if (found) cfg.motor = { id: found.id, delay: parseFloat(mEl.querySelector('delay')?.textContent) || 'P', overhang: +((val(motorRef.el, 'overhang', 0) || 0) * 100).toFixed(2) };
  }
  return cfg;
}

function findCatalogueMotor(designation, mfr) {
  const norm = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const target = norm(designation);
  const all = allMotors();
  return all.find(mo => norm(mo.designation) === target && (!mfr || mo.manufacturer.toLowerCase().includes(mfr.split(' ')[0])))
    || all.find(mo => norm(mo.designation) === target)
    || all.find(mo => norm(mo.name) === target.replace(/-?\d+$/, ''));
}

async function readOrkText(file) {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) { // ZIP
    const zip = await JSZip.loadAsync(buf);
    const entry = zip.file(/\.ork$/i)[0] || zip.file(/\.xml$/i)[0];
    return entry.async('string');
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b && typeof DecompressionStream !== 'undefined') { // GZIP
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }
  return new TextDecoder().decode(buf);
}

export async function importORK(ev) {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try {
    const cfg = parseOrkXml(await readOrkText(f));
    pushHistory();
    loadConfig(cfg);
    syncSimControls();
    refreshAll();
    closeModal('modal-export');
    showToast(t('toast.orkImported', { n: cfg.components.length }));
  } catch (err) {
    console.warn(err);
    showToast(t('toast.orkInvalid'));
  }
}
