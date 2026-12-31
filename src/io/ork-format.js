/**
 * OpenRocket .ork file format (rocket.ork XML), read and write.
 *
 * Reading keeps everything RocketForge does not model (decals, presets, other flight
 * configurations, simulations, inside appearance...) as raw XML on each component (its "ork" field)
 * or on the design (`cfg.ork`), and writes it back unchanged, so a file can go
 * OpenRocket -> RocketForge -> OpenRocket without losing anything.
 *
 * Units: OpenRocket uses meters, kilograms and degrees; RocketForge uses cm, mm (thickness) and g.
 * This module has no UI code: it needs only DOMParser and XMLSerializer (browser, or jsdom in tests).
 */
import { createComponent, layoutRocket, findMotorMount, findPressureVessel, walkComponents, FORMAT_VERSION, CLUSTER_COUNTS } from '../core/components.js';
import { rootLineOf } from '../core/shapes.js';
import { MATERIALS } from '../data/materials.js';
import { allMotors, getMotor, registerEmbeddedMotors } from '../data/motors.js';
import { analyzeStack } from '../physics/rocket-physics.js';

/* ------------------------------------------------------------------ */
/* Tag maps                                                            */
/* ------------------------------------------------------------------ */

const TYPE_OF_TAG = {
  nosecone: 'nosecone', bodytube: 'bodytube', transition: 'transition',
  trapezoidfinset: 'finset', ellipticalfinset: 'finset', freeformfinset: 'finset',
  tubefinset: 'tubefinset', launchlug: 'launchlug', railbutton: 'railbutton',
  innertube: 'innertube', tubecoupler: 'tubecoupler', centeringring: 'centeringring',
  bulkhead: 'bulkhead', engineblock: 'engineblock', masscomponent: 'mass',
  shockcord: 'shockcord', parachute: 'parachute', streamer: 'streamer',
  podset: 'podset', parallelstage: 'podset',
};

/** OpenRocket mass component types <-> RocketForge mass kinds. */
const MASS_KIND_FROM_ORK = { masscomponent: 'other', altimeter: 'altimeter', flightcomputer: 'electronics', deploymentcharge: 'other', tracker: 'electronics', payload: 'payload', recoveryhardware: 'other', battery: 'battery' };
const MASS_KIND_TO_ORK = { payload: 'payload', ballast: 'masscomponent', electronics: 'flightcomputer', battery: 'battery', altimeter: 'altimeter', other: 'masscomponent' };

/** Deployment events. RocketForge 'delay' is OpenRocket's 'ejection' (motor ejection charge). */
const DEPLOY_FROM_ORK = { apogee: 'apogee', ejection: 'delay', altitude: 'altitude', launch: 'launch', never: 'never', lowerstageseparation: 'separation' };
const DEPLOY_TO_ORK = { apogee: 'apogee', delay: 'ejection', ejection: 'ejection', altitude: 'altitude', launch: 'launch', never: 'never', separation: 'lowerstageseparation' };

/** Tags read into the model for every component (everything else is kept as raw XML). */
const COMMON_TAGS = ['name', 'id', 'comment', 'appearance', 'finish', 'material', 'axialoffset', 'position', 'overridemass', 'overridecg', 'overridecd', 'overridesubcomponentsmass', 'overridesubcomponentscg', 'overridesubcomponentscd', 'subcomponents'];

const KNOWN_TAGS = {
  nosecone: ['length', 'thickness', 'shape', 'shapeparameter', 'aftradius', 'aftshoulderradius', 'aftshoulderlength', 'aftshoulderthickness', 'aftshouldercapped', 'isflipped'],
  bodytube: ['length', 'thickness', 'radius', 'motormount'],
  transition: ['length', 'thickness', 'shape', 'shapeparameter', 'foreradius', 'aftradius', 'foreshoulderradius', 'foreshoulderlength', 'foreshoulderthickness', 'foreshouldercapped', 'aftshoulderradius', 'aftshoulderlength', 'aftshoulderthickness', 'aftshouldercapped'],
  finset: ['fincount', 'instancecount', 'angleoffset', 'rotation', 'thickness', 'crosssection', 'cant', 'filletradius', 'tabheight', 'tablength', 'tabposition', 'rootchord', 'tipchord', 'sweeplength', 'height', 'finpoints'],
  tubefinset: ['fincount', 'instancecount', 'angleoffset', 'rotation', 'length', 'radius', 'outerradius', 'thickness'],
  launchlug: ['radius', 'length', 'thickness', 'instancecount', 'instanceseparation', 'angleoffset', 'radialdirection'],
  railbutton: ['outerdiameter', 'innerdiameter', 'height', 'baseheight', 'flangeheight', 'screwheight', 'instancecount', 'instanceseparation', 'angleoffset'],
  innertube: ['length', 'outerradius', 'thickness', 'clusterconfiguration', 'clusterscale', 'clusterrotation', 'motormount'],
  tubecoupler: ['instancecount', 'instanceseparation', 'length', 'outerradius', 'thickness'],
  centeringring: ['instancecount', 'instanceseparation', 'length', 'outerradius', 'innerradius'],
  bulkhead: ['instancecount', 'instanceseparation', 'length', 'outerradius'],
  engineblock: ['instancecount', 'instanceseparation', 'length', 'outerradius', 'thickness'],
  mass: ['instancecount', 'instanceseparation', 'mass', 'masscomponenttype', 'packedlength', 'packedradius'],
  shockcord: ['cordlength', 'packedlength', 'packedradius'],
  parachute: ['cd', 'deployevent', 'deployaltitude', 'deploydelay', 'diameter', 'linecount', 'linelength', 'linematerial', 'packedlength', 'packedradius'],
  streamer: ['cd', 'deployevent', 'deployaltitude', 'deploydelay', 'striplength', 'stripwidth', 'packedlength', 'packedradius'],
  podset: ['instancecount', 'radiusoffset', 'angleoffset', 'separationevent', 'separationdelay', 'separationaltitude'],
};

/* ------------------------------------------------------------------ */
/* XML helpers                                                         */
/* ------------------------------------------------------------------ */

const serialize = (node) => new globalThis.XMLSerializer().serializeToString(node).replace(/ xmlns="[^"]*"/g, '');
const kids = (el) => Array.from(el.children || []);
const child = (el, tag) => kids(el).find(k => k.tagName.toLowerCase() === tag) || null;
const text = (el, tag) => child(el, tag)?.textContent.trim() ?? null;

/** Number from a child tag ('auto ...' and 'filled' handled by the caller). */
function num(el, tag, def = null) {
  const s = text(el, tag);
  if (s == null) return def;
  const v = parseFloat(s.replace(/^auto\s*/, ''));
  return Number.isFinite(v) ? v : def;
}
const isAuto = (el, tag) => /^auto/.test(text(el, tag) || '');
const isFilled = (el, tag) => (text(el, tag) || '') === 'filled';
const bool = (el, tag) => (text(el, tag) || '').toLowerCase() === 'true';
const round = (v, d = 4) => (v == null ? v : +(+v).toFixed(d));
const esc = (s) => String(s ?? '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const mStr = (cm) => String(+(cm / 100).toPrecision(12));
const n = (v) => String(+(+v).toPrecision(10));

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

/** Picks the RocketForge look for an OpenRocket material name. */
export function guessMaterial(name = '', type = 'bulk') {
  const s = name.toLowerCase();
  const table = [['balsa', 'balsa'], ['cardboard', 'kraft'], ['kraft', 'kraft'], ['paper', 'kraft'], ['phenolic', 'kraft'], ['fiberglass', 'fiberglass'], ['fibreglass', 'fiberglass'], ['g10', 'fiberglass'], ['glass', 'fiberglass'],
    ['plywood', 'plywood'], ['birch', 'plywood'], ['basswood', 'plywood'], ['wood', 'plywood'], ['alumin', 'aluminum'], ['steel', 'aluminum'], ['titanium', 'aluminum'], ['brass', 'aluminum'],
    ['carbon', 'carbon'], ['pla', 'pla'], ['abs', 'abs'], ['pvc', 'pvc'], ['polycarbonate', 'pet'], ['acrylic', 'pet'], ['pet', 'pet'], ['polystyrene', 'glossy'], ['nylon', 'glossy'], ['polyethylene', 'matte']];
  for (const [k, v] of table) if (s.includes(k)) return v;
  return type === 'bulk' ? 'glossy' : 'matte';
}

function readMaterial(el, tag = 'material') {
  const m = child(el, tag);
  if (!m) return {};
  const type = m.getAttribute('type') || 'bulk';
  const density = parseFloat(m.getAttribute('density'));
  return {
    material: guessMaterial(m.textContent.trim(), type),
    materialName: m.textContent.trim(),
    materialType: type,
    density: Number.isFinite(density) ? density : null,
    materialGroup: m.getAttribute('group') || null,
    materialShear: m.getAttribute('shearModulus') || null,
  };
}

function readPosition(el) {
  const p = child(el, 'axialoffset') || child(el, 'position');
  if (!p) return { positionRef: 'top', offset: 0 };
  let ref = (p.getAttribute('method') || p.getAttribute('type') || 'top').toLowerCase();
  if (ref === 'after') ref = 'top';
  return { positionRef: ref, offset: round((parseFloat(p.textContent) || 0) * 100, 4) };
}

function readColor(el) {
  const paint = child(el, 'appearance') ? child(child(el, 'appearance'), 'paint') : child(el, 'color');
  if (!paint) return null;
  const c = ['red', 'green', 'blue'].map(k => Math.max(0, Math.min(255, parseInt(paint.getAttribute(k), 10) || 0)));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

function readOverrides(el) {
  const o = {};
  const mass = num(el, 'overridemass');
  if (mass != null) o.overrideMass = round(mass * 1000, 4);
  const cg = num(el, 'overridecg');
  if (cg != null) o.overrideCG = round(cg * 100, 4);
  const cd = num(el, 'overridecd');
  if (cd != null) o.overrideCd = cd;
  if (bool(el, 'overridesubcomponentsmass') || bool(el, 'overridesubcomponents')) o.overrideSubcomponents = true;
  if (child(el, 'overridesubcomponentscg')) o.overrideSubcomponentsCG = bool(el, 'overridesubcomponentscg');
  if (child(el, 'overridesubcomponentscd')) o.overrideSubcomponentsCd = bool(el, 'overridesubcomponentscd');
  return o;
}

/** A motor element -> RocketForge motor settings (finds the motor in the catalogue or the file). */
function readMotor(motorEl, ignitionEl, overhang, ctx) {
  if (!motorEl) return null;
  const designation = text(motorEl, 'designation') || '';
  const manufacturer = text(motorEl, 'manufacturer') || '';
  const digest = text(motorEl, 'digest');
  const found = (digest && ctx.motorsByDigest[digest]) || findCatalogueMotor(designation, manufacturer);
  const delayTxt = text(motorEl, 'delay');
  const delay = delayTxt == null || delayTxt === 'none' || delayTxt === 'NaN' ? 'P' : parseFloat(delayTxt);
  return {
    id: found?.id || null,
    designation, manufacturer, digest,
    delay: Number.isFinite(delay) ? delay : 'P',
    overhang: round((overhang || 0) * 100, 4),
    ignitionEvent: ignitionEl ? (text(ignitionEl, 'ignitionevent') || 'automatic') : 'automatic',
    ignitionDelay: ignitionEl ? (num(ignitionEl, 'ignitiondelay', 0) || 0) : 0,
  };
}

/** Finds a catalogue motor by designation (and maker, when given). */
export function findCatalogueMotor(designation, mfr = '') {
  const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const target = norm(designation);
  const maker = (mfr || '').toLowerCase().split(/\s+/)[0];
  const all = allMotors();
  const byName = all.filter(mo => norm(mo.designation) === target || norm(mo.name) === target);
  return byName.find(mo => !maker || mo.manufacturer.toLowerCase().includes(maker) || (mo.mfr || '').toLowerCase().includes(maker))
    || byName[0]
    || all.find(mo => norm(mo.name) === target.replace(/-?\d+[A-Z]?$/, ''));
}

/** The motor mount: its motor in the default configuration, the rest kept raw. */
function readMotorMount(el, ctx) {
  const mm = child(el, 'motormount');
  if (!mm) return {};
  const overhang = num(mm, 'overhang', 0);
  const motors = kids(mm).filter(k => k.tagName.toLowerCase() === 'motor');
  const motorEl = motors.find(k => k.getAttribute('configid') === ctx.defaultConfig) || (ctx.defaultConfig ? null : motors[0]);
  const ignEl = kids(mm).find(k => k.tagName.toLowerCase() === 'ignitionconfiguration' && k.getAttribute('configid') === ctx.defaultConfig);
  const motor = readMotor(motorEl, ignEl || mm, overhang, ctx);
  return { motorMount: true, motor: motor && (motor.id || motor.designation) ? motor : null, mountRaw: serialize(mm) };
}

/** Default flight configuration's value of a per-configuration setting (separation, deployment). */
function configValue(el, confTag, tag, ctx) {
  const conf = kids(el).find(k => k.tagName.toLowerCase() === confTag && k.getAttribute('configid') === ctx.defaultConfig);
  return conf && text(conf, tag) != null ? text(conf, tag) : text(el, tag);
}

function readComponent(el, ctx) {
  const tag = el.tagName.toLowerCase();
  const type = TYPE_OF_TAG[tag];
  if (!type) return null;
  const c = { name: text(el, 'name') || '', ...readMaterial(el), ...readPosition(el), ...readOverrides(el) };
  const finish = text(el, 'finish');
  if (finish) c.finish = finish;
  const comment = text(el, 'comment');
  if (comment) c.comment = comment;
  const color = readColor(el);
  if (color) c.color = color;
  const ork = { id: text(el, 'id'), tag, color, extra: [] };
  if (child(el, 'appearance')) ork.appearance = serialize(child(el, 'appearance'));

  const len = num(el, 'length');
  switch (type) {
    case 'nosecone': {
      Object.assign(c, {
        length: round(len * 100), profile: text(el, 'shape') || 'ogive', shapeParameter: num(el, 'shapeparameter', null),
        autoDiameter: isAuto(el, 'aftradius'), diameter: round(num(el, 'aftradius', 0.0125) * 200),
        filled: isFilled(el, 'thickness'), wallThickness: isFilled(el, 'thickness') ? 0 : round((num(el, 'thickness', 0.002) || 0) * 1000),
        shoulderLength: round(num(el, 'aftshoulderlength', 0) * 100), shoulderDiameter: round(num(el, 'aftshoulderradius', 0) * 200),
        shoulderThickness: round(num(el, 'aftshoulderthickness', 0) * 1000), shoulderCapped: bool(el, 'aftshouldercapped'), flipped: bool(el, 'isflipped'),
      });
      if (c.shapeParameter == null) delete c.shapeParameter;
      break;
    }
    case 'transition':
      Object.assign(c, {
        length: round(len * 100), shape: text(el, 'shape') || 'conical', shapeParameter: num(el, 'shapeparameter', null),
        autoForeDiameter: isAuto(el, 'foreradius'), foreDiameter: round(num(el, 'foreradius', 0.0125) * 200),
        autoAftDiameter: isAuto(el, 'aftradius'), aftDiameter: round(num(el, 'aftradius', 0.01) * 200),
        filled: isFilled(el, 'thickness'), wallThickness: isFilled(el, 'thickness') ? 0 : round((num(el, 'thickness', 0.002) || 0) * 1000),
        foreShoulderLength: round(num(el, 'foreshoulderlength', 0) * 100), foreShoulderDiameter: round(num(el, 'foreshoulderradius', 0) * 200),
        foreShoulderThickness: round(num(el, 'foreshoulderthickness', 0) * 1000), foreShoulderCapped: bool(el, 'foreshouldercapped'),
        aftShoulderLength: round(num(el, 'aftshoulderlength', 0) * 100), aftShoulderDiameter: round(num(el, 'aftshoulderradius', 0) * 200),
        aftShoulderThickness: round(num(el, 'aftshoulderthickness', 0) * 1000), aftShoulderCapped: bool(el, 'aftshouldercapped'),
      });
      if (c.shapeParameter == null) delete c.shapeParameter;
      break;
    case 'bodytube':
      Object.assign(c, {
        length: round(len * 100), autoDiameter: isAuto(el, 'radius'), diameter: round(num(el, 'radius', 0.0125) * 200),
        filled: isFilled(el, 'thickness'), wallThickness: isFilled(el, 'thickness') ? 0 : round((num(el, 'thickness', 0.001) || 0) * 1000),
        ...readMotorMount(el, ctx),
      });
      break;
    case 'finset': {
      Object.assign(c, {
        count: num(el, 'fincount', null) ?? num(el, 'instancecount', 3),
        angleDeg: num(el, 'angleoffset', 0), rotationDeg: num(el, 'rotation', 0) || 0,
        thickness: round(num(el, 'thickness', 0.003) * 1000), crossSection: text(el, 'crosssection') || 'square',
        cant: num(el, 'cant', 0) || 0, filletRadius: round(num(el, 'filletradius', 0) * 100),
        tabHeight: round(num(el, 'tabheight', 0) * 100), tabLength: round(num(el, 'tablength', 0) * 100),
        tabOffset: round(num(el, 'tabposition', 0) * 100),
      });
      const fm = readMaterial(el, 'filletmaterial');
      if (fm.materialName) c.filletMaterial = fm;
      if (tag === 'freeformfinset') {
        const pts = kids(child(el, 'finpoints') || el).filter(k => k.tagName.toLowerCase() === 'point')
          .map(p => [round(parseFloat(p.getAttribute('x')) * 100), round(parseFloat(p.getAttribute('y')) * 100)]);
        const [end, back] = pts.slice(-2);
        if (pts.length > 3 && back[1] < 0 && Math.abs(back[0] - end[0]) < 0.001 && Math.abs(end[1]) < 0.001) { pts.pop(); c.molded = true; }
        c.mode = 'freeform'; c.points = pts;
        c.rootChord = round(Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0])));
        c.span = round(Math.max(...pts.map(p => p[1])));
      } else if (tag === 'ellipticalfinset') {
        Object.assign(c, { mode: 'elliptical', rootChord: round(num(el, 'rootchord', 0.05) * 100), span: round(num(el, 'height', 0.05) * 100) });
      } else {
        Object.assign(c, {
          mode: 'trapezoidal', rootChord: round(num(el, 'rootchord', 0.05) * 100), tipChord: round(num(el, 'tipchord', 0.03) * 100),
          sweep: round(num(el, 'sweeplength', 0.02) * 100), span: round(num(el, 'height', 0.03) * 100),
        });
      }
      break;
    }
    case 'tubefinset': {
      const radTag = child(el, 'outerradius') ? 'outerradius' : 'radius';
      Object.assign(c, {
        count: num(el, 'fincount', null) ?? num(el, 'instancecount', 6), length: round(len * 100),
        autoDiameter: isAuto(el, radTag), outerDiameter: round(num(el, radTag, 0.0125) * 200),
        thickness: round((num(el, 'thickness', 0.0008) || 0) * 1000), angleDeg: num(el, 'angleoffset', 0), rotationDeg: num(el, 'rotation', 0) || 0,
      });
      break;
    }
    case 'launchlug':
      Object.assign(c, {
        length: round(len * 100), diameter: round(num(el, 'radius', 0.003) * 200), wallThickness: round((num(el, 'thickness', 0.0005) || 0) * 1000),
        count: num(el, 'instancecount', 1), separation: round(num(el, 'instanceseparation', 0) * 100),
        angleDeg: num(el, 'angleoffset', null) ?? num(el, 'radialdirection', 0),
      });
      break;
    case 'railbutton':
      Object.assign(c, {
        outerDiameter: round((num(el, 'outerdiameter', 0.0097) || 0) * 100), innerDiameter: round((num(el, 'innerdiameter', 0.008) || 0) * 100),
        height: round((num(el, 'height', 0.0097) || 0) * 100), baseHeight: round((num(el, 'baseheight', 0.002) || 0) * 100),
        flangeHeight: round((num(el, 'flangeheight', 0.002) || 0) * 100), screwHeight: round(num(el, 'screwheight', 0) * 100),
        count: num(el, 'instancecount', 2), separation: round(num(el, 'instanceseparation', 0) * 100), angleDeg: num(el, 'angleoffset', 0),
      });
      break;
    case 'innertube':
      Object.assign(c, {
        length: round(len * 100), diameter: round(num(el, 'outerradius', 0.01) * 200), wallThickness: round((num(el, 'thickness', 0.0005) || 0) * 1000),
        cluster: text(el, 'clusterconfiguration') || 'single', clusterScale: num(el, 'clusterscale', 1), clusterRotation: num(el, 'clusterrotation', 0),
        motorMount: false, ...readMotorMount(el, ctx),
      });
      break;
    case 'tubecoupler':
      Object.assign(c, {
        length: round(len * 100), autoDiameter: isAuto(el, 'outerradius'), diameter: round(num(el, 'outerradius', 0.012) * 200),
        wallThickness: round((num(el, 'thickness', 0.001) || 0) * 1000),
      });
      break;
    case 'centeringring':
      Object.assign(c, {
        length: round(len * 100), autoDiameter: isAuto(el, 'outerradius'), diameter: round(num(el, 'outerradius', 0.012) * 200),
        autoInnerDiameter: isAuto(el, 'innerradius'), innerDiameter: round((num(el, 'innerradius', 0.009) || 0) * 200),
      });
      break;
    case 'bulkhead':
      Object.assign(c, { length: round(len * 100), autoDiameter: isAuto(el, 'outerradius'), diameter: round(num(el, 'outerradius', 0.012) * 200) });
      break;
    case 'engineblock':
      Object.assign(c, {
        length: round(len * 100), autoDiameter: isAuto(el, 'outerradius'), diameter: round(num(el, 'outerradius', 0.009) * 200),
        wallThickness: round((num(el, 'thickness', 0.002) || 0) * 1000),
      });
      break;
    case 'mass': {
      const kind = MASS_KIND_FROM_ORK[(text(el, 'masscomponenttype') || 'masscomponent').toLowerCase()] || 'other';
      Object.assign(c, {
        mass: round(num(el, 'mass', 0) * 1000), kind, orkMassType: text(el, 'masscomponenttype') || 'masscomponent',
        length: round((num(el, 'packedlength', 0.02) || 0) * 100), packedDiameter: round(num(el, 'packedradius', 0) * 200),
      });
      break;
    }
    case 'shockcord':
      Object.assign(c, {
        cordLength: round((num(el, 'cordlength', 0.4) || 0) * 100), packedLength: round((num(el, 'packedlength', 0.03) || 0) * 100),
        packedDiameter: round((num(el, 'packedradius', 0.006) || 0) * 200),
      });
      break;
    case 'parachute':
    case 'streamer': {
      const ev = (configValue(el, 'deploymentconfiguration', 'deployevent', ctx) || 'apogee').toLowerCase();
      const cdTxt = text(el, 'cd') || 'auto';
      Object.assign(c, {
        enabled: ev !== 'never', deployMode: DEPLOY_FROM_ORK[ev] || 'apogee', orkDeployEvent: ev,
        deployAltitude: parseFloat(configValue(el, 'deploymentconfiguration', 'deployaltitude', ctx) ?? 200),
        deployDelay: parseFloat(configValue(el, 'deploymentconfiguration', 'deploydelay', ctx) ?? 0),
        autoCd: /^auto/.test(cdTxt), cd: parseFloat(cdTxt.replace(/^auto\s*/, '')) || (type === 'parachute' ? 0.8 : 0.6),
        packedLength: round((num(el, 'packedlength', 0.04) || 0) * 100), packedDiameter: round((num(el, 'packedradius', 0.01) || 0) * 200),
      });
      if (type === 'parachute') {
        Object.assign(c, { diameter: round(num(el, 'diameter', 0.3) * 100), lineCount: num(el, 'linecount', 6), lineLength: round((num(el, 'linelength', 0.3) || 0) * 100) });
        const lm = child(el, 'linematerial');
        if (lm) { c.lineDensity = parseFloat(lm.getAttribute('density')); c.lineMaterialName = lm.textContent.trim(); c.lineMaterialGroup = lm.getAttribute('group') || undefined; }
      } else {
        Object.assign(c, { stripLength: round(num(el, 'striplength', 1) * 100), stripWidth: round(num(el, 'stripwidth', 0.05) * 100) });
      }
      break;
    }
    case 'podset': {
      const ro = child(el, 'radiusoffset');
      const method = ro?.getAttribute('method') || 'relative';
      const v = (parseFloat(ro?.textContent) || 0) * 100;
      Object.assign(c, {
        booster: tag === 'parallelstage', count: num(el, 'instancecount', 2), angleDeg: num(el, 'angleoffset', 0),
        radialMethod: method, radialValue: round(v),
        separationEvent: (configValue(el, 'separationconfiguration', 'separationevent', ctx) || 'burnout').toLowerCase(),
        separationDelay: parseFloat(configValue(el, 'separationconfiguration', 'separationdelay', ctx) ?? 0),
        components: [],
      });
      break;
    }
    default:
  }

  // Internal parts can be repeated along the axis (OpenRocket instance count).
  if (['tubecoupler', 'centeringring', 'bulkhead', 'engineblock', 'mass'].includes(type) && child(el, 'instancecount')) {
    c.count = num(el, 'instancecount', 1);
    c.separation = round(num(el, 'instanceseparation', 0) * 100);
  }

  // Children (or a pod's own body components)
  const subs = child(el, 'subcomponents');
  if (subs) {
    const list = [];
    for (const k of kids(subs)) {
      const comp = readComponent(k, ctx);
      if (comp) list.push(comp);
      else ork.extraChildren = [...(ork.extraChildren || []), serialize(k)];
    }
    if (type === 'podset') c.components = list;
    else c.children = list;
  }

  // Keep every tag we do not read
  const known = new Set([...COMMON_TAGS, ...(KNOWN_TAGS[type] || [])]);
  if (type === 'parachute' || type === 'streamer') known.add('deploymentconfiguration');
  if (type === 'podset') known.add('separationconfiguration');
  for (const k of kids(el)) if (!known.has(k.tagName.toLowerCase())) ork.extra.push(serialize(k));
  if (c.mountRaw) { ork.motormount = c.mountRaw; delete c.mountRaw; }
  if (type === 'parachute' || type === 'streamer') {
    const dc = kids(el).filter(k => k.tagName.toLowerCase() === 'deploymentconfiguration');
    if (dc.length) ork.deployConfigs = dc.map(serialize);
  }
  if (type === 'podset') {
    const sc = kids(el).filter(k => k.tagName.toLowerCase() === 'separationconfiguration');
    if (sc.length) ork.separationConfigs = sc.map(serialize);
  }

  // The original tags (everything but the children): written back unchanged while the part is unchanged.
  ork.raw = kids(el).filter(k => k.tagName.toLowerCase() !== 'subcomponents').map(serialize);
  const comp = createComponent(type, c);
  if (!color) ork.defaultColor = comp.color;
  if (type !== 'podset' && !comp.children && (type === 'nosecone' || type === 'bodytube' || type === 'transition' || type === 'innertube' || type === 'tubecoupler')) comp.children = [];
  comp.ork = ork;
  return comp;
}

/** Reads a simulation's launch conditions and OpenRocket's stored results. */
function readSimulation(sim) {
  const cond = child(sim, 'conditions');
  const fd = child(sim, 'flightdata');
  const out = { name: text(sim, 'name') || '', configId: cond ? text(cond, 'configid') : null, status: sim.getAttribute('status') };
  if (cond) {
    out.conditions = {
      rodLength: num(cond, 'launchrodlength', 1), rodAngle: num(cond, 'launchrodangle', 0),
      windAverage: num(cond, 'windaverage', 0), launchAltitude: num(cond, 'launchaltitude', 0),
      timeStep: num(cond, 'timestep', 0.05),
    };
  }
  if (fd) {
    out.results = {};
    for (const a of fd.attributes) out.results[a.name] = parseFloat(a.value);
    // First data point: stability, CG, CP and drag as OpenRocket computed them at launch.
    const branch = child(fd, 'databranch');
    if (branch) {
      const types = (branch.getAttribute('types') || '').split(',');
      const points = kids(branch).filter(k => k.tagName.toLowerCase() === 'datapoint');
      const pick = (p) => {
        const v = (p.textContent || '').split(',').map(Number);
        const o = {};
        for (const key of ['time', 'mass', 'cg_location', 'cp_location', 'stability', 'drag_coeff', 'friction_drag_coeff', 'pressure_drag_coeff', 'base_drag_coeff', 'velocity_total', 'mach_number', 'thrust_force', 'altitude', 'reynolds_number']) {
          const i = types.indexOf(key);
          if (i >= 0) o[key] = v[i];
        }
        return o;
      };
      if (points.length) {
        out.launch = pick(points[0]);
        // CP and stability are not defined at t = 0; take the first point that has them.
        const firstAero = points.map(pick).find(p => Number.isFinite(p.cp_location) && Number.isFinite(p.stability));
        if (firstAero) Object.assign(out.launch, { cp_location: firstAero.cp_location, stability: firstAero.stability, stabilityTime: firstAero.time });
        // A point at full speed during coast, for drag comparisons.
        const iv = types.indexOf('velocity_total'), it = types.indexOf('thrust_force');
        let best = null;
        for (const p of points) {
          const v = (p.textContent || '').split(',').map(Number);
          if (it >= 0 && v[it] > 0) continue;
          if (!best || v[iv] > best.v) best = { v: v[iv], p };
        }
        if (best) out.coast = pick(best.p);
      }
    }
  }
  return out;
}

/**
 * Converts rocket.ork XML (and the other files of the .ork zip, as { path: string | Uint8Array })
 * into a RocketForge design.
 */
export function parseOrk(xml, files = {}, base = {}) {
  const doc = new globalThis.DOMParser().parseFromString(xml, 'text/xml');
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'openrocket' || doc.getElementsByTagName('parsererror').length) throw new Error('invalid');
  const rocket = child(root, 'rocket');
  if (!rocket) throw new Error('invalid');

  // Motors embedded in the file (exact thrust curves used by OpenRocket)
  const motorsByDigest = registerEmbeddedMotors(files);

  const configs = kids(rocket).filter(k => k.tagName.toLowerCase() === 'motorconfiguration');
  const defaultConfig = (configs.find(c => c.getAttribute('default') === 'true') || configs[0])?.getAttribute('configid') || null;
  const ctx = { defaultConfig, motorsByDigest };

  const components = [];
  const stages = [];
  const stageEls = kids(child(rocket, 'subcomponents') || rocket).filter(k => k.tagName.toLowerCase() === 'stage');
  stageEls.forEach((st, i) => {
    const extra = [];
    for (const k of kids(st)) {
      const t = k.tagName.toLowerCase();
      if (!['name', 'id', 'comment', 'subcomponents', 'separationevent', 'separationdelay', 'separationconfiguration', 'overridemass', 'overridecg', 'overridecd', 'overridesubcomponentsmass', 'overridesubcomponentscg', 'overridesubcomponentscd', 'overridesubcomponents'].includes(t)) extra.push(serialize(k));
    }
    const ov = readOverrides(st);
    const raw = kids(st).filter(k => k.tagName.toLowerCase() !== 'subcomponents').map(serialize);
    stages.push({
      ...ov,
      id: text(st, 'id'), comment: text(st, 'comment') || undefined,
      name: text(st, 'name') || '',
      separationEvent: (configValue(st, 'separationconfiguration', 'separationevent', ctx) || 'ejection').toLowerCase(),
      separationDelay: parseFloat(configValue(st, 'separationconfiguration', 'separationdelay', ctx) ?? 0),
      ork: { raw, extra, separationConfigs: kids(st).filter(k => k.tagName.toLowerCase() === 'separationconfiguration').map(serialize) },
    });
    for (const k of kids(child(st, 'subcomponents') || st)) {
      const comp = readComponent(k, ctx);
      if (comp) { comp.stage = i; components.push(comp); }
    }
  });
  if (!components.some(c => c.type === 'bodytube' || c.type === 'nosecone')) throw new Error('invalid');

  const rocketExtra = kids(rocket).filter(k => !['name', 'subcomponents'].includes(k.tagName.toLowerCase())).map(serialize);
  const docExtra = kids(root).filter(k => !['rocket', 'simulations'].includes(k.tagName.toLowerCase())).map(serialize);
  const simsEl = child(root, 'simulations');
  const simulations = simsEl ? kids(simsEl).filter(k => k.tagName.toLowerCase() === 'simulation').map(readSimulation) : [];

  const cfg = JSON.parse(JSON.stringify(base));
  cfg.formatVersion = FORMAT_VERSION;
  cfg.name = text(rocket, 'name') || 'OpenRocket design';
  delete cfg.nameKey;
  cfg.propulsionMode = 'solid';
  cfg.finish = cfg.finish || 'regular';
  cfg.components = components;
  cfg.stages = stages;
  cfg.pet = cfg.pet || { volumeL: 2, waterPct: 33, pressurePSI: 80, nozzleMm: 21, dryMassG: 150, vinegarAcidity: 4, vinegarML: 500, bakingSodaG: 40 };

  // Launch conditions of the simulation that uses the default configuration
  const sim = simulations.find(s => s.configId === defaultConfig) || simulations[0];
  cfg.env = { ...(cfg.env || {}), elevationAngle: 90, rodLength: 1, windSpeed: 0, vacuum: false };
  if (sim?.conditions) {
    cfg.env.rodLength = sim.conditions.rodLength;
    cfg.env.elevationAngle = 90 - (sim.conditions.rodAngle || 0);
    cfg.env.windSpeed = sim.conditions.windAverage || 0;
    cfg.env.launchAltitude = sim.conditions.launchAltitude || 0;
  }

  // Primary motor: the one in the main stage's mount becomes cfg.motor
  const layout = layoutRocket(cfg);
  const mount = findMotorMount(layout);
  const primaryMotor = mount.comp?.motor;
  if (primaryMotor?.id) {
    cfg.motor = { ...primaryMotor };
    delete mount.comp.motor;
  } else {
    cfg.motor = cfg.motor?.id ? cfg.motor : { id: 'Estes C6', delay: 5, overhang: 0 };
    if (!componentsWithMotor(cfg)) cfg.propulsionMode = 'solid';
  }

  cfg.ork = {
    version: root.getAttribute('version') || '1.9', creator: root.getAttribute('creator') || '',
    defaultConfig, rocketExtra, docExtra,
    // Simulation settings are kept; their recorded flight data (often megabytes) is dropped,
    // since OpenRocket recomputes it (the simulations are marked outdated on save).
    simulationsRaw: simsEl ? serialize(simsEl).replace(/<databranch\b[\s\S]*?<\/databranch>/g, '') : null,
    simulations,
    files: Object.fromEntries(Object.entries(files).filter(([p]) => p !== 'rocket.ork')),
    unknownMotors: unknownMotors(cfg),
  };
  signAll(cfg);
  return cfg;
}

function componentsWithMotor(cfg) {
  let n = 0;
  walkComponents(cfg, c => { if (c.motor?.id) n++; });
  return n;
}

function unknownMotors(cfg) {
  const out = [];
  walkComponents(cfg, c => { if (c.motor && !c.motor.id) out.push(c.motor.designation); });
  return out;
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

function materialXml(c, tag = 'material', defType = 'bulk', defName = null, defDensity = null) {
  const type = c.materialType || defType;
  let density = c.density;
  if (density == null) density = defDensity ?? (MATERIALS[c.material] || MATERIALS.kraft).density * 1000;
  const name = c.materialName || defName || c.material || 'Custom';
  const attrs = [`type="${type}"`, `density="${n(density)}"`];
  if (c.materialShear) attrs.push(`shearModulus="${esc(c.materialShear)}"`);
  if (c.materialGroup) attrs.push(`group="${esc(c.materialGroup)}"`);
  return `<${tag} ${attrs.join(' ')}>${esc(name)}</${tag}>`;
}

function positionXml(c) {
  const ref = c.positionRef || 'top';
  const v = mStr(c.offset || 0);
  return `<axialoffset method="${ref}">${v}</axialoffset><position type="${ref}">${v}</position>`;
}

function hex(c) {
  const v = /^#?([0-9a-f]{6})$/i.exec(c || '');
  if (!v) return [128, 128, 128];
  return [0, 2, 4].map(i => parseInt(v[1].slice(i, i + 2), 16));
}

function appearanceXml(c) {
  const [r, g, b] = hex(c.color);
  if (c.ork?.appearance) {
    if (!c.color || c.color === c.ork.color) return c.ork.appearance;
    return c.ork.appearance.replace(/<paint\b[^>]*\/>/, `<paint red="${r}" green="${g}" blue="${b}" alpha="255"/>`);
  }
  if (c.ork && c.color === c.ork.defaultColor) return '';
  return c.color ? `<appearance><paint red="${r}" green="${g}" blue="${b}" alpha="255"/><shine>0.3</shine></appearance>` : '';
}

function commonXml(c, nameFallback) {
  let x = `<name>${esc(c.name || nameFallback)}</name>`;
  if (c.ork?.id) x += `<id>${esc(c.ork.id)}</id>`;
  x += appearanceXml(c);
  if (c.comment) x += `<comment>${esc(c.comment)}</comment>`;
  if (c.overrideMass != null) x += `<overridemass>${n(c.overrideMass / 1000)}</overridemass>`;
  if (c.overrideCG != null) x += `<overridecg>${mStr(c.overrideCG)}</overridecg>`;
  if (c.overrideCd != null) x += `<overridecd>${n(c.overrideCd)}</overridecd>`;
  if (c.overrideMass != null || c.overrideCG != null || c.overrideCd != null) x += `<overridesubcomponentsmass>${!!c.overrideSubcomponents}</overridesubcomponentsmass>`;
  if (c.overrideSubcomponentsCG != null) x += `<overridesubcomponentscg>${!!c.overrideSubcomponentsCG}</overridesubcomponentscg>`;
  if (c.overrideSubcomponentsCd != null) x += `<overridesubcomponentscd>${!!c.overrideSubcomponentsCd}</overridesubcomponentscd>`;
  return x;
}

const finishXml = (c, cfg) => `<finish>${esc(c.finish || ({ rough: 'rough', matte: 'normal', regular: 'smooth', polished: 'polished', mirror: 'polished' }[cfg.finish] || 'normal'))}</finish>`;
const thick = (c, key = 'wallThickness') => (c.filled ? 'filled' : n((c[key] || 0) / 1000));
const radiusOrAuto = (auto, dCm) => (auto ? `auto ${mStr(dCm / 2)}` : mStr(dCm / 2));

/** Motor mount XML: the default configuration's motor comes from the model, other configurations are kept. */
function motorMountXml(comp, motor, cfg) {
  const configId = cfg.ork?.defaultConfig || 'rocketforge-default';
  const mo = motor?.id ? getMotor(motor.id) : null;
  const overhang = mStr(motor?.overhang || 0);
  const delay = motor ? (typeof motor.delay === 'number' ? motor.delay.toFixed(1) : 'none') : 'none';
  const kind = /reload/i.test(mo?.type || '') ? 'reload' : /hybrid/i.test(mo?.type || '') ? 'hybrid' : 'single';
  const motorXml = mo ? `<motor configid="${esc(configId)}"><type>${kind}</type><manufacturer>${esc(motor.manufacturer || mo.mfr || mo.manufacturer)}</manufacturer>${mo.digest || motor.digest ? `<digest>${esc(mo.digest || motor.digest)}</digest>` : ''}<designation>${esc(motor.designation || mo.designation || mo.name)}</designation><diameter>${n(mo.diameter / 100)}</diameter><length>${n(mo.length / 100)}</length><delay>${delay}</delay></motor>` : '';
  const ignXml = `<ignitionconfiguration configid="${esc(configId)}"><ignitionevent>${esc(motor?.ignitionEvent || 'automatic')}</ignitionevent><ignitiondelay>${n(motor?.ignitionDelay || 0)}</ignitiondelay></ignitionconfiguration>`;
  if (comp.ork?.motormount) {
    const doc = new globalThis.DOMParser().parseFromString(comp.ork.motormount, 'text/xml');
    const mm = doc.documentElement;
    const set = (tag, value) => { const e = child(mm, tag); if (e) e.textContent = value; };
    set('overhang', overhang);
    for (const k of kids(mm)) {
      const t = k.tagName.toLowerCase();
      if ((t === 'motor' || t === 'ignitionconfiguration') && k.getAttribute('configid') === configId) mm.removeChild(k);
    }
    const frag = new globalThis.DOMParser().parseFromString(`<x>${motorXml}${ignXml}</x>`, 'text/xml').documentElement;
    for (const k of kids(frag)) mm.appendChild(doc.importNode(k, true));
    return serialize(mm);
  }
  return `<motormount><ignitionevent>automatic</ignitionevent><ignitiondelay>0.0</ignitiondelay><overhang>${overhang}</overhang>${motorXml}${ignXml}</motormount>`;
}

/** What the model says about a part (its settings, and the main motor for the main mount). */
function compSig(c, cfg, primaryComp) {
  const skip = new Set(['id', 'children', 'components', 'ork', 'stage', 'nameKey']);
  const o = {};
  for (const k of Object.keys(c).sort()) if (!skip.has(k)) o[k] = c[k];
  if (c === primaryComp) o.__motor = cfg.propulsionMode === 'solid' ? cfg.motor : null;
  return JSON.stringify(o);
}

/** Records the signature of every part and stage right after reading, to detect edits later. */
function signAll(cfg) {
  const primaryComp = findMotorMount(layoutRocket(cfg)).comp;
  walkComponents(cfg, (c) => { if (c.ork) c.ork.sig = compSig(c, cfg, primaryComp); });
  (cfg.stages || []).forEach(st => { if (st.ork) st.ork.sig = stageSig(st); });
}

function stageSig(st) {
  const o = {};
  for (const k of Object.keys(st).sort()) if (k !== 'ork') o[k] = st[k];
  return JSON.stringify(o);
}

const instXml = (c) => (c.count != null ? `<instancecount>${c.count}</instancecount><instanceseparation>${mStr(c.separation || 0)}</instanceseparation>` : '');

function componentXml(c, cfg, primaryComp) {
  const extra = (c.ork?.extra || []).join('');
  const subList = c.type === 'podset' ? c.components : c.children;
  const sub = (subList?.length || c.ork?.extraChildren?.length)
    ? `<subcomponents>${(subList || []).map(k => componentXml(k, cfg, primaryComp)).join('')}${(c.ork?.extraChildren || []).join('')}</subcomponents>` : '';
  if (c.ork?.raw && c.ork.sig && c.ork.sig === compSig(c, cfg, primaryComp)) {
    // Unchanged part: its original tags, byte for byte.
    return `<${c.ork.tag}>${c.ork.raw.join('')}${sub}</${c.ork.tag}>`;
  }
  const pos = positionXml(c);
  const name = c.name || c.type;
  const mountXml = () => {
    const isPrimary = c === primaryComp;
    const motor = isPrimary && cfg.propulsionMode === 'solid' ? cfg.motor : c.motor;
    if (!c.motorMount && !isPrimary && !c.ork?.motormount) return '';
    if (!motor && !c.ork?.motormount && !c.motorMount) return '';
    return motorMountXml(c, motor, cfg);
  };
  switch (c.type) {
    case 'nosecone':
      return `<nosecone>${commonXml(c, name)}${finishXml(c, cfg)}${materialXml(c)}<length>${mStr(c.length)}</length><thickness>${thick(c)}</thickness><shape>${esc(c.profile === 'vonkarman' ? 'haack' : c.profile)}</shape>${c.profile === 'vonkarman' ? '<shapeparameter>0.0</shapeparameter>' : c.shapeParameter != null ? `<shapeparameter>${n(c.shapeParameter)}</shapeparameter>` : ''}<aftradius>${radiusOrAuto(c.autoDiameter, c.diameter)}</aftradius><aftshoulderradius>${mStr((c.shoulderDiameter || 0) / 2)}</aftshoulderradius><aftshoulderlength>${mStr(c.shoulderLength || 0)}</aftshoulderlength><aftshoulderthickness>${n((c.shoulderThickness || 0) / 1000)}</aftshoulderthickness><aftshouldercapped>${!!c.shoulderCapped}</aftshouldercapped><isflipped>${!!c.flipped}</isflipped>${extra}${sub}</nosecone>`;
    case 'transition':
      return `<transition>${commonXml(c, name)}${finishXml(c, cfg)}${materialXml(c)}<length>${mStr(c.length)}</length><thickness>${thick(c)}</thickness><shape>${esc(c.shape || 'conical')}</shape>${c.shapeParameter != null ? `<shapeparameter>${n(c.shapeParameter)}</shapeparameter>` : ''}<foreradius>${radiusOrAuto(c.autoForeDiameter, c.foreDiameter)}</foreradius><aftradius>${radiusOrAuto(c.autoAftDiameter, c.aftDiameter)}</aftradius><foreshoulderradius>${mStr((c.foreShoulderDiameter || 0) / 2)}</foreshoulderradius><foreshoulderlength>${mStr(c.foreShoulderLength || 0)}</foreshoulderlength><foreshoulderthickness>${n((c.foreShoulderThickness || 0) / 1000)}</foreshoulderthickness><foreshouldercapped>${!!c.foreShoulderCapped}</foreshouldercapped><aftshoulderradius>${mStr((c.aftShoulderDiameter || 0) / 2)}</aftshoulderradius><aftshoulderlength>${mStr(c.aftShoulderLength || 0)}</aftshoulderlength><aftshoulderthickness>${n((c.aftShoulderThickness || 0) / 1000)}</aftshoulderthickness><aftshouldercapped>${!!c.aftShoulderCapped}</aftshouldercapped>${extra}${sub}</transition>`;
    case 'bodytube':
      return `<bodytube>${commonXml(c, name)}${finishXml(c, cfg)}${materialXml(c)}<length>${mStr(c.length)}</length><thickness>${thick(c)}</thickness><radius>${radiusOrAuto(c.autoDiameter, c.diameter)}</radius>${mountXml()}${extra}${sub}</bodytube>`;
    case 'finset': {
      const tag = c.mode === 'freeform' ? 'freeformfinset' : c.mode === 'elliptical' ? 'ellipticalfinset' : 'trapezoidfinset';
      let x = `<${tag}>${commonXml(c, name)}<instancecount>${c.count}</instancecount><fincount>${c.count}</fincount><radiusoffset method="surface">0.0</radiusoffset><angleoffset method="relative">${n(c.angleDeg || 0)}</angleoffset><rotation>${n(c.rotationDeg || 0)}</rotation>${pos}${finishXml(c, cfg)}${materialXml(c, 'material', 'bulk', null)}<thickness>${n((c.thickness ?? 3) / 1000)}</thickness><crosssection>${esc(c.crossSection || 'square')}</crosssection><cant>${n(c.cant || 0)}</cant>`;
      if (c.tabHeight > 0) x += `<tabheight>${mStr(c.tabHeight)}</tabheight><tablength>${mStr(c.tabLength || 0)}</tablength><tabposition relativeto="front">${mStr(c.tabOffset || 0)}</tabposition>`;
      x += `<filletradius>${mStr(c.filletRadius || 0)}</filletradius>${c.filletMaterial ? materialXml(c.filletMaterial, 'filletmaterial') : materialXml(c, 'filletmaterial')}`;
      // OpenRocket follows the body between the ends of the root, so a molded fin only adds the end that sits on it.
      const back = rootLineOf(c)?.at(-1);
      if (c.mode === 'freeform') x += `<finpoints>${(back?.[1] < 0 ? [...c.points, back] : c.points).map(p => `<point x="${mStr(p[0])}" y="${mStr(p[1])}"/>`).join('')}</finpoints>`;
      else if (c.mode === 'elliptical') x += `<rootchord>${mStr(c.rootChord)}</rootchord><height>${mStr(c.span)}</height>`;
      else x += `<rootchord>${mStr(c.rootChord)}</rootchord><tipchord>${mStr(c.tipChord)}</tipchord><sweeplength>${mStr(c.sweep)}</sweeplength><height>${mStr(c.span)}</height>`;
      return `${x}${extra}${sub}</${tag}>`;
    }
    case 'tubefinset':
      return `<tubefinset>${commonXml(c, name)}<instancecount>${c.count}</instancecount><fincount>${c.count}</fincount><angleoffset method="relative">${n(c.angleDeg || 0)}</angleoffset><rotation>${n(c.rotationDeg || 0)}</rotation>${pos}${finishXml(c, cfg)}${materialXml(c)}<length>${mStr(c.length)}</length><radius>${radiusOrAuto(c.autoDiameter, c.outerDiameter)}</radius><thickness>${n((c.thickness ?? 0) / 1000)}</thickness>${extra}${sub}</tubefinset>`;
    case 'launchlug':
      return `<launchlug>${commonXml(c, name)}<instancecount>${c.count || 1}</instancecount><instanceseparation>${mStr(c.separation || 0)}</instanceseparation><angleoffset method="relative">${n(c.angleDeg || 0)}</angleoffset><radialdirection>${n(c.angleDeg || 0)}</radialdirection>${pos}${finishXml(c, cfg)}${materialXml(c)}<radius>${mStr(c.diameter / 2)}</radius><length>${mStr(c.length)}</length><thickness>${n((c.wallThickness ?? 0.5) / 1000)}</thickness>${extra}${sub}</launchlug>`;
    case 'railbutton':
      return `<railbutton>${commonXml(c, name)}<instancecount>${c.count || 1}</instancecount><instanceseparation>${mStr(c.separation || 0)}</instanceseparation><angleoffset method="relative">${n(c.angleDeg || 0)}</angleoffset>${pos}${finishXml(c, cfg)}${materialXml(c)}<outerdiameter>${mStr(c.outerDiameter)}</outerdiameter><innerdiameter>${mStr(c.innerDiameter)}</innerdiameter><height>${mStr(c.height)}</height><baseheight>${mStr(c.baseHeight || 0)}</baseheight><flangeheight>${mStr(c.flangeHeight || 0)}</flangeheight><screwheight>${mStr(c.screwHeight || 0)}</screwheight>${extra}${sub}</railbutton>`;
    case 'innertube':
      return `<innertube>${commonXml(c, name)}${pos}${materialXml(c)}<length>${mStr(c.length)}</length><outerradius>${mStr(c.diameter / 2)}</outerradius><thickness>${n((c.wallThickness ?? 0.5) / 1000)}</thickness><clusterconfiguration>${esc(c.cluster || 'single')}</clusterconfiguration><clusterscale>${n(c.clusterScale ?? 1)}</clusterscale><clusterrotation>${n(c.clusterRotation || 0)}</clusterrotation>${mountXml()}${extra}${sub}</innertube>`;
    case 'tubecoupler':
      return `<tubecoupler>${commonXml(c, name)}${instXml(c)}${pos}${materialXml(c)}<length>${mStr(c.length)}</length><outerradius>${radiusOrAuto(c.autoDiameter !== false, c.diameter)}</outerradius><thickness>${n((c.wallThickness ?? 1) / 1000)}</thickness>${extra}${sub}</tubecoupler>`;
    case 'centeringring':
      return `<centeringring>${commonXml(c, name)}${instXml(c)}${pos}${materialXml(c)}<length>${mStr(c.length)}</length><outerradius>${radiusOrAuto(c.autoDiameter !== false, c.diameter)}</outerradius><innerradius>${radiusOrAuto(c.autoInnerDiameter !== false, c.innerDiameter || 0)}</innerradius>${extra}${sub}</centeringring>`;
    case 'bulkhead':
      return `<bulkhead>${commonXml(c, name)}${instXml(c)}${pos}${materialXml(c)}<length>${mStr(c.length)}</length><outerradius>${radiusOrAuto(c.autoDiameter !== false, c.diameter)}</outerradius>${extra}${sub}</bulkhead>`;
    case 'engineblock':
      return `<engineblock>${commonXml(c, name)}${instXml(c)}${pos}${materialXml(c)}<length>${mStr(c.length)}</length><outerradius>${radiusOrAuto(c.autoDiameter !== false, c.diameter)}</outerradius><thickness>${n((c.wallThickness ?? 2) / 1000)}</thickness>${extra}${sub}</engineblock>`;
    case 'mass':
    case 'custom':
      // OpenRocket has no free-form 3D parts: an imported part is written as a mass component.
      return `<masscomponent>${commonXml(c, name)}${c.type === 'mass' ? instXml(c) : ''}${pos}<packedlength>${mStr(c.type === 'custom' ? 2 : c.length || 0)}</packedlength><packedradius>${mStr((c.packedDiameter || 1) / 2)}</packedradius><mass>${n((c.mass || 0) / 1000)}</mass><masscomponenttype>${esc(c.orkMassType || MASS_KIND_TO_ORK[c.kind] || 'masscomponent')}</masscomponenttype>${extra}${sub}</masscomponent>`;
    case 'shockcord':
      return `<shockcord>${commonXml(c, name)}${pos}<packedlength>${mStr(c.packedLength || 0)}</packedlength><packedradius>${mStr((c.packedDiameter || 0) / 2)}</packedradius><cordlength>${mStr(c.cordLength || 0)}</cordlength>${materialXml(c, 'material', 'line', 'Elastic cord (round 2mm, 1/16 in)', 0.0018)}${extra}${sub}</shockcord>`;
    case 'parachute':
    case 'streamer': {
      const ev = c.enabled === false ? 'never' : (DEPLOY_TO_ORK[c.deployMode] || c.orkDeployEvent || 'apogee');
      const deploy = `<deployevent>${ev}</deployevent><deployaltitude>${n(c.deployAltitude ?? 200)}</deployaltitude><deploydelay>${n(c.deployDelay || 0)}</deploydelay>`;
      const configs = (c.ork?.deployConfigs || []).filter(x => !(cfg.ork?.defaultConfig && x.includes(`configid="${cfg.ork.defaultConfig}"`))).join('')
        + (c.ork?.deployConfigs?.length && cfg.ork?.defaultConfig ? `<deploymentconfiguration configid="${esc(cfg.ork.defaultConfig)}">${deploy}</deploymentconfiguration>` : '');
      const cd = c.autoCd ? 'auto' : n(c.cd ?? 0.8);
      const packed = `<packedlength>${mStr(c.packedLength || 0)}</packedlength><packedradius>${mStr((c.packedDiameter || 0) / 2)}</packedradius>`;
      if (c.type === 'parachute') {
        const lines = `<linecount>${c.lineCount ?? 6}</linecount><linelength>${mStr(c.lineLength ?? 30)}</linelength><linematerial type="line" density="${n(c.lineDensity ?? 0.0018)}"${c.lineMaterialGroup ? ` group="${esc(c.lineMaterialGroup)}"` : ''}>${esc(c.lineMaterialName || 'Elastic cord (round 2mm, 1/16 in)')}</linematerial>`;
        return `<parachute>${commonXml(c, name)}${pos}${packed}<cd>${cd}</cd>${materialXml(c, 'material', 'surface', 'Ripstop nylon', 0.067)}${deploy}${configs}<diameter>${mStr(c.diameter)}</diameter>${lines}${extra}${sub}</parachute>`;
      }
      return `<streamer>${commonXml(c, name)}${pos}${packed}<cd>${cd}</cd>${materialXml(c, 'material', 'surface', 'Polyethylene (LDPE)', 0.0217)}${deploy}${configs}<striplength>${mStr(c.stripLength)}</striplength><stripwidth>${mStr(c.stripWidth)}</stripwidth>${extra}${sub}</streamer>`;
    }
    case 'podset': {
      const tag = c.booster ? 'parallelstage' : 'podset';
      const method = c.radialMethod || (c.autoRadial === false ? 'free' : 'relative');
      const radial = mStr(c.radialMethod ? (c.radialValue || 0) : (c.autoRadial === false ? c.radialDistance || 0 : 0));
      let sep = '';
      if (c.booster) {
        sep = `<separationevent>${esc(c.separationEvent || 'burnout')}</separationevent><separationdelay>${n(c.separationDelay || 0)}</separationdelay>`;
        sep += (c.ork?.separationConfigs || []).filter(x => !(cfg.ork?.defaultConfig && x.includes(`configid="${cfg.ork.defaultConfig}"`))).join('');
        if (cfg.ork?.defaultConfig && c.ork?.separationConfigs?.length) sep += `<separationconfiguration configid="${esc(cfg.ork.defaultConfig)}"><separationevent>${esc(c.separationEvent || 'burnout')}</separationevent><separationdelay>${n(c.separationDelay || 0)}</separationdelay></separationconfiguration>`;
      }
      return `<${tag}>${commonXml(c, name)}<instancecount>${c.count || 2}</instancecount><radiusoffset method="${method}">${radial}</radiusoffset><angleoffset method="relative">${n(c.angleDeg || 0)}</angleoffset>${pos}${sep}${extra}${sub}</${tag}>`;
    }
    default:
      return '';
  }
}

function stageXml(cfg, i, comps, primaryComp) {
  const s = cfg.stages?.[i] || {};
  if (s.ork?.raw && s.ork.sig && s.ork.sig === stageSig(s)) {
    return `<stage>${s.ork.raw.join('')}<subcomponents>${comps.map(c => componentXml(c, cfg, primaryComp)).join('')}</subcomponents></stage>`;
  }
  let sep = '';
  if (i > 0) {
    sep = `<separationevent>${esc(s.separationEvent || 'ejection')}</separationevent><separationdelay>${n(s.separationDelay || 0)}</separationdelay>`;
    sep += (s.ork?.separationConfigs || []).filter(x => !(cfg.ork?.defaultConfig && x.includes(`configid="${cfg.ork.defaultConfig}"`))).join('');
    if (cfg.ork?.defaultConfig && s.ork?.separationConfigs?.length) sep += `<separationconfiguration configid="${esc(cfg.ork.defaultConfig)}"><separationevent>${esc(s.separationEvent || 'ejection')}</separationevent><separationdelay>${n(s.separationDelay || 0)}</separationdelay></separationconfiguration>`;
  }
  const name = s.name || (i === 0 ? 'Sustainer' : `Booster ${i}`);
  const head = commonXml({ ...s, name, ork: { id: s.id } }, name);
  return `<stage>${head}${(s.ork?.extra || []).join('')}${sep}<subcomponents>${comps.map(c => componentXml(c, cfg, primaryComp)).join('')}</subcomponents></stage>`;
}

/** Launch conditions written for a design that did not come from OpenRocket. */
function simulationXml(cfg, configId) {
  const e = cfg.env || {};
  return `<simulations><simulation status="outdated"><name>RocketForge 3D</name><simulator>RK4Simulator</simulator><calculator>BarrowmanCalculator</calculator><conditions><configid>${esc(configId)}</configid><launchrodlength>${n(e.rodLength ?? 1)}</launchrodlength><launchintowind>true</launchintowind><launchrodangle>${n(90 - (e.elevationAngle ?? 90))}</launchrodangle><launchroddirection>90.0</launchroddirection><windaverage>${n(e.windSpeed || 0)}</windaverage><windturbulence>0.1</windturbulence><launchaltitude>${n(e.launchAltitude || 0)}</launchaltitude><launchlatitude>28.61</launchlatitude><launchlongitude>-80.6</launchlongitude><geodeticmethod>flat</geodeticmethod><atmosphere model="isa"/><timestep>0.05</timestep></conditions></simulation></simulations>`;
}

/** Converts a RocketForge design to rocket.ork XML. Returns { xml, files }. */
/** OpenRocket has no weighed parts: a workbench part goes out with its mass and CG as overrides. */
function withBenchMasses(cfg) {
  let bench = false;
  walkComponents(cfg, (c) => { if (c.kit?.mass != null) bench = true; });
  if (!bench) return cfg;
  const layout = layoutRocket(cfg);
  const { parts } = analyzeStack(cfg, layout, { isVessel: cfg.propulsionMode === 'solid' ? null : findPressureVessel(layout) });
  const byId = new Map(parts.filter(p => p.kind == null).map(p => [p.id, p]));
  const starts = new Map();
  const place = (items) => items.forEach(it => {
    starts.set(it.comp.id, it.x0);
    const kids = (list) => list.forEach(e => { if (e.pods) place(e.pods.items); kids(e.children || []); });
    kids(it.children);
  });
  place(layout.items);
  // Parts repeated in pods are listed with the mass of all of them.
  const copy = (c, times = 1) => {
    const o = { ...c };
    if (c.children) o.children = c.children.map(k => copy(k, times));
    if (c.components) o.components = c.components.map(k => copy(k, times * (c.count || 1)));
    const p = c.kit?.mass != null ? byId.get(c.id) : null;
    if (c.kit?.mass != null) {
      o.overrideMass = c.overrideMass ?? (p ? p.mass / times : 0);
      o.overrideCG = c.overrideCG ?? (p ? p.cg - starts.get(c.id) : c.length / 2);
    }
    return o;
  };
  return { ...cfg, components: cfg.components.map(c => copy(c)) };
}

export function buildOrk(design) {
  const cfg = withBenchMasses(design);
  const layout = layoutRocket(cfg);
  const primaryComp = findMotorMount(layout).comp;
  const nStages = Math.max(1, ...cfg.components.map(c => (c.stage || 0) + 1));
  const stagesXml = [];
  for (let i = 0; i < nStages; i++) stagesXml.push(stageXml(cfg, i, cfg.components.filter(c => (c.stage || 0) === i), primaryComp));

  const configId = cfg.ork?.defaultConfig || 'rocketforge-default';
  const rocketExtra = cfg.ork?.rocketExtra?.length
    ? cfg.ork.rocketExtra.join('')
    : `<motorconfiguration configid="${configId}" default="true">${Array.from({ length: nStages }, (_, i) => `<stage number="${i}" active="true"/>`).join('')}</motorconfiguration><referencetype>maximum</referencetype>`;
  let sims = cfg.ork?.simulationsRaw || simulationXml(cfg, configId);
  sims = sims.replace(/status="uptodate"/g, 'status="outdated"');
  const version = cfg.ork?.version || '1.9';
  const creator = cfg.ork?.creator ? `${cfg.ork.creator} / RocketForge 3D` : 'RocketForge 3D';
  const xml = `<?xml version='1.0' encoding='utf-8'?>\n<openrocket version="${esc(version)}" creator="${esc(creator)}"><rocket><name>${esc(cfg.name || 'RocketForge rocket')}</name>${rocketExtra}<subcomponents>${stagesXml.join('')}</subcomponents></rocket>${sims}${(cfg.ork?.docExtra || []).join('')}</openrocket>\n`;
  return { xml, files: cfg.ork?.files || {} };
}

export { CLUSTER_COUNTS };
