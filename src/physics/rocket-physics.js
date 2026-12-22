/**
 * Mass, center of gravity (CG), center of pressure (CP, Barrowman method),
 * static stability and drag coefficient of the rocket described in state.config.
 * Positions are measured in cm from the nose tip.
 */
import { state } from '../core/state.js';
import { findMotorMount, findPressureVessel, getNoseCone, layoutRocket } from '../core/components.js';
import { MATERIALS, SURFACE_FINISH } from '../data/materials.js';
import { getMotor } from '../data/motors.js';
import { analyzeFinGeometry } from './fin-geometry.js';
import { computeVinegarChemistry } from './propellant-chemistry.js';

/** Center of pressure as a fraction of the nose length, per nose profile (Barrowman). */
const NOSE_CP_FACTOR = { conical: 0.666, ogive: 0.466, ellipsoid: 0.333, parabolic: 0.500, vonkarman: 0.480, haack: 0.480, power: 0.500 };
/** Fore-body pressure drag of each nose profile. */
const NOSE_CD = { vonkarman: 0.05, haack: 0.05, ogive: 0.07 };

const density = (key, fallback) => (MATERIALS[key] || MATERIALS[fallback] || MATERIALS.glossy).density;

/** Barrowman normal force of a fin set and its CP (absolute). */
export function finSetAero(fin, geom, x0, parentR, Dref) {
  const S = geom.span;
  const K_fb = 1 + parentR / (S + parentR);
  const midChordLen = Math.hypot(S, Math.max(0, geom.cx - geom.rootChord * 0.5));
  const cn = K_fb * (4 * fin.count * Math.pow(S / Dref, 2)) / (1 + Math.sqrt(1 + Math.pow(midChordLen / geom.mac, 2)));
  return { cn, x: x0 + geom.xcpLocal };
}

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
  const D = layout.maxDiameter, R = D / 2;
  const totalLength = layout.totalLength;
  const vessel = isLiquid ? findPressureVessel(layout) : null;

  const parts = [];   // { id, name, type, mass, cg, cn, cp }
  const add = (comp, label, mass, cg, cn = 0, cp = 0, kind = null) => parts.push({ id: comp?.id, type: comp?.type, kind, name: label, mass, cg, cn, cp });
  const label = (c) => c.name || c.type;

  let finGeom = null, finCN = -1;
  const finsets = [];
  let cdExtra = 0;

  for (const it of layout.items) {
    const c = it.comp, L = it.length;
    const r1 = it.foreD / 2, r2 = it.aftD / 2;

    if (c.type === 'nosecone') {
      const shell = Math.PI * r2 * Math.hypot(r2, L) * (c.profile === 'conical' ? 1.0 : 1.12);
      const mass = Math.max(4, shell * (c.wallThickness / 10) * density(c.material, 'glossy'));
      const cn = 2.0 * Math.pow(it.aftD / D, 2);
      const xcp = it.x0 + L * (NOSE_CP_FACTOR[c.profile] ?? 0.466);
      add(c, label(c), mass, it.x0 + L * 0.62, cn, xcp);
      if (c.ballast > 0) add(c, `${label(c)} (ballast)`, c.ballast, it.x0 + L * 0.20, 0, 0, 'ballast');
    } else if (c.type === 'bodytube') {
      let mass, cg;
      if (vessel && vessel.comp === c) {
        mass = Math.max(30, pet.dryMassG * (c.style === 'refpet' ? 1.0 : Math.max(0.5, pet.volumeL / 2.0)));
        cg = it.x0 + L * (c.style === 'refpet' ? 0.54 : 0.50);
      } else {
        mass = Math.max(c.style === 'refpet' ? 30 : 6, (2 * Math.PI * r1 * L) * (c.wallThickness / 10) * density(c.material, 'kraft'));
        cg = it.x0 + L * 0.5;
      }
      add(c, label(c), mass, cg);
    } else if (c.type === 'transition') {
      const slant = Math.hypot(L, r1 - r2);
      const mass = Math.max(4, Math.PI * (r1 + r2) * slant * (c.wallThickness / 10) * density(c.material, 'glossy'));
      // CG of a thin conical frustum shell measured from its fore end.
      const cgLocal = (r1 + r2) > 0 ? L * (r1 + 2 * r2) / (3 * (r1 + r2)) : L / 2;
      let cn = 0, xcp = it.x0 + L / 2;
      if (Math.abs(it.foreD - it.aftD) > 1e-6) {
        cn = 2 * (Math.pow(it.aftD / D, 2) - Math.pow(it.foreD / D, 2));
        const ratio = it.foreD / it.aftD;
        xcp = it.x0 + (L / 3) * (1 + (1 - ratio) / (1 - ratio * ratio));
        if (!Number.isFinite(xcp)) xcp = it.x0 + L * 0.5;
      }
      add(c, label(c), mass, it.x0 + cgLocal, cn, xcp);
    }

    for (const ch of it.children) {
      const k = ch.comp;
      if (k.type === 'finset') {
        const geom = analyzeFinGeometry(k);
        const mass = Math.max(1, k.count * geom.area * (k.thickness / 10) * density(k.material, 'balsa'));
        const aero = finSetAero(k, geom, ch.x0, ch.parentR, D);
        add(k, label(k), mass, ch.x0 + geom.cx, aero.cn, aero.x);
        finsets.push({ id: k.id, geom, x0: ch.x0, parentR: ch.parentR, cn: aero.cn });
        if (aero.cn > finCN) { finCN = aero.cn; finGeom = geom; }
        cdExtra += k.count * 0.012;
      } else if (k.type === 'launchlug') {
        add(k, label(k), Math.max(0.5, ch.length * 0.15 * (k.diameter / 0.6)), ch.x0 + ch.length / 2);
        cdExtra += 0.012;
      } else if (k.type === 'innertube') {
        const m = Math.max(1, Math.PI * k.diameter * ch.length * (k.wallThickness / 10) * density(k.material, 'kraft'));
        add(k, label(k), m, ch.x0 + ch.length / 2);
      } else if (k.type === 'mass') {
        if (k.mass > 0) add(k, label(k), k.mass, ch.x0 + ch.length / 2);
      } else if (k.type === 'parachute') {
        if (k.enabled !== false) {
          const area = Math.PI * Math.pow(k.diameter / 2, 2);
          add(k, label(k), Math.max(4, area * 0.0045 + 3), ch.x0 + ch.length / 2);
        }
      } else if (k.type === 'custom') {
        add(k, label(k), Math.max(0, k.mass || 0), ch.x0 + ch.length / 2);
        cdExtra += Math.max(0, k.cdAdd || 0);
      }
    }
  }

  // Propulsion: propellant mass and where it sits.
  let massProp = 0, cgProp = totalLength * 0.78;
  let motor = null;
  if (cfg.propulsionMode === 'solid') {
    motor = getMotor(cfg.motor.id);
    const mount = findMotorMount(layout);
    const aft = mount.x0 + mount.length + (cfg.motor.overhang || 0);
    cgProp = aft - motor.length * 0.5;
    massProp = motor.propMass;
    const dry = Math.max(0, motor.totalMass - motor.propMass);
    if (dry > 0) parts.push({ id: 'motor', type: 'motor', kind: 'case', name: `${motor.mfr} ${motor.name}`, mass: dry, cg: cgProp, cn: 0, cp: 0 });
  } else if (vessel) {
    const frac = (pet.waterPct / 100) * 0.45;
    cgProp = vessel.x0 + vessel.length * (1 - frac);
    if (cfg.propulsionMode === 'vinegar') {
      massProp = pet.vinegarML + pet.bakingSodaG;
    } else {
      const wMass = pet.volumeL * 1000 * (pet.waterPct / 100);
      const airMass = pet.volumeL * (1 - pet.waterPct / 100) * 1.225 * (1 + pet.pressurePSI / 14.696);
      massProp = wMass + airMass;
    }
  }

  let CN_total = 0, cnMoment = 0;
  let totalMassDry = 0, momentDry = 0;
  for (const p of parts) {
    totalMassDry += p.mass; momentDry += p.mass * p.cg;
    CN_total += p.cn; cnMoment += p.cn * p.cp;
  }
  CN_total = Math.max(0.5, CN_total);
  const cp = cnMoment / CN_total;
  const cgDry = momentDry / Math.max(0.1, totalMassDry);
  const totalMassWet = totalMassDry + massProp;
  const cgWet = (momentDry + massProp * cgProp) / Math.max(0.1, totalMassWet);

  const cgRef = isLiquid ? cgDry : cgWet;
  const stabilityWet = (cp - cgWet) / D;
  const stabilityDry = (cp - cgDry) / D;
  const stabilityRef = (cp - cgRef) / D;

  // Drag: base drag (lower with a boattail), nose shape, fins, lugs and attached parts.
  const nose = getNoseCone(cfg);
  const last = layout.items[layout.items.length - 1]?.comp;
  const hasBoattail = last?.type === 'transition' && last.aftDiameter < (layout.items[layout.items.length - 1].foreD);
  const finMult = (SURFACE_FINISH[cfg.finish] || SURFACE_FINISH.regular).cdMult;
  const noseCd = nose ? (NOSE_CD[nose.profile] ?? 0.12) : 0.2;
  const cdBase = ((hasBoattail ? 0.21 : 0.30) + noseCd + cdExtra) * finMult;

  state.aeroMetrics = {
    layout, totalLength, D, R, finGeom: finGeom || analyzeFinGeometry({ mode: 'trapezoidal', rootChord: 1, tipChord: 1, span: 0.5, sweep: 0 }),
    finsets, parts, motor,
    totalMassWet, totalMassDry, massProp,
    cgWet, cgDry, cgRef, cp,
    CN_total, stabilityWet, stabilityDry, stabilityRef, cdBase,
  };
  return state.aeroMetrics;
}
