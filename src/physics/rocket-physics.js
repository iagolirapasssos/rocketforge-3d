/**
 * Mass, center of gravity (CG), center of pressure (CP, extended Barrowman method), static
 * stability and drag of the rocket, following the methods described in OpenRocket's technical
 * documentation (S. Niskanen, "Development of an Open Source model rocket simulation software").
 *
 * Positions are in cm from the nose tip, masses in g. The drag model is evaluated during the
 * flight (it depends on speed and Mach number) by dragCoefficient().
 */
import { state } from '../core/state.js';
import {
  CLUSTER_COUNTS, findPressureVessel, isPetBottle, layoutRocket, motorMounts, RING_TYPES,
} from '../core/components.js';
import { asBuilt } from '../core/bench-parts.js';
import { shapeRadius, transitionRadiusAt, defaultShapeParameter } from '../core/shapes.js';
import { MATERIALS } from '../data/materials.js';
import { getMotor } from '../data/motors.js';
import { analyzeFinGeometry } from './fin-geometry.js';
import { evaluateDrag, noseDragCurve } from './drag-model.js';
import { computeVinegarChemistry } from './propellant-chemistry.js';

/** Surface roughness in meters for OpenRocket finishes and RocketForge's global finishes. */
export const FINISH_ROUGHNESS = {
  rough: 500e-6, unfinished: 150e-6, normal: 60e-6, smooth: 20e-6, polished: 2e-6, mirror: 0,
  matte: 60e-6, regular: 20e-6,
};

/** Bulk density in g/cm³ (component's own value from OpenRocket, or the material's). */
function bulkDensity(c, fallback = 'kraft') {
  if (c.density != null && (c.materialType || 'bulk') === 'bulk') return c.density / 1000;
  return (MATERIALS[c.material] || MATERIALS[fallback] || MATERIALS.kraft).density;
}
/** Surface density in g/cm² (default: ripstop nylon 0.067 kg/m²). */
function surfaceDensity(c) {
  return c.density != null && c.materialType === 'surface' ? c.density * 0.1 : 0.0067;
}
/** Line density in g/cm (default: elastic cord 0.0018 kg/m). */
function lineDensity(c, key = 'density') {
  const v = key === 'density' ? (c.materialType === 'line' ? c.density : null) : c.lineDensity;
  return v != null ? v * 10 : 0.018;
}

/* ------------------------------------------------------------------ */
/* Bodies of revolution                                                */
/* ------------------------------------------------------------------ */

const SLICES = 80;

/**
 * Integrates a body of revolution with radius r(x), 0 <= x <= L (cm).
 * Returns the solid volume and its moment, the shell (wall t, cm) volume and moment,
 * and the wetted area.
 */
function revolve(rAt, L, t, filled) {
  let V = 0, Mx = 0, Vs = 0, Ms = 0, wet = 0;
  const dx = L / SLICES;
  for (let i = 0; i < SLICES; i++) {
    const x0 = i * dx, x1 = x0 + dx, xm = (x0 + x1) / 2;
    const r0 = rAt(x0), r1 = rAt(x1);
    const v = (Math.PI * dx / 3) * (r0 * r0 + r0 * r1 + r1 * r1);
    V += v; Mx += v * xm;
    const ri0 = filled ? 0 : Math.max(0, r0 - t), ri1 = filled ? 0 : Math.max(0, r1 - t);
    const vi = (Math.PI * dx / 3) * (ri0 * ri0 + ri0 * ri1 + ri1 * ri1);
    Vs += v - vi; Ms += (v - vi) * xm;
    wet += Math.PI * (r0 + r1) * Math.hypot(dx, r1 - r0);
  }
  return { V, cgSolid: V > 0 ? Mx / V : L / 2, Vs, cgShell: Vs > 0 ? Ms / Vs : L / 2, wet };
}

/** A tube (or shoulder): volume of material and its center. */
function tubeVolume(rOuter, rInner, L) {
  return Math.PI * Math.max(0, rOuter * rOuter - rInner * rInner) * L;
}

/* ------------------------------------------------------------------ */
/* Fin aerodynamics                                                    */
/* ------------------------------------------------------------------ */

/** Lift reduction for more than 4 fins (fins shade each other). */
const FIN_COUNT_FACTOR = [1, 1, 1, 1, 1, 0.948, 0.913, 0.854, 0.81, 0.75];

/**
 * Normal force slope of a fin set and its CP (absolute cm), with body interference.
 * Mach-dependent (Prandtl-Glauert below Mach 1).
 */
export function finSetAero(fin, geom, x0, parentR, Dref, mach = 0.1) {
  // Fins molded to a slender tail start closer to the axis: more span over a thinner body.
  const S = geom.liftSpan ?? geom.span, r = Math.max(0, parentR - (S - geom.span));
  if (S <= 0 || !((geom.liftArea ?? geom.area) > 0)) return { cn: 0, x: x0 };
  const Aref = Math.PI * (Dref / 2) ** 2;
  const area = geom.liftArea ?? geom.area;
  const aspect = (2 * S * S) / area;
  // Mid-chord sweep angle from the outline.
  const tipMid = geom.tipLeadX + geom.tipChord / 2, rootMid = geom.rootChord / 2;
  const sweepMid = Math.atan2(tipMid - rootMid, S);
  const beta = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, mach) ** 2));
  const cnOne = (2 * Math.PI * aspect * (area / Aref)) / (2 + Math.sqrt(4 + (beta * aspect / Math.cos(sweepMid)) ** 2));
  const n = fin.count || 3;
  const kInterference = 1 + r / (S + r);
  const cn = cnOne * (n / 2) * (FIN_COUNT_FACTOR[Math.min(9, n)] ?? 0.75) * kInterference;
  return { cn, x: x0 + geom.xcpLocal };
}

/* ------------------------------------------------------------------ */
/* Component mass and aerodynamics                                     */
/* ------------------------------------------------------------------ */

/** Radius function of a nose cone or transition item (cm). */
export function profileFunction(it) {
  const c = it.comp, L = it.length;
  if (c.type === 'nosecone') {
    const p = c.shapeParameter ?? defaultShapeParameter(c.profile);
    if (c.flipped) return (x) => shapeRadius(c.profile, L - x, L, it.foreD / 2, p);
    return (x) => shapeRadius(c.profile, x, L, it.aftD / 2, p);
  }
  if (c.type === 'transition') {
    const p = c.shapeParameter ?? defaultShapeParameter(c.shape);
    return (x) => transitionRadiusAt(c.shape || 'conical', L > 0 ? x / L : 0, it.foreD / 2, it.aftD / 2, p);
  }
  const r = it.aftD / 2;
  return () => r;
}

/**
 * Mass properties of one component (without children): { mass g, cg cm (absolute), wet cm² }.
 * `e` is a layout entry (axial item or child entry).
 */
function ownMass(e, cfg, isVessel, bench = null) {
  const c = e.comp, L = e.length, x0 = e.x0;
  if (c.kit?.mass != null && c.kit.built) return benchMass(e, cfg, bench);
  const t = (c.wallThickness ?? 1) / 10;
  switch (c.type) {
    case 'nosecone':
    case 'transition': {
      const rev = revolve(profileFunction(e), L, t, c.filled);
      let m = rev.Vs * bulkDensity(c, 'glossy');
      let mom = m * (x0 + rev.cgShell);
      // Shoulders
      const sh = [];
      if (c.type === 'nosecone' && c.shoulderLength > 0) sh.push({ L: c.shoulderLength, r: (c.shoulderDiameter || Math.max(e.aftD, e.foreD) * 0.95) / 2, t: (c.shoulderThickness ?? c.wallThickness) / 10, capped: c.shoulderCapped, x: c.flipped ? x0 - c.shoulderLength : x0 + L });
      if (c.type === 'transition' && c.aftShoulderLength > 0) sh.push({ L: c.aftShoulderLength, r: (c.aftShoulderDiameter || e.aftD * 0.95) / 2, t: (c.aftShoulderThickness ?? c.wallThickness) / 10, capped: c.aftShoulderCapped, x: x0 + L });
      if (c.type === 'transition' && c.foreShoulderLength > 0) sh.push({ L: c.foreShoulderLength, r: (c.foreShoulderDiameter || e.foreD * 0.95) / 2, t: (c.foreShoulderThickness ?? c.wallThickness) / 10, capped: c.foreShoulderCapped, x: x0 - c.foreShoulderLength });
      for (const s of sh) {
        let v = tubeVolume(s.r, Math.max(0, s.r - s.t), s.L);
        if (s.capped) v += Math.PI * Math.max(0, s.r - s.t) ** 2 * s.t;
        const sm = v * bulkDensity(c, 'glossy');
        m += sm; mom += sm * (s.x + s.L / 2);
      }
      return { mass: m, cg: m > 0 ? mom / m : x0 + L / 2, wet: rev.wet };
    }
    case 'bodytube': {
      const r = e.aftD / 2;
      if (isVessel) {
        const pet = cfg.pet;
        // A bottle weighs what the user set (a 2 L soda bottle is about 45 to 50 g); a plain tube used as
        // the vessel counts that mass per 2 L of volume (several bottles joined together).
        const bottle = isPetBottle(c);
        const mass = Math.max(5, pet.dryMassG * (bottle ? 1.0 : Math.max(0.5, pet.volumeL / 2.0)));
        return { mass, cg: x0 + L * (bottle ? 0.54 : 0.5), wet: 2 * Math.PI * r * L };
      }
      const mass = tubeVolume(r, c.filled ? 0 : Math.max(0, r - t), L) * bulkDensity(c, 'kraft');
      return { mass, cg: x0 + L / 2, wet: 2 * Math.PI * r * L };
    }
    case 'innertube':
    case 'tubecoupler':
    case 'centeringring':
    case 'bulkhead':
    case 'engineblock': {
      const ro = e.outerR ?? (c.diameter || 1) / 2, ri = e.innerR ?? 0;
      // Clustered inner tubes and repeated rings count every copy.
      const n = c.type === 'innertube' ? (CLUSTER_COUNTS[c.cluster || 'single'] || 1) : (c.count || 1);
      const sep = c.type === 'innertube' ? 0 : (c.separation || 0) * (n - 1);
      return { mass: n * tubeVolume(ro, ri, L) * bulkDensity(c, RING_TYPES.includes(c.type) ? 'plywood' : 'kraft'), cg: x0 + L / 2 + sep / 2 };
    }
    case 'launchlug': {
      const ro = (c.diameter || 0.6) / 2, ri = Math.max(0, ro - (c.wallThickness ?? 0.5) / 10);
      const n = c.count || 1;
      const sep = (c.separation || 0) * (n - 1);
      return { mass: n * tubeVolume(ro, ri, L) * bulkDensity(c, 'kraft'), cg: x0 + L / 2 + sep / 2 };
    }
    case 'railbutton': {
      const ro = (c.outerDiameter || 1) / 2, ri = (c.innerDiameter || 0.8) / 2;
      const flange = (c.flangeHeight || 0.2), base = (c.baseHeight || 0.2), h = c.height || 1;
      const v = Math.PI * ro * ro * (flange + base) + Math.PI * ri * ri * Math.max(0, h - flange - base);
      const n = c.count || 1;
      return { mass: n * v * bulkDensity(c, 'pla'), cg: x0 + L / 2 + (c.separation || 0) * (n - 1) / 2 };
    }
    case 'finset': {
      const g = analyzeFinGeometry(c);
      const tc = (c.thickness ?? 3) / 10;
      // Rounded and airfoil sections hold a little less material (OpenRocket: 0.99 and 0.85).
      const section = { rounded: 0.99, airfoil: 0.85 }[c.crossSection] ?? 1;
      let v = g.area * tc * section;
      if (c.tabHeight > 0 && c.tabLength > 0) v += (c.tabHeight / 1) * c.tabLength * tc;
      let finMass = v * bulkDensity(c, 'balsa');
      // Fillets: two concave strips of glue along the root chord.
      const fr = c.filletRadius || 0;
      if (fr > 0) finMass += 2 * (1 - Math.PI / 4) * fr * fr * g.rootChord * bulkDensity(c.filletMaterial || c, 'balsa');
      const mass = (c.count || 3) * finMass;
      return { mass, cg: x0 + g.cx, wet: (c.count || 3) * 2 * g.area, geom: g };
    }
    case 'tubefinset': {
      const ro = (e.outerR ?? (c.outerDiameter || 2.5) / 2), ri = Math.max(0, ro - (c.thickness ?? 0.8) / 10);
      const n = c.count || 6;
      return { mass: n * tubeVolume(ro, ri, L) * bulkDensity(c, 'kraft'), cg: x0 + L / 2, wet: n * 2 * 2 * Math.PI * ro * L };
    }
    case 'mass': {
      const n = c.count || 1;
      return { mass: n * Math.max(0, c.mass || 0), cg: x0 + L / 2 + (c.separation || 0) * (n - 1) / 2 };
    }
    case 'shockcord':
      return { mass: (c.cordLength || 0) * lineDensity(c), cg: x0 + L / 2 };
    case 'parachute': {
      if (c.enabled === false && c.keepMassWhenDisabled !== true) return { mass: 0, cg: x0 };
      const area = Math.PI * (c.diameter / 2) ** 2;
      const mass = area * surfaceDensity(c) + (c.lineCount || 0) * (c.lineLength || 0) * lineDensity(c, 'line');
      return { mass, cg: x0 + L / 2 };
    }
    case 'streamer': {
      if (c.enabled === false) return { mass: 0, cg: x0 };
      return { mass: (c.stripLength || 0) * (c.stripWidth || 0) * surfaceDensity(c), cg: x0 + L / 2 };
    }
    case 'custom':
      return { mass: Math.max(0, c.mass || 0), cg: x0 + L / 2 };
    default:
      return { mass: 0, cg: x0 };
  }
}

/** What the settings of a workbench part do to its measured mass: 1 = still as built. */
function benchRatio(e, cfg) {
  const { kit } = e.comp;
  const now = geometricMass(e, cfg).mass;
  const built = geometricMass({ comp: asBuilt(e.comp), x0: 0, length: kit.len, foreD: kit.d1, aftD: kit.d2 }, cfg).mass;
  return built > 0 ? now / built : 1;
}
const geometricMass = (e, cfg) => ownMass({ ...e, comp: { ...e.comp, kit: null } }, cfg, false);

/**
 * Mass of a part made on the workbench: what it weighed there, scaled by its size, wall and
 * material when they change. The parts of the pressure bottle share the empty bottle mass.
 */
function benchMass(e, cfg, bottle) {
  const { kit } = e.comp;
  let raw = kit.mass * benchRatio(e, cfg);
  if (bottle && bottle.pid === kit.pid && bottle.raw > 0) raw *= Math.max(5, cfg.pet.dryMassG) / bottle.raw;
  const extra = kit.extra || 0, mass = raw + extra;
  const at = raw * kit.cg * (kit.len > 0 ? e.length / kit.len : 1) + extra * (kit.extraCg || 0);
  return { mass, cg: e.x0 + (mass > 0 ? at / mass : e.length / 2), wet: geometricMass(e, cfg).wet };
}

/**
 * The workbench bottle that holds the pressure: { pid, raw: g of plastic by its settings,
 * volume: cm³ inside its visible outline }, or null when the rocket has another kind of vessel.
 */
export function benchBottle(cfg, layout, vessel = findPressureVessel(layout)) {
  const pid = vessel?.comp.kit?.pid;
  if (!pid || vessel.comp.kit.mass == null) return null;
  let raw = 0, volume = 0;
  for (const it of layout.items) {
    if (it.comp.kit?.pid !== pid || it.comp.kit.mass == null) continue;
    raw += it.comp.kit.mass * benchRatio(it, cfg);
    volume += revolve(profileFunction(it), it.length, 0, true).V;
  }
  return { pid, raw, volume };
}

/** Applies OpenRocket's mass and CG overrides to a subtree total. */
function applyOverrides(c, x0, own, sub) {
  let m = own.mass, mom = own.mass * own.cg;
  if (c.overrideMass != null && !c.overrideSubcomponents) { m = c.overrideMass; mom = m * own.cg; }
  let total = m + sub.mass, totalMom = mom + sub.moment;
  if (c.overrideMass != null && c.overrideSubcomponents) {
    const cg = total > 0 ? totalMom / total : own.cg;
    total = c.overrideMass; totalMom = total * cg;
  }
  if (c.overrideCG != null) {
    const cg = x0 + c.overrideCG;
    if (c.overrideSubcomponentsCG ?? c.overrideSubcomponents) totalMom = total * cg;
    else { totalMom = totalMom - mom + m * cg; mom = m * cg; }
  }
  return { mass: total, moment: totalMom, ownMass: m, ownCg: m > 0 ? mom / m : own.cg };
}

/**
 * Turns the list of bodies of revolution (in axial order, per main body or pod) into drag terms:
 * nose/shoulder pressure drag, boattails, blunt steps, base areas and the friction correction.
 */
function finishBodies(drag, list) {
  let minX = Infinity, maxX = -Infinity, maxR = 0;
  const groups = new Map();
  for (const b of list) {
    if (!groups.has(b.group)) groups.set(b.group, []);
    groups.get(b.group).push(b);
    if (!b.noDrag) {
      minX = Math.min(minX, b.e.x0); maxX = Math.max(maxX, b.e.x0 + b.L); maxR = Math.max(maxR, b.foreR, b.aftR);
    }
  }
  for (const g of groups.values()) {
    g.forEach((b, i) => {
      const prev = g[i - 1], next = g[i + 1];
      let foreR = b.foreR, aftR = b.aftR;
      if (b.L <= 0) foreR = aftR = Math.max(foreR, aftR);
      const out = { count: b.count, wet: b.noDrag ? 0 : b.wet, rough: b.rough, frontal: Math.abs(Math.PI * (foreR * foreR - aftR * aftR)), disk: 0, baseArea: 0, terminal: !next, main: b.main };
      if (!b.noDrag && Math.abs(foreR - aftR) > 1e-9) {
        const fineness = b.L / (2 * Math.abs(aftR - foreR));
        if (b.L < 0.1) {
          if (foreR < aftR) out.disk += out.frontal; else out.boattail = 1;
        } else if (aftR < foreR) {
          out.boattail = fineness >= 3 ? 0 : fineness <= 1 ? 1 : (3 - fineness) / 2;
        } else {
          const c = b.c;
          const shape = c.type === 'nosecone' ? c.profile : (c.shape || 'conical');
          const param = c.shapeParameter ?? defaultShapeParameter(shape);
          const rAt = profileFunction(b.e);
          const r = rAt(0.99 * b.L);
          const sinJoint = shape === 'ogive' && param === 1 ? 0 : (aftR - r) / Math.hypot(aftR - r, 0.01 * b.L);
          out.noseCurve = noseDragCurve(shape === 'vonkarman' ? 'haack' : shape, shape === 'vonkarman' ? 0 : param, fineness, sinJoint);
        }
      }
      if (b.noDrag) { out.frontal = 0; out.boattail = 0; out.noseCurve = null; }
      // A step up from the previous body faces the air; a step down leaves a base. The edge of a printed
      // sleeve is a ramp (kit.lip): up to 2 mm of wall it does not stop the air.
      const prevR = prev ? prev.aftR : 0;
      const ramp = (step) => b.c.kit?.lip && step <= 0.2;
      if (!b.noDrag && prev && prevR < foreR && !ramp(foreR - prevR)) out.disk += Math.PI * (foreR * foreR - prevR * prevR);
      const nextR = next ? next.foreR : 0;
      if (!b.noDrag && nextR < aftR && !ramp(aftR - nextR)) out.baseArea = Math.PI * (aftR * aftR - nextR * nextR);
      drag.bodies.push(out);
    });
  }
  const bodyLength = Number.isFinite(maxX) ? maxX - minX + 0.01 : 1;
  drag.bodyCorrection = maxR > 0 ? 1 + 1 / (2 * (bodyLength / (2 * maxR))) : 1;
}

/* ------------------------------------------------------------------ */
/* Whole rocket                                                        */
/* ------------------------------------------------------------------ */

/**
 * Builds mass, CG, CP and drag data for the rocket made of the stages in `stages`
 * (a Set of stage numbers; default all) and with or without booster pods.
 */
export function analyzeStack(cfg, layout, { stages = null, boosters = true, isVessel = null } = {}) {
  const inStack = (it) => !stages || stages.has(it.stage || 0);
  const items = layout.items.filter(inStack);
  const D = Math.max(...items.map(it => Math.max(it.foreD, it.aftD)), 0.1);
  const Aref = Math.PI * (D / 2) ** 2;
  const parts = [];
  const finsets = [];
  const bodyList = [];
  const roughDefault = FINISH_ROUGHNESS[cfg.finish] ?? 20e-6;
  const drag = {
    Aref, D, L: 0, length: 0, x0: items[0]?.x0 || 0,
    bodies: [], fins: [], tubeFins: [], lugs: [], buttons: [], extraCd: 0, overrideCd: 0, bodyCorrection: 1,
  };
  const bottle = isVessel ? benchBottle(cfg, layout, isVessel) : null;
  const label = (c) => c.name || c.type;
  const roughOf = (c) => (c.finish && FINISH_ROUGHNESS[c.finish] != null ? FINISH_ROUGHNESS[c.finish] : roughDefault);

  // Walks a laid-out entry with its children; returns { mass, moment } of the subtree.
  const walk = (e, parentEntry, scale = 1, podInfo = null, cdOff = false) => {
    const c = e.comp;
    // A drag override replaces the drag of this component (and its children when it says so).
    const cdHere = c.overrideCd != null;
    if (cdHere && !cdOff) drag.overrideCd += c.overrideCd * scale;
    const childCdOff = cdOff || (cdHere && (c.overrideSubcomponentsCd ?? false));
    const own = ownMass(e, cfg, isVessel && isVessel === e, bottle);
    const partsBefore = parts.length;
    let sub = { mass: 0, moment: 0 };
    for (const ch of e.children || []) {
      if (ch.comp.type === 'podset') {
        if (ch.comp.booster && !boosters) continue;
        const r = walkPods(ch, scale, childCdOff);
        sub.mass += r.mass; sub.moment += r.moment;
        continue;
      }
      const k = c.type === 'innertube' ? (CLUSTER_COUNTS[c.cluster || 'single'] || 1) : 1;
      const r = walk(ch, e, scale * k, podInfo, childCdOff);
      sub.mass += r.mass * k; sub.moment += r.moment * k;
    }
    const res = applyOverrides(c, e.x0, own, sub);
    if (c.overrideMass != null && c.overrideSubcomponents) {
      // The override covers the whole subtree: list it as one part.
      const kept = parts.splice(partsBefore).filter(p => p.cn).map(p => ({ ...p, mass: 0, kind: 'aero' }));
      parts.push({ id: c.id, type: c.type, kind: null, name: label(c), mass: res.mass * scale, cg: res.mass > 0 ? res.moment / res.mass : e.x0, cn: 0, cp: 0 }, ...kept);
    } else if (res.ownMass > 0 || c.type === 'mass') {
      parts.push({ id: c.id, type: c.type, kind: c.type === 'mass' && c.kind === 'ballast' ? 'ballast' : null, name: label(c), mass: res.ownMass * scale, cg: res.ownCg, cn: 0, cp: 0 });
    }
    // Nose weight (RocketForge's own quick ballast)
    if (c.type === 'nosecone' && c.ballast > 0) {
      parts.push({ id: c.id, type: c.type, kind: 'ballast', name: `${label(c)} (ballast)`, mass: c.ballast * scale, cg: e.x0 + e.length * 0.2, cn: 0, cp: 0 });
      res.mass += c.ballast; res.moment += c.ballast * (e.x0 + e.length * 0.2);
    }
    aero(e, parentEntry, own, scale, podInfo, cdOff || cdHere);
    return { mass: res.mass, moment: res.moment };
  };

  const walkPods = (podEntry, scale, cdOff = false) => {
    if (podEntry.comp.overrideCd != null && !cdOff) drag.overrideCd += podEntry.comp.overrideCd * scale * (podEntry.comp.count || 1);
    const podCdOff = cdOff || (podEntry.comp.overrideCd != null && (podEntry.comp.overrideSubcomponentsCd ?? true));
    const n = podEntry.comp.count || 1;
    let mass = 0, moment = 0;
    const partsBefore = parts.length;
    for (const it of podEntry.pods.items) {
      const r = walk(it, podEntry, scale * n, podEntry, podCdOff);
      mass += r.mass * n; moment += r.moment * n;
    }
    const c = podEntry.comp;
    if (c.overrideMass != null || c.overrideCG != null) {
      // Pod overrides are per pod (OpenRocket instance), applied to the whole set here.
      const one = applyOverrides({ ...c, overrideSubcomponents: true, overrideSubcomponentsCG: true }, podEntry.x0, { mass: 0, cg: podEntry.x0 }, { mass: mass / n, moment: moment / n });
      mass = one.mass * n; moment = one.moment * n;
      const kept = parts.splice(partsBefore).filter(p => p.cn).map(p => ({ ...p, mass: 0, kind: 'aero' }));
      parts.push({ id: c.id, type: c.type, kind: null, name: label(c), mass: mass * scale, cg: mass > 0 ? moment / mass : podEntry.x0, cn: 0, cp: 0 }, ...kept);
    }
    return { mass, moment };
  };

  // Aerodynamics of one entry (CNα and CP, drag contributions)
  const aero = (e, parentEntry, own, scale, podInfo, noDrag) => {
    const c = e.comp, L = e.length;
    const part = parts.find(p => p.id === c.id && p.kind == null) || null;
    const rough = roughOf(c);
    if (c.type === 'nosecone' || c.type === 'transition' || c.type === 'bodytube') {
      const foreR = e.foreD / 2, aftR = e.aftD / 2;
      if (c.type !== 'bodytube') {
        const A1 = Math.PI * foreR ** 2, A2 = Math.PI * aftR ** 2;
        if (Math.abs(A2 - A1) > 1e-9) {
          const rev = revolve(profileFunction(e), L, 0, true);
          const cn = scale * 2 * (A2 - A1) / Aref;
          const xcp = e.x0 + (L * A2 - rev.V) / (A2 - A1);
          addCN(c, e, cn, xcp, part);
        }
      }
      bodyList.push({ e, c, foreR, aftR, L, wet: own.wet || 0, rough, count: scale, group: podInfo ? podInfo.comp.id : 'main', main: !podInfo, noDrag });
    } else if (c.type === 'finset') {
      const geom = own.geom || analyzeFinGeometry(c);
      const fa = finSetAero(c, geom, e.x0, e.parentR, D);
      addCN(c, e, fa.cn * scale, fa.x, part);
      finsets.push({ id: c.id, geom, x0: e.x0, parentR: e.parentR, cn: fa.cn * scale, count: c.count });
      if (!noDrag) {
        const lead = Math.atan2(geom.tipLeadX, geom.span);
        drag.fins.push({ count: (c.count || 3) * scale, area: geom.area, span: geom.span, depth: geom.depth, mac: geom.mac, thickness: (c.thickness ?? 3) / 10, cross: c.crossSection || 'square', rough, cosLead2: Math.cos(lead) ** 2 });
      }
    } else if (c.type === 'tubefinset') {
      // Tube fins: ring-airfoil normal force (Ribner), CP at quarter chord.
      const ro = e.outerR ?? (c.outerDiameter || 2.5) / 2;
      const ri = Math.max(0, ro - (c.thickness ?? 0.8) / 10);
      const rb = e.parentR || 1;
      const n = c.count || 6;
      const ar = 2 * ri / Math.max(0.01, L);
      const arp = 2 * ar / Math.PI;
      const cnOne = 2 * (arp / (1 + arp)) * Math.PI * Math.PI * ri * L / Aref;
      addCN(c, e, cnOne * n * scale, e.x0 + 0.25 * L, part);
      if (!noDrag) {
        const d = Math.sqrt((rb + ro) ** 2 - ro ** 2);
        const th1 = Math.acos(ro / (ro + rb)), th2 = Math.PI / 2 - th1;
        const interstice = d * ro - ro * ro * th1 - rb * rb * th2;
        const wet = L * 2 * (Math.PI - th1) * ro - L * 2 * th2 * rb;
        drag.tubeFins.push({ count: n * scale, ro, ri, L, rough, wet, interstice: Math.max(0, interstice) });
      }
    } else if (c.type === 'launchlug') {
      if (!noDrag) {
        const ro = (c.diameter || 0.6) / 2, ri = Math.max(0, ro - (c.wallThickness ?? 0.5) / 10);
        drag.lugs.push({ count: (c.count || 1) * scale, ro, ri, L, rough });
      }
    } else if (c.type === 'railbutton') {
      if (!noDrag) {
        const h = c.height || 1, od = c.outerDiameter || 1, id = c.innerDiameter || 0.8;
        const inner = Math.max(0, h - (c.flangeHeight || 0) - (c.baseHeight || 0));
        drag.buttons.push({ count: (c.count || 1) * scale, height: h, refArea: h * od - (od - id) * inner, x: e.x0 + L / 2 - (drag.x0 || 0) });
      }
    } else if (c.type === 'custom') {
      drag.extraCd += Math.max(0, c.cdAdd || 0) * scale;
    }
  };

  const addCN = (c, e, cn, x, part) => {
    if (part) { part.cn += cn; part.cp = cn !== 0 ? x : part.cp; }
    else parts.push({ id: c.id, type: c.type, kind: 'aero', name: label(c), mass: 0, cg: e.x0, cn, cp: x });
  };

  // Stages may override the mass, CG and drag of everything they hold (OpenRocket stage overrides).
  let massDry = 0, momentDry = 0;
  const stageIds = [...new Set(items.map(it => it.stage || 0))];
  for (const si of stageIds) {
    const st = cfg.stages?.[si] || {};
    const partsBefore = parts.length;
    let mass = 0, moment = 0;
    const stageItems = items.filter(it => (it.stage || 0) === si);
    if (st.overrideCd != null) drag.overrideCd += st.overrideCd;
    const cdOff = st.overrideCd != null && !!st.overrideSubcomponentsCd;
    for (const it of stageItems) {
      const r = walk(it, null, 1, null, cdOff);
      mass += r.mass; moment += r.moment;
    }
    if (st.overrideMass != null || st.overrideCG != null) {
      const x0 = stageItems[0]?.x0 || 0;
      const res = applyOverrides({ ...st, overrideSubcomponents: true, overrideSubcomponentsCG: true }, x0, { mass: 0, cg: x0 }, { mass, moment });
      mass = res.mass; moment = res.moment;
      // Keep the aerodynamic entries, replace the masses by one stage part.
      const kept = parts.splice(partsBefore).filter(p => p.cn).map(p => ({ ...p, mass: 0, kind: 'aero' }));
      parts.push({ id: `stage-${si}`, type: 'stage', kind: null, name: st.name || `Stage ${si + 1}`, mass, cg: mass > 0 ? moment / mass : x0, cn: 0, cp: 0 }, ...kept);
    }
    massDry += mass; momentDry += moment;
  }
  const first = items[0], last = items[items.length - 1];
  drag.L = last ? last.x0 + last.length - first.x0 : 1;
  drag.length = drag.L;
  finishBodies(drag, bodyList);
  return { items, parts, finsets, D, Aref, massDry, momentDry, drag };
}

/* ------------------------------------------------------------------ */
/* Drag coefficient during flight                                      */
/* ------------------------------------------------------------------ */

/**
 * Total drag coefficient (referenced to the rocket's reference area) at speed v (m/s),
 * Mach number M and kinematic viscosity nu (m²/s).
 * `thrustingArea` (cm²) is the nozzle area of motors that are firing (no base drag there).
 */
export function dragCoefficient(drag, v, M, nu = 1.5e-5, thrustingArea = 0) {
  return dragBreakdown(drag, v, M, nu, thrustingArea).total;
}

/** Drag coefficient split into skin friction, pressure and base drag (as OpenRocket reports it). */
export function dragBreakdown(drag, v, M, nu = 1.5e-5, thrustingArea = 0) {
  return evaluateDrag(drag, v, M, nu, thrustingArea);
}

/** Kinematic viscosity of air (m²/s) at temperature T (K) and density rho (kg/m³). */
export function kinematicViscosity(T, rho) {
  const mu = 1.458e-6 * Math.pow(T, 1.5) / (T + 110.4);
  return mu / Math.max(1e-6, rho);
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function computeRocketPhysics() {
  const cfg = state.config;
  const isLiquid = cfg.propulsionMode !== 'solid';
  const pet = cfg.pet;

  if (cfg.propulsionMode === 'vinegar') {
    const chem = computeVinegarChemistry();
    pet.pressurePSI = Math.round(chem.psi);
    pet.waterPct = Math.round(chem.waterPct);
  }

  const layout = layoutRocket(cfg, state.assets);
  const vessel = isLiquid ? findPressureVessel(layout) : null;
  const stack = analyzeStack(cfg, layout, { isVessel: vessel });
  const D = stack.D, R = D / 2;
  const totalLength = layout.totalLength;
  const parts = stack.parts;

  // Propulsion: motors (all mounts, clusters and boosters) or the water/CO2 load.
  let massProp = 0, momentProp = 0;
  let motor = null;
  const mounts = [];
  if (cfg.propulsionMode === 'solid') {
    for (const m of motorMounts(cfg, layout)) {
      const mo = getMotor(m.motor.id);
      if (!mo) continue;
      const aft = m.x0 + m.length + (m.motor.overhang || 0);
      const cgM = aft - mo.length * 0.5;
      const dry = Math.max(0, mo.totalMass - mo.propMass) * m.count;
      if (dry > 0) parts.push({ id: m.primary ? 'motor' : `motor-${m.comp.id}`, type: 'motor', kind: 'case', name: `${mo.mfr} ${mo.name}${m.count > 1 ? ` ×${m.count}` : ''}`, mass: dry, cg: cgM, cn: 0, cp: 0 });
      massProp += mo.propMass * m.count; momentProp += mo.propMass * m.count * cgM;
      mounts.push({ ...m, data: mo, cg: cgM, dryMass: dry });
      if (m.primary || !motor) motor = mo;
    }
    if (!motor) motor = getMotor(cfg.motor?.id);
  } else if (vessel) {
    const frac = (pet.waterPct / 100) * 0.45;
    const cgProp = vessel.x0 + vessel.length * (1 - frac);
    if (cfg.propulsionMode === 'vinegar') {
      massProp = pet.vinegarML + pet.bakingSodaG;
    } else {
      const wMass = pet.volumeL * 1000 * (pet.waterPct / 100);
      const airMass = pet.volumeL * (1 - pet.waterPct / 100) * 1.225 * (1 + pet.pressurePSI / 14.696);
      massProp = wMass + airMass;
    }
    momentProp = massProp * cgProp;
  }

  let CN_total = 0, cnMoment = 0;
  let totalMassDry = 0, momentDry = 0;
  for (const p of parts) {
    totalMassDry += p.mass; momentDry += p.mass * p.cg;
    CN_total += p.cn; cnMoment += p.cn * p.cp;
  }
  const cp = CN_total > 0 ? cnMoment / CN_total : 0;
  CN_total = Math.max(0.5, CN_total);
  const cgDry = momentDry / Math.max(0.1, totalMassDry);
  const totalMassWet = totalMassDry + massProp;
  const cgWet = (momentDry + momentProp) / Math.max(0.1, totalMassWet);
  const cgProp = massProp > 0 ? momentProp / massProp : cgDry;

  const cgRef = isLiquid ? cgDry : cgWet;
  const stabilityWet = (cp - cgWet) / D;
  const stabilityDry = (cp - cgDry) / D;
  const stabilityRef = (cp - cgRef) / D;
  const cdBase = dragCoefficient(stack.drag, 30, 0.09);

  const finGeom = stack.finsets.reduce((best, f) => (!best || f.cn > best.cn ? f : best), null)?.geom
    || analyzeFinGeometry({ mode: 'trapezoidal', rootChord: 1, tipChord: 1, span: 0.5, sweep: 0 });

  state.aeroMetrics = {
    layout, totalLength, D, R, finGeom,
    finsets: stack.finsets, parts, motor, mounts, drag: stack.drag,
    totalMassWet, totalMassDry, massProp, cgProp,
    cgWet, cgDry, cgRef, cp,
    CN_total, stabilityWet, stabilityDry, stabilityRef, cdBase,
  };
  return state.aeroMetrics;
}
