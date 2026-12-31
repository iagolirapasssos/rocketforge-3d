/**
 * Rocket component model, compatible with OpenRocket.
 *
 * A rocket is an ordered list of *axial* components from tip to tail (nose cone, body tubes,
 * transitions). Each axial component belongs to a stage (`stage`: 0 = sustainer at the top,
 * 1 = the booster below it, ...). Components can hold *child* components, nested like in
 * OpenRocket: fin sets, tube fins, launch lugs, rail buttons and pods on the outside; inner
 * tubes, couplers, centering rings, bulkheads, engine blocks, masses, shock cords, parachutes
 * and streamers inside. A pod set holds its own list of axial components (`components`).
 *
 * Units: lengths and diameters in cm, wall/fin thickness in mm, masses in g, angles in degrees.
 * Child positions follow OpenRocket: `positionRef` is 'top' | 'middle' | 'bottom' | 'absolute'
 * and a positive `offset` always moves the part toward the tail.
 */
import { isAsBuilt, upgradeBenchPart } from './bench-parts.js';
import { freeOutline, noseRadiusAt, setRootLine, transitionRadiusAt } from './shapes.js';

export const FORMAT_VERSION = 3;

export const AXIAL_TYPES = ['nosecone', 'bodytube', 'transition'];
/** Parts attached to the outside of a body. */
export const EXTERNAL_TYPES = ['finset', 'tubefinset', 'launchlug', 'railbutton', 'podset'];
/** Parts inside a body. */
export const INTERNAL_TYPES = ['innertube', 'tubecoupler', 'centeringring', 'bulkhead', 'engineblock', 'mass', 'shockcord', 'parachute', 'streamer'];
export const CHILD_TYPES = [...EXTERNAL_TYPES, ...INTERNAL_TYPES, 'custom'];
/** Components that can hold children. */
export const CONTAINER_TYPES = ['nosecone', 'bodytube', 'transition', 'innertube', 'tubecoupler'];
/** Components that can hold a motor. */
export const MOUNT_TYPES = ['bodytube', 'innertube'];
/** Ring-shaped internal parts whose diameters can follow the parent (OpenRocket "auto"). */
export const RING_TYPES = ['centeringring', 'bulkhead', 'engineblock'];

/** Icon (Material Symbols) and accent color for each component type. */
export const COMPONENT_META = {
  nosecone:      { icon: 'change_history',       color: 'text-sky-400' },
  bodytube:      { icon: 'view_column',          color: 'text-emerald-400' },
  transition:    { icon: 'filter_alt',           color: 'text-cyan-400' },
  finset:        { icon: 'polyline',             color: 'text-amber-400' },
  tubefinset:    { icon: 'blur_circular',        color: 'text-amber-300' },
  launchlug:     { icon: 'more_vert',            color: 'text-slate-300' },
  railbutton:    { icon: 'radio_button_unchecked', color: 'text-slate-300' },
  podset:        { icon: 'view_week',            color: 'text-indigo-300' },
  innertube:     { icon: 'radio_button_checked', color: 'text-lime-400' },
  tubecoupler:   { icon: 'join_inner',           color: 'text-lime-300' },
  centeringring: { icon: 'donut_large',          color: 'text-orange-300' },
  bulkhead:      { icon: 'circle',               color: 'text-orange-300' },
  engineblock:   { icon: 'block',                color: 'text-orange-400' },
  mass:          { icon: 'scale',                color: 'text-teal-400' },
  shockcord:     { icon: 'gesture',              color: 'text-yellow-300' },
  parachute:     { icon: 'paragliding',          color: 'text-pink-400' },
  streamer:      { icon: 'flag',                 color: 'text-pink-300' },
  custom:        { icon: 'deployed_code',        color: 'text-fuchsia-400' },
};

let idCounter = 0;
/** Returns a short unique id for a new component. */
export function newId(type) {
  idCounter += 1;
  return `${type}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

const DEFAULTS = {
  nosecone: { profile: 'ogive', shapeParameter: 1, length: 12, diameter: 4.1, autoDiameter: true, wallThickness: 1.5, filled: false, shoulderLength: 0, shoulderDiameter: 0, shoulderThickness: 1, shoulderCapped: false, material: 'glossy', color: '#dc2626', texture: 'auto', ballast: 0, children: [] },
  bodytube: { length: 30, diameter: 4.1, autoDiameter: false, wallThickness: 1.0, material: 'kraft', color: '#e2e8f0', texture: 'auto', style: 'tube', motorMount: false, children: [] },
  transition: { shape: 'conical', shapeParameter: 0, length: 4, foreDiameter: 4.1, autoForeDiameter: true, aftDiameter: 2.5, autoAftDiameter: false, wallThickness: 1.0, filled: false, foreShoulderLength: 0, foreShoulderDiameter: 0, aftShoulderLength: 0, aftShoulderDiameter: 0, material: 'glossy', color: '#94a3b8', texture: 'auto', children: [] },
  finset: { mode: 'trapezoidal', count: 3, rootChord: 8, tipChord: 4, span: 6, sweep: 4, thickness: 3, crossSection: 'square', cant: 0, positionRef: 'bottom', offset: 0, rotationDeg: 0, filletRadius: 0, tabHeight: 0, tabLength: 0, tabOffset: 0, material: 'balsa', color: '#0f172a', texture: 'auto', points: [[0, 0], [4, 6], [8, 6], [8, 0]] },
  tubefinset: { count: 6, length: 8, outerDiameter: 2.5, autoDiameter: true, thickness: 0.8, angleDeg: 0, positionRef: 'bottom', offset: 0, material: 'kraft', color: '#cbd5e1' },
  launchlug: { length: 5, diameter: 0.6, wallThickness: 0.5, count: 1, separation: 0, positionRef: 'middle', offset: 0, angleDeg: 0, material: 'kraft', color: '#94a3b8' },
  railbutton: { outerDiameter: 0.97, innerDiameter: 0.8, height: 0.97, baseHeight: 0.2, flangeHeight: 0.2, screwHeight: 0, count: 2, separation: 30, positionRef: 'bottom', offset: -5, angleDeg: 0, material: 'pla', color: '#1e293b' },
  podset: { count: 2, radialMethod: 'surface', radialValue: 0, angleDeg: 0, positionRef: 'bottom', offset: 0, booster: false, separationEvent: 'burnout', separationDelay: 0, components: [] },
  innertube: { length: 7, diameter: 1.9, positionRef: 'bottom', offset: 0, wallThickness: 0.5, material: 'kraft', color: '#d6b98c', motorMount: true, cluster: 'single', clusterScale: 1, clusterRotation: 0, children: [] },
  tubecoupler: { length: 6, diameter: 4, autoDiameter: true, wallThickness: 1, positionRef: 'top', offset: -3, material: 'kraft', color: '#c8a978', children: [] },
  centeringring: { length: 0.3, diameter: 4, autoDiameter: true, innerDiameter: 1.9, autoInnerDiameter: true, positionRef: 'bottom', offset: -1, material: 'plywood', color: '#c08b5c' },
  bulkhead: { length: 0.3, diameter: 4, autoDiameter: true, positionRef: 'top', offset: 0, material: 'plywood', color: '#c08b5c' },
  engineblock: { length: 0.5, diameter: 1.8, autoDiameter: true, wallThickness: 2, positionRef: 'top', offset: 0, material: 'kraft', color: '#c8a978' },
  mass: { kind: 'payload', mass: 20, length: 3, packedDiameter: 0, positionRef: 'top', offset: 2, color: '#14b8a6' },
  shockcord: { cordLength: 50, packedLength: 4, packedDiameter: 1.5, positionRef: 'top', offset: 2, material: 'elastic', color: '#facc15' },
  parachute: { enabled: true, diameter: 45, cd: 0.8, autoCd: false, deployMode: 'apogee', deployDelay: 0, deployAltitude: 200, packedLength: 4, packedDiameter: 2, lineCount: 6, lineLength: 30, positionRef: 'top', offset: 2, color: '#f43f5e' },
  streamer: { enabled: true, stripLength: 100, stripWidth: 5, cd: 0.6, autoCd: true, deployMode: 'apogee', deployDelay: 0, deployAltitude: 200, packedLength: 3, packedDiameter: 1.5, positionRef: 'top', offset: 2, color: '#f97316' },
  custom: { assetId: null, units: 'mm', positionRef: 'top', offset: 5, radial: 'surface', radialOffset: 0, angleDeg: 0, rotX: 0, rotY: 0, rotZ: 0, scale: 1, mass: 10, fillPct: 100, cdAdd: 0, material: 'pla', color: '#a855f7' },
};

/** Default values for a new component of the given type. */
export function createComponent(type, overrides = {}) {
  const defaults = DEFAULTS[type];
  if (!defaults) throw new Error(`Unknown component type: ${type}`);
  return deepClone({ id: newId(type), type, name: '', ...defaults, ...overrides });
}

export function deepClone(o) {
  return JSON.parse(JSON.stringify(o));
}

/** Gives every component (and its children) a fresh unique id. Used after duplicating. */
export function reassignIds(comp) {
  comp.id = newId(comp.type);
  delete comp.ork;
  (comp.children || []).forEach(reassignIds);
  (comp.components || []).forEach(reassignIds);
  return comp;
}

/* ------------------------------------------------------------------ */
/* Tree helpers                                                        */
/* ------------------------------------------------------------------ */

/** The lists of components that sit under a component (children, and the pods' own stack). */
export function subLists(comp) {
  const out = [];
  if (comp.children) out.push(comp.children);
  if (comp.components) out.push(comp.components);
  return out;
}

/**
 * Calls fn(component, parent, index, list, depth) for every component in the rocket,
 * parents before their children, in tree order.
 */
export function walkComponents(config, fn) {
  const visit = (list, parent, depth) => list.forEach((c, i) => {
    fn(c, parent, i, list, depth);
    for (const sub of subLists(c)) visit(sub, c, depth + 1);
  });
  visit(config.components, null, 0);
}

/** Finds a component by id. Returns { comp, parent, index, list, depth } or null. */
export function findComponent(config, id) {
  let found = null;
  walkComponents(config, (comp, parent, index, list, depth) => {
    if (!found && comp.id === id) found = { comp, parent, index, list, depth };
  });
  return found;
}

/** All components of a type (in tree order). */
export function componentsOfType(config, type) {
  const out = [];
  walkComponents(config, c => { if (c.type === type) out.push(c); });
  return out;
}

export function isAxial(type) { return AXIAL_TYPES.includes(type); }
export function canHoldChildren(type) { return CONTAINER_TYPES.includes(type); }

/** Number of stages in the design (at least 1). */
export function stageCount(config) {
  return Math.max(1, ...config.components.map(c => (c.stage || 0) + 1), config.stages?.length || 0);
}

/** Settings of a stage, creating defaults when missing. */
export function stageSettings(config, i) {
  config.stages = config.stages || [];
  while (config.stages.length <= i) {
    config.stages.push({ name: '', separationEvent: 'ejection', separationDelay: 0 });
  }
  return config.stages[i];
}

/**
 * Inserts a new component.
 * - Axial components go after `afterId` (or at the end of their stage).
 * - Child components go into `parentId` (a nose cone, tube, transition, inner tube or coupler).
 *   Without a parent they go into the selected tube or the last body tube.
 * Returns the new component, or null if there is nowhere to put it.
 */
export function addComponent(config, type, { afterId = null, parentId = null, overrides = {} } = {}) {
  const comp = createComponent(type, overrides);
  if (isAxial(type)) {
    const after = afterId ? findComponent(config, afterId) : null;
    // Inside a pod the new part goes into the pod's stack.
    const list = after && after.comp.type === 'podset' ? (after.comp.components = after.comp.components || [])
      : after && after.parent?.type === 'podset' ? after.list : config.components;
    if (type === 'nosecone' && list.some(c => c.type === 'nosecone')) return null;
    let idx = list.length;
    if (after && list === after.list) idx = after.index + 1;
    else if (after && after.comp.type === 'podset') idx = list.length;
    if (type === 'nosecone') idx = 0;
    const prev = list[idx - 1];
    if (prev) comp.stage = prev.stage || 0;
    const d = prev ? (prev.type === 'transition' ? prev.aftDiameter : prev.diameter) : 4.1;
    if (type === 'bodytube') comp.diameter = d;
    if (type === 'transition') { comp.foreDiameter = d; comp.aftDiameter = +(d * 0.7).toFixed(1); }
    list.splice(idx, 0, comp);
    return comp;
  }
  let parent = parentId ? findComponent(config, parentId)?.comp : null;
  if (parent && !canHoldChildren(parent.type)) parent = findComponent(config, parentId) ? findParentContainer(config, parentId) : null;
  if (!parent) {
    const tubes = componentsOfType(config, 'bodytube');
    parent = tubes[tubes.length - 1];
  }
  if (!parent) return null;
  parent.children = parent.children || [];
  if (type === 'innertube') comp.diameter = Math.min(comp.diameter, +((parent.diameter || 4) * 0.8).toFixed(1));
  parent.children.push(comp);
  return comp;
}

/** The closest component above `id` that can hold children. */
export function findParentContainer(config, id) {
  let f = findComponent(config, id);
  while (f) {
    if (canHoldChildren(f.comp.type)) return f.comp;
    f = f.parent ? findComponent(config, f.parent.id) : null;
  }
  return null;
}

/** Adds a new booster stage (with a body tube) below the current rocket. */
export function addStage(config) {
  const n = stageCount(config);
  stageSettings(config, n);
  const last = config.components[config.components.length - 1];
  const d = last ? (last.type === 'transition' ? last.aftDiameter : last.diameter) : 4.1;
  const tube = createComponent('bodytube', { length: 20, diameter: d, stage: n, motorMount: true });
  config.components.push(tube);
  return tube;
}

/** Removes a component. The nose cone and the last body tube cannot be removed. */
export function removeComponent(config, id) {
  const f = findComponent(config, id);
  if (!f) return false;
  if (!f.parent) {
    if (f.comp.type === 'nosecone') return false;
    if (f.comp.type === 'bodytube' && config.components.filter(c => c.type === 'bodytube').length <= 1) return false;
  }
  f.list.splice(f.index, 1);
  return true;
}

/** Moves a component up (-1) or down (+1) inside its list. The nose cone stays first. */
export function moveComponent(config, id, dir) {
  const f = findComponent(config, id);
  if (!f) return false;
  const j = f.index + dir;
  if (j < 0 || j >= f.list.length) return false;
  if (!f.parent && (f.comp.type === 'nosecone' || f.list[j].type === 'nosecone')) return false;
  [f.list[f.index], f.list[j]] = [f.list[j], f.list[f.index]];
  return true;
}

/** Duplicates a component right after itself. */
export function duplicateComponent(config, id) {
  const f = findComponent(config, id);
  if (!f || f.comp.type === 'nosecone') return null;
  const copy = reassignIds(deepClone(f.comp));
  f.list.splice(f.index + 1, 0, copy);
  return copy;
}

/* ------------------------------------------------------------------ */
/* Imported 3D parts                                                   */
/* ------------------------------------------------------------------ */

/** Centimeters per file unit. */
export const UNIT_TO_CM = { mm: 0.1, cm: 1, m: 100, in: 2.54 };

/** Centimeters per unit of the asset geometry for a custom part (file units x scale). */
export function customScaleCm(ch, asset) {
  return (UNIT_TO_CM[ch.units || asset?.defaultUnits || 'mm'] || 0.1) * (ch.scale || 1);
}

/**
 * Size [x, y, z] in cm of an imported part after scaling and rotation (Euler XYZ, like three.js).
 * y is along the rocket axis.
 */
export function customExtent(ch, asset) {
  const s = customScaleCm(ch, asset);
  const h = asset.size.map(v => (v * s) / 2);
  const d = Math.PI / 180;
  const [ax, ay, az] = [(ch.rotX || 0) * d, (ch.rotY || 0) * d, (ch.rotZ || 0) * d];
  const rot = (v) => {
    let [x, y, z] = v;
    [x, y] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)];
    [x, z] = [x * Math.cos(ay) + z * Math.sin(ay), -x * Math.sin(ay) + z * Math.cos(ay)];
    [y, z] = [y * Math.cos(ax) - z * Math.sin(ax), y * Math.sin(ax) + z * Math.cos(ax)];
    return [x, y, z];
  };
  const max = [0, 0, 0];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const r = rot([sx * h[0], sy * h[1], sz * h[2]]);
    for (let i = 0; i < 3; i++) max[i] = Math.max(max[i], Math.abs(r[i]));
  }
  return max.map(v => v * 2);
}

/* ------------------------------------------------------------------ */
/* Layout: absolute positions and diameters                            */
/* ------------------------------------------------------------------ */

/** Axial length of a child component (cm). */
export function childLength(ch, assets = {}) {
  switch (ch.type) {
    case 'finset': return ch.mode === 'freeform' && ch.points?.length ? Math.max(...ch.points.map(p => p[0])) - Math.min(0, ...ch.points.map(p => p[0])) : ch.rootChord;
    case 'parachute': case 'streamer': case 'shockcord': return ch.packedLength || 4;
    case 'railbutton': return ch.outerDiameter || 1;
    case 'podset': return (ch.components || []).reduce((s, c) => s + (c.length || 0), 0);
    case 'custom': {
      const a = assets[ch.assetId];
      return a?.size ? customExtent(ch, a)[1] : 2;
    }
    default: return ch.length || 0;
  }
}

/** Start of a child along the rocket axis (cm from the nose tip), OpenRocket rules. */
export function childStart(ch, parentX0, parentLength, length) {
  const off = ch.offset || 0;
  switch (ch.positionRef) {
    case 'bottom': return parentX0 + parentLength - length + off;
    case 'middle': return parentX0 + (parentLength - length) / 2 + off;
    case 'absolute': return off;
    default: return parentX0 + off;
  }
}

/** Outer radius (cm) of a body at axial position x inside a laid-out item, for children. */
/** Inner radius (cm) of a container: where internal parts fit. */
function innerRadiusOf(comp, outerR) {
  const t = (comp.wallThickness ?? 0) / 10;
  return comp.filled ? 0 : Math.max(0, outerR - t);
}

function layoutChildren(parentComp, x0, length, outerR, innerR, assets, depth) {
  const out = [];
  for (const ch of parentComp.children || []) {
    const len = childLength(ch, assets);
    const cx0 = childStart(ch, x0, length, len);
    const entry = { comp: ch, x0: cx0, length: len, parentR: outerR, parentInnerR: innerR, depth, children: [] };
    if (RING_TYPES.includes(ch.type) || ch.type === 'tubecoupler') {
      entry.outerR = ch.autoDiameter !== false ? innerR : ch.diameter / 2;
      if (ch.type === 'centeringring') entry.innerR = ch.autoInnerDiameter !== false ? autoRingInner(parentComp, ch, cx0, len) : (ch.innerDiameter || 0) / 2;
      else if (ch.type === 'engineblock') entry.innerR = Math.max(0, entry.outerR - (ch.wallThickness ?? 2) / 10);
      else if (ch.type === 'tubecoupler') entry.innerR = Math.max(0, entry.outerR - (ch.wallThickness ?? 1) / 10);
      else entry.innerR = 0;
    } else if (ch.type === 'innertube') {
      entry.outerR = ch.diameter / 2;
      entry.innerR = Math.max(0, entry.outerR - (ch.wallThickness ?? 0.5) / 10);
    } else if (ch.type === 'tubefinset') {
      entry.outerR = ch.autoDiameter !== false ? outerR : ch.outerDiameter / 2;
    } else if (ch.type === 'podset') {
      entry.pods = layoutStack(ch.components || [], cx0, assets, depth + 1);
      const podR = entry.pods.maxDiameter / 2;
      entry.radial = podRadialDistance(ch, outerR, podR);
    }
    if (ch.children?.length) {
      entry.children = layoutChildren(ch, cx0, len, entry.outerR ?? outerR, entry.innerR ?? innerR, assets, depth + 1);
    }
    out.push(entry);
  }
  return out;
}

/**
 * Distance (cm) from the rocket axis to a pod's axis, by OpenRocket's radius methods:
 * surface (pods touch the tube), relative (touching + offset), free (offset from the axis), coaxial.
 */
export function podRadialDistance(pod, parentR, podR) {
  const method = pod.radialMethod || (pod.autoRadial === false ? 'free' : 'relative');
  const value = pod.radialMethod ? (pod.radialValue || 0) : (pod.autoRadial === false ? pod.radialDistance || 0 : 0);
  if (method === 'coaxial') return 0;
  if (method === 'free') return value;
  if (method === 'surface') return parentR + podR;
  return parentR + podR + value;
}

/** Centering ring "auto" inner diameter: the inner tube it surrounds, if any. */
function autoRingInner(parentComp, ring, x0, len) {
  const tube = (parentComp.children || []).find(k => k.type === 'innertube');
  return tube ? tube.diameter / 2 : 0;
}

/** Lays out an axial stack (main rocket or a pod) starting at x. */
function layoutStack(list, xStart, assets, depth) {
  const nextExplicit = (i) => {
    for (let k = i + 1; k < list.length; k++) {
      const c = list[k];
      if (c.type === 'bodytube' && !c.autoDiameter) return c.diameter;
      if (c.type === 'transition') return c.autoForeDiameter ? null : c.foreDiameter;
    }
    return null;
  };
  const items = [];
  let x = xStart, prevAft = null, maxD = 0;
  list.forEach((c, i) => {
    let foreD, aftD;
    if (c.type === 'nosecone' && c.flipped) {
      // A nose cone turned around (a tail cone): full diameter in front, point at the back.
      foreD = c.autoDiameter && prevAft ? prevAft : c.diameter;
      aftD = 0;
    } else if (c.type === 'nosecone') {
      foreD = 0;
      aftD = c.autoDiameter ? (nextExplicit(i) ?? c.diameter) : c.diameter;
    } else if (c.type === 'bodytube') {
      foreD = aftD = c.autoDiameter && prevAft ? prevAft : c.autoDiameter ? (nextExplicit(i) ?? c.diameter) : c.diameter;
    } else {
      foreD = c.autoForeDiameter && prevAft != null ? prevAft : c.foreDiameter;
      aftD = c.autoAftDiameter ? (nextExplicit(i) ?? c.aftDiameter) : c.aftDiameter;
    }
    const item = { comp: c, x0: x, length: c.length, foreD, aftD, stage: c.stage || 0, children: [] };
    const outerR = Math.max(foreD, aftD) / 2;
    item.children = layoutChildren(c, x, c.length, outerR, innerRadiusOf(c, Math.min(foreD || aftD, aftD || foreD) / 2), assets, depth + 1);
    items.push(item);
    maxD = Math.max(maxD, foreD, aftD);
    prevAft = aftD;
    x += c.length;
  });
  return { items, totalLength: x - xStart, maxDiameter: maxD || 1 };
}

/**
 * Computes absolute positions (cm from the nose tip) of every component.
 * Returns { items, totalLength, maxDiameter } where each item is
 * { comp, x0, length, foreD, aftD, stage, children } and each child entry is
 * { comp, x0, length, parentR, parentInnerR, outerR?, innerR?, depth, children, pods?, radial? }.
 */
export function layoutRocket(config, assets = {}) {
  const layout = layoutStack(config.components, 0, assets, 0);
  for (const it of layout.items) for (const e of it.children) if (e.comp.type === 'finset') setRootLine(e.comp, e.comp.molded ? bodyLine(layout, e) : null);
  return layout;
}

/** Radius (cm) of the outside of a laid-out body at x; parts still as they left the workbench use their real outline. */
function skinRadius(it, x) {
  const { comp: c, x0, length: L } = it, s = Math.max(0, Math.min(L, x - x0));
  if (c.type === 'bodytube') return it.aftD / 2;
  const o = c.kit?.outline;
  if (o && isAsBuilt(c)) { const k = s / L * (o.length - 1), i = Math.min(o.length - 2, Math.floor(k)); return o[i] + (o[i + 1] - o[i]) * (k - i); }
  if (c.type === 'nosecone') return noseRadiusAt(c.profile, c.flipped ? 1 - s / L : s / L, Math.max(it.foreD, it.aftD) / 2, L, c.shapeParameter);
  return transitionRadiusAt(c.shape || 'conical', L > 0 ? s / L : 0, it.foreD / 2, it.aftD / 2, c.shapeParameter);
}

/** The skin under the root of a fin set, as the root line of molded fins (see shapes.js). */
export function bodyLine(layout, entry) {
  const free = freeOutline(entry.comp), start = free[0][0], end = free[free.length - 1][0];
  // Workbench fins are placed by the front of their outline, the others by the front of the root.
  const front = entry.x0 - (entry.comp.kit?.sheet ? Math.min(0, ...free.map(p => p[0])) : 0);
  const n = Math.max(8, Math.round((end - start) * 3));
  const line = Array.from({ length: n + 1 }, (_, i) => {
    const s = start + (end - start) * i / n, x = front + s;
    const it = layout.items.find(k => x <= k.x0 + k.length + 1e-6) || layout.items[layout.items.length - 1];
    return [+s.toFixed(3), +Math.min(0, skinRadius(it, x) - entry.parentR).toFixed(3)];
  });
  return line.some(p => p[1] < -0.05) ? line : null;
}

/** True when the body gets narrower under these fins, so molding them makes a difference. */
export function canMoldFins(layout, id) {
  return !!layout?.items.some(it => it.children.some(e => e.comp.id === id && e.comp.type === 'finset' && bodyLine(layout, e)));
}

/** Calls fn(entry, parentEntry) for every child entry in a layout (recursively, pods included). */
export function walkLayoutChildren(layout, fn) {
  const visit = (entries, parent, pod) => entries.forEach(e => {
    fn(e, parent, pod);
    visit(e.children || [], e, pod);
    if (e.pods) for (const it of e.pods.items) { fn({ ...it, isPodItem: true, pod: e }, e, e); visit(it.children, it, e); }
  });
  for (const it of layout.items) visit(it.children, it, null);
}

/**
 * The tube that holds the main motor (the one in config.motor): a tube marked as motor mount in the
 * lowest stage (the first to fire), an inner tube before a body tube; otherwise that stage's last body tube.
 */
export function findMotorMount(layout) {
  const bottom = Math.max(0, ...layout.items.map(it => it.stage || 0));
  const inner = [];
  walkLayoutChildren(layout, (e, parent, pod) => {
    if (e.comp.type === 'innertube' && e.comp.motorMount && !pod) inner.push({ e, stage: layoutStageOf(layout, e) });
  });
  const tubes = layout.items.filter(it => it.comp.type === 'bodytube');
  const markedStages = [...inner.map(i => i.stage), ...tubes.filter(t => t.comp.motorMount).map(t => t.stage || 0)];
  const stage = markedStages.length ? Math.max(...markedStages) : bottom;
  const it = inner.find(i => i.stage === stage);
  if (it) return { comp: it.e.comp, x0: it.e.x0, length: it.e.length, diameter: it.e.comp.diameter, stage };
  const inStage = tubes.filter(t => (t.stage || 0) === stage);
  const last = inStage.find(t => t.comp.motorMount) || inStage[inStage.length - 1] || tubes[tubes.length - 1] || layout.items[layout.items.length - 1];
  return { comp: last.comp, x0: last.x0, length: last.length, diameter: last.aftD, stage: last.stage || 0 };
}

/** Stage of a laid-out child entry (the stage of the axial item it belongs to). */
function layoutStageOf(layout, entry) {
  for (const it of layout.items) {
    let hit = false;
    const visit = (list) => list.forEach(e => { if (e === entry) hit = true; visit(e.children || []); });
    visit(it.children);
    if (hit) return it.stage || 0;
  }
  return 0;
}

/**
 * Every motor mount with its motor settings: [{ comp, x0, length, diameter, stage, motor, count,
 * booster }]. The primary mount (stage 0) uses config.motor unless it has its own `motor`.
 */
export function motorMounts(config, layout) {
  const primary = findMotorMount(layout);
  const out = [];
  const clusterCount = (c) => CLUSTER_COUNTS[c.cluster || 'single'] || 1;
  const add = (comp, x0, length, diameter, stage, podEntry) => {
    const isPrimary = comp === primary.comp;
    const motor = comp.motor || (isPrimary ? config.motor : null);
    if (!motor?.id) return;
    const count = clusterCount(comp) * (podEntry ? podEntry.comp.count || 1 : 1);
    out.push({ comp, x0, length, diameter, stage, motor, count, booster: !!podEntry?.comp.booster, pod: podEntry?.comp || null, primary: isPrimary });
  };
  for (const it of layout.items) {
    if (MOUNT_TYPES.includes(it.comp.type) && (it.comp.motorMount || it.comp === primary.comp)) add(it.comp, it.x0, it.length, it.aftD, it.stage, null);
    const visit = (entries, stage, pod) => entries.forEach(e => {
      if (e.comp.type === 'innertube' && (e.comp.motorMount || e.comp === primary.comp)) add(e.comp, e.x0, e.length, e.comp.diameter, stage, pod);
      visit(e.children || [], stage, pod);
      if (e.pods) for (const pit of e.pods.items) {
        if (pit.comp.type === 'bodytube' && pit.comp.motorMount) add(pit.comp, pit.x0, pit.length, pit.aftD, stage, e);
        visit(pit.children, stage, e);
      }
    });
    visit(it.children, it.stage, null);
  }
  return out;
}

/**
 * OpenRocket's cluster patterns for inner tubes: tube centers in units of the tube spacing
 * (outer diameter x cluster scale), before the cluster rotation.
 */
const S2 = Math.SQRT2, S3 = Math.sqrt(3), R5 = 1 / (2 * Math.sin(2 * Math.PI / 10));
const ring = (n, r, start = 0) => Array.from({ length: n }, (_, i) => [r * Math.sin(start + 2 * Math.PI * i / n), r * Math.cos(start + 2 * Math.PI * i / n)]);
export const CLUSTER_POINTS = {
  single: [[0, 0]],
  double: [[-0.5, 0], [0.5, 0]],
  '3-row': [[-1, 0], [0, 0], [1, 0]],
  '4-row': [[-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0]],
  '3-ring': [[-0.5, -1 / (2 * S3)], [0.5, -1 / (2 * S3)], [0, 1 / S3]],
  '4-ring': [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]],
  '5-ring': ring(5, R5),
  '6-ring': ring(6, 1),
  '3-star': [[0, 0], [0, 1], [S3 / 2, -0.5], [-S3 / 2, -0.5]],
  '4-star': [[0, 0], [-1 / S2, 1 / S2], [1 / S2, 1 / S2], [1 / S2, -1 / S2], [-1 / S2, -1 / S2]],
  '5-star': [[0, 0], ...ring(5, 1)],
  '6-star': [[0, 0], ...ring(6, 1)],
  '9-grid': [[-1.4, 1.4], [0, 1.4], [1.4, 1.4], [-1.4, 0], [0, 0], [1.4, 0], [-1.4, -1.4], [0, -1.4], [1.4, -1.4]],
  '9-star': [[0, 0], [1.4, 0], [1.4 / S2, -1.4 / S2], [0, -1.4], [-1.4 / S2, -1.4 / S2], [-1.4, 0], [-1.4 / S2, 1.4 / S2], [0, 1.4], [1.4 / S2, 1.4 / S2]],
};

/** Number of tubes (motors) in each cluster pattern. */
export const CLUSTER_COUNTS = Object.fromEntries(Object.entries(CLUSTER_POINTS).map(([k, v]) => [k, v.length]));

/** Centers (cm, relative to the tube axis) of the tubes of a clustered inner tube. */
export function clusterOffsets(comp) {
  const pts = CLUSTER_POINTS[comp.cluster || 'single'] || CLUSTER_POINTS.single;
  const sep = (comp.diameter || 1) * (comp.clusterScale ?? 1);
  const rot = (comp.clusterRotation || 0) * Math.PI / 180;
  return pts.map(([y, z]) => [sep * (y * Math.cos(rot) - z * Math.sin(rot)), sep * (y * Math.sin(rot) + z * Math.cos(rot))]);
}


/** True for a body tube drawn and weighed as a PET bottle (Coca-Cola RefPET or a straight-walled bottle). */
export function isPetBottle(comp) {
  return comp?.type === 'bodytube' && (comp.style === 'refpet' || comp.style === 'petbottle');
}

/** Pressure vessel for water / CO2 rockets: the body tube styled as a PET bottle, or the last body tube. */
export function findPressureVessel(layout) {
  const tubes = layout.items.filter(it => it.comp.type === 'bodytube');
  return tubes.find(it => it.comp.kit?.vessel) || tubes.find(it => isPetBottle(it.comp)) || tubes[tubes.length - 1] || null;
}

/** Recovery devices (parachutes and streamers) that are switched on. */
export function recoveryDevices(config) {
  const out = [];
  walkComponents(config, c => { if ((c.type === 'parachute' || c.type === 'streamer') && c.enabled !== false) out.push(c); });
  return out;
}

/** First enabled parachute or streamer, used by the flight simulation and the quick controls. */
export function getRecovery(config) {
  return recoveryDevices(config)[0] || null;
}

/** The nose cone (always the first axial component). */
export function getNoseCone(config) {
  return config.components.find(c => c.type === 'nosecone') || null;
}

/**
 * Upgrades a design saved by an older version (formatVersion < 3):
 * child offsets from the bottom used to count toward the middle; they now count toward the tail.
 */
export function migrateConfig(cfg) {
  if ((cfg.formatVersion || 2) < 3) {
    walkComponents(cfg, (c) => {
      if (c.positionRef === 'bottom' && typeof c.offset === 'number') c.offset = -c.offset;
      if (isAxial(c.type) || canHoldChildren(c.type)) c.children = c.children || [];
    });
  }
  cfg.formatVersion = FORMAT_VERSION;
  walkComponents(cfg, (c) => { if (upgradeBenchPart(c, cfg.pet)) cfg.benchUpgraded = true; });
  cfg.stages = cfg.stages || [{ name: '', separationEvent: 'ejection', separationDelay: 0 }];
  return cfg;
}
