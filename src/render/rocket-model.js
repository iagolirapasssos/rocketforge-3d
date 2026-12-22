/**
 * Builds the 3D model of the rocket from state.config.
 * The rocket stands on its tail: y = 0 is the aft end, y = total length is the nose tip (meters).
 * Every mesh carries userData.compId so exporters can pick single components.
 */
import { state } from '../core/state.js';
import { customExtent, customScaleCm, findMotorMount, findPressureVessel, getRecovery } from '../core/components.js';
import { noseRadiusAt, transitionRadiusAt } from '../core/shapes.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';
import { analyzeFinGeometry } from '../physics/fin-geometry.js';
import { gfx } from './context.js';
import { makePBRMaterial } from './materials.js';
import { applyRenderLook } from './photo-mode.js';

const M = 1 / 100; // cm -> m

function disposeGroup(group) {
  while (group.children.length > 0) {
    const obj = group.children.pop();
    obj.traverse?.(o => {
      // Imported asset geometries are shared and must survive rebuilds.
      if (o.geometry && !o.userData?.sharedGeometry) o.geometry.dispose();
    });
  }
}

function tag(mesh, compId, extra = {}) {
  mesh.userData = { ...mesh.userData, compId, ...extra };
  return mesh;
}

export function rebuildRocketMesh() {
  computeRocketPhysics();
  disposeGroup(gfx.rocketInnerGroup);

  const cfg = state.config;
  const a = state.aeroMetrics;
  const layout = a.layout;
  const isLiquid = cfg.propulsionMode !== 'solid';
  const cutaway = state.xrayMode && state.currentMode === 'editor';
  const Ltotal = a.totalLength * M;
  const yOf = (xCm) => Ltotal - xCm * M; // axial position from the tip -> world y
  const group = gfx.rocketInnerGroup;

  for (const it of layout.items) {
    const c = it.comp;
    const yFore = yOf(it.x0), yAft = yOf(it.x0 + it.length);
    const r1 = it.foreD / 2 * M, r2 = it.aftD / 2 * M, L = it.length * M;

    if (c.type === 'nosecone') {
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32;
        pts.push(new THREE.Vector2(Math.max(0.0005, noseRadiusAt(c.profile, t, r2, L)), yFore - t * L));
      }
      group.add(tag(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), makePBRMaterial(c.id, c.material, c.color, c.texture, cutaway, { u: Math.PI * it.aftD, v: it.length })), c.id));
    } else if (c.type === 'bodytube') {
      if (c.style === 'refpet') {
        // Coca-Cola 2 L returnable RefPET bottle profile (waist + ribs)
        const R = r1, Lb = L, y0 = yAft;
        const petPts = [
          [0.94, 0], [1.00, 0.14], [0.99, 0.36], [0.88, 0.56], [0.96, 0.78], [1.00, 0.92], [1.00, 1],
        ].map(([k, f]) => new THREE.Vector2(R * k, y0 + Lb * f));
        const petMat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(c.color), roughness: 0.08, metalness: 0.04, clearcoat: 1.0,
          transparent: true, opacity: cutaway ? 0.2 : 0.42, depthWrite: false, side: THREE.DoubleSide,
        });
        group.add(tag(new THREE.Mesh(new THREE.LatheGeometry(petPts, 48), petMat), c.id));
        // Red label band of the returnable bottle
        const labelGeo = new THREE.CylinderGeometry(R * 0.975, R * 0.925, Lb * 0.23, 40, 1, true);
        labelGeo.translate(0, y0 + Lb * 0.70, 0);
        group.add(tag(new THREE.Mesh(labelGeo, new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.22, clearcoat: 0.7, side: THREE.DoubleSide })), c.id, { decoration: true }));
      } else {
        const geo = new THREE.CylinderGeometry(r1, r1, L, 40, 1, false);
        geo.translate(0, yAft + L / 2, 0);
        group.add(tag(new THREE.Mesh(geo, makePBRMaterial(c.id, c.material, c.color, c.texture, cutaway, { u: Math.PI * it.foreD, v: it.length })), c.id));
      }
    } else if (c.type === 'transition') {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        pts.push(new THREE.Vector2(Math.max(0.0005, transitionRadiusAt(c.shape, t, r1, r2)), yFore - t * L));
      }
      group.add(tag(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), makePBRMaterial(c.id, c.material, c.color, c.texture, cutaway, { u: Math.PI * Math.max(it.foreD, it.aftD), v: it.length })), c.id));
    }

    for (const ch of it.children) addChildMesh(ch, yOf, group, cutaway);
  }

  // Water / vinegar inside the pressure vessel
  gfx.waterMesh = null;
  if (isLiquid) {
    const vessel = findPressureVessel(layout);
    if (vessel) {
      const R = vessel.foreD / 2 * M, Lv = vessel.length * M;
      const wH = Math.max(0.015, Lv * (cfg.pet.waterPct / 100) * 0.88);
      const wGeo = new THREE.CylinderGeometry(R * 0.86, R * 0.84, wH, 32);
      wGeo.translate(0, wH / 2, 0);
      const wCol = cfg.propulsionMode === 'vinegar' ? 0xfef08a : 0x38bdf8;
      gfx.waterMesh = new THREE.Mesh(wGeo, new THREE.MeshPhysicalMaterial({ color: wCol, transparent: true, opacity: 0.65, roughness: 0.1 }));
      gfx.waterMesh.position.y = yOf(vessel.x0 + vessel.length);
      gfx.waterMesh.userData = { noExport: true };
      group.add(gfx.waterMesh);
    }
  }

  // Motor (visible in X-ray) and nozzle
  const mount = findMotorMount(layout);
  const yTail = yOf(layout.totalLength);
  let mRad;
  if (isLiquid) {
    mRad = Math.max(0.008, (cfg.pet.nozzleMm / 1000) / 2);
  } else {
    const motor = a.motor;
    mRad = Math.min(a.R * M * 0.8, motor.diameter / 2 * M);
    const aft = mount.x0 + mount.length + (cfg.motor.overhang || 0);
    const motorGeo = new THREE.CylinderGeometry(mRad, mRad, motor.length * M, 24);
    motorGeo.translate(0, yOf(aft) + motor.length * M / 2, 0);
    const motorMesh = new THREE.Mesh(motorGeo, new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6, transparent: !cutaway, opacity: cutaway ? 1 : 0 }));
    motorMesh.visible = cutaway;
    group.add(tag(motorMesh, 'motor', { noExport: true }));
  }
  const nozMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(mRad * 0.85, mRad * 1.05, 0.022, 24),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.25 }),
  );
  nozMesh.position.y = yTail - 0.008;
  nozMesh.userData = { noExport: true };
  group.add(nozMesh);

  // Exhaust flame / water jet
  const fGeo = new THREE.ConeGeometry(mRad * (isLiquid ? 1.15 : 0.95), isLiquid ? 0.35 : 0.24, 16);
  fGeo.rotateX(Math.PI);
  gfx.flameMesh = new THREE.Mesh(fGeo, new THREE.MeshBasicMaterial({ color: isLiquid ? 0xbae6fd : 0xff7b00, transparent: true, opacity: 0.85 }));
  gfx.flameMesh.position.y = yTail - 0.18;
  gfx.flameMesh.visible = false;
  gfx.flameMesh.userData = { noExport: true };
  group.add(gfx.flameMesh);

  // Deployed parachute canopy (shown during the simulation)
  const chute = getRecovery(cfg);
  gfx.parachuteMesh = new THREE.Group();
  gfx.parachuteMesh.userData = { noExport: true };
  if (chute) {
    const cRad = Math.max(0.15, (chute.diameter / 100) / 2);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(cRad, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(chute.color), side: THREE.DoubleSide, roughness: 0.7 }),
    );
    canopy.position.y = Ltotal + cRad * 1.4;
    gfx.parachuteMesh.add(canopy);
  }
  gfx.parachuteMesh.visible = false;
  group.add(gfx.parachuteMesh);

  // CG / CP markers (CG above CP when stable)
  gfx.cgMarker.position.set(a.R * M + 0.06, yOf(a.cgRef), 0);
  gfx.cpMarker.position.set(a.R * M + 0.06, yOf(a.cp), 0);
  gfx.cgMarker.visible = state.showCGCP && state.currentMode === 'editor';
  gfx.cpMarker.visible = state.showCGCP && state.currentMode === 'editor';

  if (gfx.padRodMesh) {
    const rodLen = cfg.env.rodLength;
    const rodRad = ((90 - cfg.env.elevationAngle) * Math.PI) / 180;
    gfx.padRodMesh.scale.set(1, rodLen, 1);
    gfx.padRodMesh.position.set(Math.sin(rodRad) * rodLen / 2, 0.12 + Math.cos(rodRad) * rodLen / 2, 0);
    gfx.padRodMesh.rotation.z = -rodRad;
  }

  if (state.currentMode === 'editor') {
    gfx.rocketGroup.position.set(0, 0, 0);
    gfx.rocketGroup.rotation.set(0, 0, 0);
    gfx.controls.target.set(0, Ltotal * 0.5, 0);
  }
  applyRenderLook();
  highlightSelection();
}

/** Builds the mesh(es) of a child component (fins, lugs, masses, parachutes, imported parts). */
function addChildMesh(ch, yOf, group, cutaway) {
  const k = ch.comp;
  const parentR = ch.parentR * M;
  const yTop = yOf(ch.x0), yBot = yOf(ch.x0 + ch.length);

  if (k.type === 'finset') {
    const geom = analyzeFinGeometry(k);
    const thick = Math.max(0.001, k.thickness / 1000);
    const rootLenM = geom.rootChord * M;
    const shape = new THREE.Shape();
    geom.pts.forEach((pt, idx) => {
      const sx = pt[1] * M;
      const sy = rootLenM - pt[0] * M;
      if (idx === 0) shape.moveTo(sx, sy); else shape.lineTo(sx, sy);
    });
    shape.closePath();
    const fGeo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.2, bevelSize: thick * 0.2, bevelSegments: 2 });
    fGeo.translate(0, 0, -thick / 2);
    const fMat = makePBRMaterial(k.id, k.material, k.color, k.texture || 'auto', false, { perMeter: true });
    const rotOffset = ((k.rotationDeg || 0) * Math.PI) / 180;
    const yRootTrailing = yOf(ch.x0 + geom.rootChord);
    for (let i = 0; i < k.count; i++) {
      const holder = new THREE.Group();
      const mesh = new THREE.Mesh(fGeo, fMat);
      mesh.position.set(parentR * 0.96, yRootTrailing, 0);
      tag(mesh, k.id, { finIndex: i, sharedGeometry: i > 0 });
      holder.add(mesh);
      holder.rotation.y = rotOffset + (i / k.count) * Math.PI * 2;
      group.add(holder);
    }
  } else if (k.type === 'launchlug') {
    const r = Math.max(0.002, k.diameter / 2 * M);
    const geo = new THREE.CylinderGeometry(r, r, ch.length * M, 12, 1, true);
    const lug = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#94a3b8'), metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
    const ang = ((k.angleDeg || 0) * Math.PI) / 180;
    lug.position.set(Math.cos(ang) * (parentR + r), (yTop + yBot) / 2, Math.sin(ang) * (parentR + r));
    group.add(tag(lug, k.id));
  } else if (k.type === 'innertube') {
    const r = k.diameter / 2 * M;
    const geo = new THREE.CylinderGeometry(r, r, ch.length * M, 24, 1, true);
    geo.translate(0, (yTop + yBot) / 2, 0);
    const tube = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#d6b98c'), roughness: 0.8, side: THREE.DoubleSide }));
    tube.visible = cutaway;
    group.add(tag(tube, k.id, { internal: true }));
  } else if (k.type === 'mass' || (k.type === 'parachute' && k.enabled !== false)) {
    // Internal parts: drawn as translucent blocks, visible in X-ray mode.
    const r = parentR * 0.7;
    const geo = new THREE.CylinderGeometry(r, r, Math.max(0.005, ch.length * M), 20);
    geo.translate(0, (yTop + yBot) / 2, 0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#14b8a6'), transparent: true, opacity: 0.55, roughness: 0.7 }));
    mesh.visible = cutaway;
    group.add(tag(mesh, k.id, { internal: true, noExport: true }));
  } else if (k.type === 'custom') {
    const asset = state.assets[k.assetId];
    let mesh;
    const mat = makePBRMaterial(k.id, k.material || 'pla', k.color || '#a855f7', 'plain');
    if (asset?.geometry) {
      mesh = new THREE.Mesh(asset.geometry, mat);
      mesh.userData.sharedGeometry = true;
      const s = customScaleCm(k, asset) * M;
      mesh.scale.set(s, s, s);
    } else {
      // Placeholder until the 3D file is loaded again.
      mesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: 0xa855f7, wireframe: true }));
    }
    const deg = Math.PI / 180;
    mesh.rotation.set((k.rotX || 0) * deg, (k.rotY || 0) * deg, (k.rotZ || 0) * deg);
    // Surface parts sit on the body: their inner face touches the tube.
    const halfRadial = asset?.size ? customExtent(k, asset)[0] / 2 * M : 0.01;
    const radial = k.radial === 'axis' ? (k.radialOffset || 0) * M : parentR + halfRadial + (k.radialOffset || 0) * M;
    mesh.position.set(radial, (yTop + yBot) / 2, 0);
    const holder = new THREE.Group();
    holder.rotation.y = (k.angleDeg || 0) * deg;
    holder.add(tag(mesh, k.id));
    group.add(holder);
  }
}

/** Gives the selected component a subtle glow so it is easy to find in the 3D view. */
export function highlightSelection() {
  if (!gfx.rocketInnerGroup) return;
  gfx.rocketInnerGroup.traverse(o => {
    if (!o.isMesh || !o.material || !('emissive' in o.material)) return;
    const selected = o.userData?.compId && o.userData.compId === state.selectedComp && state.currentMode === 'editor' && !state.photoMode;
    o.material.emissive?.setHex(selected ? 0x0c4a6e : 0x000000);
  });
}
