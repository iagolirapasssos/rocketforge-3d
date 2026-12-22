/**
 * Massas, CG, CP (método de Barrowman), estabilidade e coeficiente de arrasto do foguete.
 */
import { state } from '../core/state.js';
import { MATERIALS, SURFACE_FINISH } from '../data/materials.js';
import { MOTORS } from '../data/motors.js';
import { analyzeFinGeometry } from './fin-geometry.js';
import { computeVinegarChemistry } from './propellant-chemistry.js';

export function computeRocketPhysics() {
  const isLiquid = state.config.propulsionMode !== 'solid';
  const nose = state.config.nose, body = state.config.body, bt = state.config.boattail;
  const fins = state.config.fins, ufins = state.config.upperfins;
  const motor = MOTORS[state.config.motor.id], pet = state.config.pet;
  const chute = state.config.chute, payload = state.config.payload;

  if (state.config.propulsionMode === 'vinegar') {
    const chem = computeVinegarChemistry();
    pet.pressurePSI = Math.round(chem.psi);
    pet.waterPct = Math.round(chem.waterPct);
  }

  const D = body.diameter, R = D / 2;
  const Ln = nose.length, Lb = body.length;
  const Lbt = bt.enabled ? bt.length : 0;
  const totalLength = Ln + Lb + Lbt;

  const matNose = MATERIALS[nose.material] || MATERIALS.glossy;
  const matBody = MATERIALS[body.material] || MATERIALS.kraft;
  const matFins = MATERIALS[fins.material] || MATERIALS.carbon;

  // Massas (g) e CGs (cm a partir da ponta do nariz)
  const areaNose = Math.PI * R * Math.hypot(R, Ln) * (nose.profile === 'conical' ? 1.0 : 1.12);
  const massNose = Math.max(4, areaNose * (nose.wallThickness / 10) * matNose.density);
  const cgNose = Ln * 0.62;

  const massBallast = Math.max(0, nose.ballast || 0);
  const cgBallast = Ln * 0.20;

  const massBody = isLiquid
    ? Math.max(30, pet.dryMassG * (body.isRefPET ? 1.0 : Math.max(0.5, pet.volumeL / 2.0)))
    : Math.max(6, (2 * Math.PI * R * Lb) * (body.wallThickness / 10) * matBody.density);
  const cgBody = Ln + Lb * (body.isRefPET ? 0.54 : 0.50);

  const massBt = bt.enabled ? Math.max(4, (Math.PI * (R + bt.rearDia / 2) * Lbt) * 0.12) : 0;
  const cgBt = Ln + Lb + Lbt * 0.48;

  const finGeom = analyzeFinGeometry(fins);
  const massFins = Math.max(2, fins.count * finGeom.area * (fins.thickness / 10) * matFins.density);
  const xfLeading = Ln + Lb - fins.posFromBase - finGeom.rootChord;
  const cgFins = xfLeading + finGeom.cx;

  let ufinGeom = null, massUFins = 0, cgUFins = 0, CN_ufins = 0, X_ufins = 0;
  if (ufins.enabled) {
    ufinGeom = analyzeFinGeometry(ufins);
    massUFins = Math.max(1, ufins.count * ufinGeom.area * (ufins.thickness / 10) * (MATERIALS[ufins.material]?.density || 1.2));
    cgUFins = ufins.posFromTip + ufinGeom.cx;
    const Su = ufinGeom.span;
    const Kfb_u = 1 + R / (Su + R);
    const midU = Math.hypot(Su, Math.max(0, ufinGeom.cx - ufinGeom.rootChord * 0.5));
    CN_ufins = Kfb_u * (4 * ufins.count * Math.pow(Su / D, 2)) / (1 + Math.sqrt(1 + Math.pow(midU / ufinGeom.mac, 2)));
    X_ufins = ufins.posFromTip + ufinGeom.xcpLocal;
  }

  const chuteArea = Math.PI * Math.pow(chute.diameter / 2, 2);
  const massChute = chute.enabled ? Math.max(4, chuteArea * 0.0045 + 3) : 0;
  const cgChute = Ln + Math.min(Lb * 0.28, 12);

  const massPayload = payload.mass || 0;
  const cgPayload = Math.min(totalLength - 2, Math.max(2, payload.posFromTip));

  let massProp = 0, massMotorDry = 0, cgMotor = Ln + Lb * 0.78;
  if (state.config.propulsionMode === 'solid') {
    massProp = motor.propMass;
    massMotorDry = motor.totalMass - motor.propMass;
    cgMotor = Ln + Lb - motor.length * 0.5;
  } else if (state.config.propulsionMode === 'vinegar') {
    massProp = pet.vinegarML + pet.bakingSodaG;
    cgMotor = Ln + Lb * (1 - (pet.waterPct / 100) * 0.45);
  } else {
    const wMass = pet.volumeL * 1000 * (pet.waterPct / 100);
    const airMass = pet.volumeL * (1 - pet.waterPct / 100) * 1.225 * (1 + pet.pressurePSI / 14.696);
    massProp = wMass + airMass;
    cgMotor = Ln + Lb * (1 - (pet.waterPct / 100) * 0.45);
  }

  // Barrowman CP
  const CN_nose = 2.0;
  const noseFactor = { conical: 0.666, ogive: 0.466, ellipsoid: 0.333, parabolic: 0.500, vonkarman: 0.480 }[nose.profile] || 0.466;
  const X_nose = Ln * noseFactor;

  let CN_bt = 0, X_bt = Ln + Lb;
  if (bt.enabled && bt.rearDia < D) {
    const ratio = bt.rearDia / D;
    CN_bt = 2 * (ratio * ratio - 1);
    const inv = D / bt.rearDia;
    X_bt = Ln + Lb + (Lbt / 3) * (1 + (1 - inv) / (1 - inv * inv));
    if (!isFinite(X_bt)) X_bt = Ln + Lb + Lbt * 0.5;
  }

  const S = finGeom.span;
  const K_fb = 1 + R / (S + R);
  const midChordLen = Math.hypot(S, Math.max(0, finGeom.cx - finGeom.rootChord * 0.5));
  const CN_fins = K_fb * (4 * fins.count * Math.pow(S / D, 2)) / (1 + Math.sqrt(1 + Math.pow(midChordLen / finGeom.mac, 2)));
  const X_fins = xfLeading + finGeom.xcpLocal;

  const CN_total = Math.max(0.5, CN_nose + CN_bt + CN_fins + CN_ufins);
  const cp = (CN_nose * X_nose + CN_bt * X_bt + CN_fins * X_fins + CN_ufins * X_ufins) / CN_total;

  const parts = [
    { name: 'Nariz (Coifa)', mass: massNose, cg: cgNose, cn: CN_nose, cp: X_nose },
    { name: 'Lastro no Nariz', mass: massBallast, cg: cgBallast, cn: 0, cp: 0 },
    { name: body.isRefPET ? 'Garrafa Coca-Cola 2L RefPET' : 'Fuselagem', mass: massBody, cg: cgBody, cn: 0, cp: 0 },
    { name: 'Aletas Principais', mass: massFins, cg: cgFins, cn: CN_fins, cp: X_fins }
  ];
  if (bt.enabled) parts.push({ name: 'Boat-Tail / Gargalo', mass: massBt, cg: cgBt, cn: CN_bt, cp: X_bt });
  if (ufins.enabled) parts.push({ name: 'Aletas Superiores (Canards)', mass: massUFins, cg: cgUFins, cn: CN_ufins, cp: X_ufins });
  if (chute.enabled) parts.push({ name: 'Paraquedas', mass: massChute, cg: cgChute, cn: 0, cp: 0 });
  if (massPayload > 0) parts.push({ name: 'Carga Útil', mass: massPayload, cg: cgPayload, cn: 0, cp: 0 });
  if (massMotorDry > 0) parts.push({ name: `Carcaça Motor ${motor.name}`, mass: massMotorDry, cg: cgMotor, cn: 0, cp: 0 });

  let totalMassDry = 0, momentDry = 0;
  parts.forEach(p => { totalMassDry += p.mass; momentDry += p.mass * p.cg; });
  const cgDry = momentDry / Math.max(0.1, totalMassDry);

  const totalMassWet = totalMassDry + massProp;
  const cgWet = (momentDry + massProp * cgMotor) / Math.max(0.1, totalMassWet);

  const cgRef = isLiquid ? cgDry : cgWet;
  const stabilityWet = (cp - cgWet) / D;
  const stabilityDry = (cp - cgDry) / D;
  const stabilityRef = (cp - cgRef) / D;

  const finMult = (SURFACE_FINISH[state.config.finish] || SURFACE_FINISH.regular).cdMult;
  const noseCd = nose.profile === 'vonkarman' ? 0.05 : (nose.profile === 'ogive' ? 0.07 : 0.12);
  const baseCd = (bt.enabled ? 0.21 : 0.30) + noseCd + (fins.count * 0.012) + (ufins.enabled ? 0.035 : 0) + (chute.launchLug ? 0.012 : 0);
  const cdBase = baseCd * finMult;

  state.aeroMetrics = {
    totalLength, D, R, finGeom, ufinGeom, parts,
    totalMassWet, totalMassDry, massProp,
    cgWet, cgDry, cgRef, cp,
    CN_total, stabilityWet, stabilityDry, stabilityRef, cdBase
  };
  return state.aeroMetrics;
}
