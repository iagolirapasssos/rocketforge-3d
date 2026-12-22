/**
 * Constrói o modelo 3D do foguete a partir de state.config.
 */
import { state } from '../core/state.js';
import { MOTORS } from '../data/motors.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';
import { gfx } from './context.js';
import { makePBRMaterial } from './materials.js';

export function rebuildRocketMesh() {
  computeRocketPhysics();
  while (gfx.rocketInnerGroup.children.length > 0) {
    const obj = gfx.rocketInnerGroup.children.pop();
    if (obj.geometry) obj.geometry.dispose();
  }

  const isLiquid = state.config.propulsionMode !== 'solid';
  const nose = state.config.nose, body = state.config.body, bt = state.config.boattail;
  const fins = state.config.fins, ufins = state.config.upperfins;
  const motor = MOTORS[state.config.motor.id], chute = state.config.chute;

  const R = (body.diameter / 100) / 2;
  const Ln = nose.length / 100;
  const Lb = body.length / 100;
  const Lbt = bt.enabled ? bt.length / 100 : 0;
  const Ltotal = Ln + Lb + Lbt;

  // 1. NARIZ
  const pts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32, x = t * Ln;
    let r = R * t;
    if (nose.profile === 'ellipsoid') r = R * Math.sqrt(Math.max(0, 2 * t - t * t));
    else if (nose.profile === 'parabolic') r = R * (2 * t - t * t);
    else if (nose.profile === 'vonkarman') {
      const th = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * t)));
      r = (R / Math.sqrt(Math.PI)) * Math.sqrt(Math.max(0, th - Math.sin(2 * th) / 2));
    } else if (nose.profile === 'ogive') {
      const rho = (R * R + Ln * Ln) / (2 * R);
      r = Math.sqrt(Math.max(0, rho * rho - Math.pow(Ln - x, 2))) + R - rho;
    }
    pts.push(new THREE.Vector2(Math.max(0.0005, r), Ltotal - x));
  }
  const noseMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), makePBRMaterial('nose', nose.material, nose.color, nose.texture));
  noseMesh.name = 'part_nose';
  gfx.rocketInnerGroup.add(noseMesh);

  // 2. FUSELAGEM OU GARRAFA COCA-COLA 2L REFPET
  gfx.waterMesh = null;
  if (isLiquid && body.isRefPET) {
    // Perfil fiel Coca-Cola 2L Retornável RefPET (cintura contour + frisos)
    const petPts = [
      new THREE.Vector2(R * 0.94, Lbt),
      new THREE.Vector2(R * 1.00, Lbt + Lb * 0.14),
      new THREE.Vector2(R * 0.99, Lbt + Lb * 0.36),
      new THREE.Vector2(R * 0.88, Lbt + Lb * 0.56),
      new THREE.Vector2(R * 0.96, Lbt + Lb * 0.78),
      new THREE.Vector2(R * 1.00, Lbt + Lb * 0.92),
      new THREE.Vector2(R * 1.00, Lbt + Lb)
    ];
    const petMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(body.color),
      roughness: 0.08, metalness: 0.04, clearcoat: 1.0,
      transparent: true, opacity: state.xrayMode && state.currentMode === 'editor' ? 0.2 : 0.42,
      depthWrite: false, side: THREE.DoubleSide
    });
    const petMesh = new THREE.Mesh(new THREE.LatheGeometry(petPts, 48), petMat);
    petMesh.name = 'part_body';
    gfx.rocketInnerGroup.add(petMesh);

    // Faixa vermelha característica da garrafa retornável
    const labelGeo = new THREE.CylinderGeometry(R * 0.975, R * 0.925, Lb * 0.23, 40, 1, true);
    labelGeo.translate(0, Lbt + Lb * 0.70, 0);
    gfx.rocketInnerGroup.add(new THREE.Mesh(labelGeo, new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.22, clearcoat: 0.7, side: THREE.DoubleSide })));
  } else {
    const bodyGeo = new THREE.CylinderGeometry(R, R, Lb, 40, 1, false);
    bodyGeo.translate(0, Lbt + Lb / 2, 0);
    const bodyMesh = new THREE.Mesh(bodyGeo, makePBRMaterial('body', body.material, body.color, body.texture, state.xrayMode && state.currentMode === 'editor'));
    bodyMesh.name = 'part_body';
    gfx.rocketInnerGroup.add(bodyMesh);
  }

  // Líquido interno animado
  if (isLiquid) {
    const wH = Math.max(0.015, Lb * (state.config.pet.waterPct / 100) * 0.88);
    const wGeo = new THREE.CylinderGeometry(R * 0.86, R * 0.84, wH, 32);
    wGeo.translate(0, wH / 2, 0);
    const wCol = state.config.propulsionMode === 'vinegar' ? 0xfef08a : 0x38bdf8;
    gfx.waterMesh = new THREE.Mesh(wGeo, new THREE.MeshPhysicalMaterial({ color: wCol, transparent: true, opacity: 0.65, roughness: 0.1 }));
    gfx.waterMesh.position.y = Lbt;
    gfx.rocketInnerGroup.add(gfx.waterMesh);
  }

  // 3. BOAT-TAIL / GARGALO
  if (bt.enabled) {
    const btGeo = new THREE.CylinderGeometry(R * 0.94, (bt.rearDia / 100) / 2, Lbt, 36);
    btGeo.translate(0, Lbt / 2, 0);
    gfx.rocketInnerGroup.add(new THREE.Mesh(btGeo, makePBRMaterial('boattail', bt.material, bt.color, 'none')));
  }

  // Bocal metálico
  const mRad = isLiquid ? Math.max(0.008, (state.config.pet.nozzleMm / 1000) / 2) : Math.min(R * 0.8, (motor.diameter / 100) / 2);
  const nozMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(mRad * 0.85, mRad * 1.05, 0.022, 24),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.25 })
  );
  nozMesh.position.y = -0.008;
  gfx.rocketInnerGroup.add(nozMesh);

  // 4. CONSTRUTOR DE ALETAS (Principais + Superiores com rotação 0-360°)
  function addFinGroup(fObj, geomData, yBottom, partKey) {
    const thick = Math.max(0.001, fObj.thickness / 1000);
    const rootLenM = geomData.rootChord / 100;
    const shape = new THREE.Shape();
    geomData.pts.forEach((pt, idx) => {
      const sx = pt[1] / 100;
      const sy = rootLenM - (pt[0] / 100);
      if (idx === 0) shape.moveTo(sx, sy); else shape.lineTo(sx, sy);
    });
    shape.closePath();

    const fGeo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.2, bevelSize: thick * 0.2, bevelSegments: 2 });
    fGeo.translate(0, 0, -thick / 2);
    const fMat = makePBRMaterial(partKey, fObj.material, fObj.color, fObj.texture || 'none');
    const rotOffset = ((fObj.rotationDeg || 0) * Math.PI) / 180;

    for (let i = 0; i < fObj.count; i++) {
      const holder = new THREE.Group();
      const mesh = new THREE.Mesh(fGeo, fMat);
      mesh.position.set(R * 0.96, yBottom, 0);
      if (i === 0 && partKey === 'fins') mesh.name = 'part_fin_single';
      holder.add(mesh);
      holder.rotation.y = rotOffset + (i / fObj.count) * Math.PI * 2;
      gfx.rocketInnerGroup.add(holder);
    }
  }

  addFinGroup(fins, state.aeroMetrics.finGeom, Lbt + fins.posFromBase / 100, 'fins');
  if (ufins.enabled && state.aeroMetrics.ufinGeom) {
    const yUfinBottom = Ltotal - (ufins.posFromTip + state.aeroMetrics.ufinGeom.rootChord) / 100;
    addFinGroup(ufins, state.aeroMetrics.ufinGeom, yUfinBottom, 'upperfins');
  }

  // Guia de Lançamento (Launch Lug)
  if (chute.launchLug) {
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7 }));
    lug.position.set(0, Lbt + Lb * 0.45, R + 0.005);
    gfx.rocketInnerGroup.add(lug);
  }

  // Chama / Jato
  const fGeo = new THREE.ConeGeometry(mRad * (isLiquid ? 1.15 : 0.95), isLiquid ? 0.35 : 0.24, 16);
  fGeo.rotateX(Math.PI);
  gfx.flameMesh = new THREE.Mesh(fGeo, new THREE.MeshBasicMaterial({ color: isLiquid ? 0xbae6fd : 0xff7b00, transparent: true, opacity: 0.85 }));
  gfx.flameMesh.position.y = -0.18;
  gfx.flameMesh.visible = false;
  gfx.rocketInnerGroup.add(gfx.flameMesh);

  // Paraquedas 3D
  gfx.parachuteMesh = new THREE.Group();
  const cRad = Math.max(0.15, (chute.diameter / 100) / 2);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(cRad, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: new THREE.Color(chute.color), side: THREE.DoubleSide, roughness: 0.7 }));
  canopy.position.y = Ltotal + cRad * 1.4;
  gfx.parachuteMesh.add(canopy);
  gfx.parachuteMesh.visible = false;
  gfx.rocketInnerGroup.add(gfx.parachuteMesh);

  // Marcadores CG / CP (CG acima do CP quando estável)
  const cgY = Ltotal - state.aeroMetrics.cgRef / 100;
  const cpY = Ltotal - state.aeroMetrics.cp / 100;
  gfx.cgMarker.position.set(R + 0.06, cgY, 0);
  gfx.cpMarker.position.set(R + 0.06, cpY, 0);
  gfx.cgMarker.visible = state.showCGCP && state.currentMode === 'editor';
  gfx.cpMarker.visible = state.showCGCP && state.currentMode === 'editor';

  if (gfx.padRodMesh) {
    const rodLen = state.config.env.rodLength;
    const rodRad = ((90 - state.config.env.elevationAngle) * Math.PI) / 180;
    gfx.padRodMesh.scale.set(1, rodLen, 1);
    gfx.padRodMesh.position.set(Math.sin(rodRad) * rodLen / 2, 0.12 + Math.cos(rodRad) * rodLen / 2, 0);
    gfx.padRodMesh.rotation.z = -rodRad;
  }

  if (state.currentMode === 'editor') {
    gfx.rocketGroup.position.set(0, 0, 0);
    gfx.rocketGroup.rotation.set(0, 0, 0);
    gfx.controls.target.set(0, Ltotal * 0.5, 0);
  }
}
