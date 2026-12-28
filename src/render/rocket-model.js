/**
 * Builds the 3D model of the rocket from state.config.
 * The rocket stands on its tail: y = 0 is the aft end, y = total length is the nose tip (meters).
 * Every mesh carries userData.compId so exporters can pick single components.
 * Parts nest like in OpenRocket: body parts hold attached and internal parts, inner tubes and
 * couplers hold more parts, and pod sets / boosters hold their own body stack, drawn once per pod.
 */
import { state } from '../core/state.js';
import { clusterOffsets, customExtent, customScaleCm, findMotorMount, findPressureVessel, getRecovery } from '../core/components.js';
import { isAsBuilt } from '../core/bench-parts.js';
import { defaultShapeParameter, noseRadiusAt, rootLineOf, transitionRadiusAt } from '../core/shapes.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';
import { analyzeFinGeometry } from '../physics/fin-geometry.js';
import { gfx } from './context.js';
import { makePBRMaterial } from './materials.js';
import { applyRenderLook } from './photo-mode.js';
import { buildBand, buildFin, buildGuide, buildLiquid, buildPiece, buildWeight } from './kit-models.js';
import { getItem } from '../workshop/catalog.js';

const M = 1 / 100; // cm -> m
const DEG = Math.PI / 180;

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

/** A hollow ring (tube wall) between radii ri and ro, from yBot to yTop. */
function ringGeometry(ri, ro, yBot, yTop, seg = 28) {
  const pts = [[ri, yBot], [ro, yBot], [ro, yTop], [ri, yTop], [ri, yBot]].map(([r, y]) => new THREE.Vector2(Math.max(0.0002, r), y));
  return new THREE.LatheGeometry(pts, seg);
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
  const mountsByComp = new Map((a.mounts || []).map(m => [m.comp, m]));
  const ctx = { yOf, cutaway, mountsByComp, cfg };

  buildStack(layout.items, group, ctx);

  // Water / vinegar inside the pressure vessel
  gfx.waterMesh = null;
  if (isLiquid) {
    const vessel = findPressureVessel(layout);
    const kitPiece = vessel?.comp.kit && kitPieces(layout.items).has(vessel.comp.kit.pid) ? layout.items.find(i => i.comp.kit?.pid === vessel.comp.kit.pid && i.comp.kit.own) : null;
    if (kitPiece) {
      const { kit } = kitPiece.comp, L = kit.piece.y1 - kit.piece.y0;
      const full = Math.min(0.97, (cfg.pet.waterPct / 100) * cfg.pet.volumeL / getItem(kit.piece.item).vol);
      // The group starts at the mouth, so the liquid level drops toward it while it is used up.
      const liquid = buildLiquid(kit.piece, full, cfg.propulsionMode);
      liquid.scale.setScalar(M);
      liquid.position.y = L / 2 * M;
      gfx.waterMesh = new THREE.Group();
      gfx.waterMesh.add(liquid);
      gfx.waterMesh.position.y = yOf(kitPiece.x0 - kit.from + L);
      gfx.waterMesh.traverse(o => { o.userData.noExport = true; });
      group.add(gfx.waterMesh);
    } else if (vessel) {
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

  // Nozzle and exhaust at the tail of the main motor
  const mount = findMotorMount(layout);
  const yTail = yOf(layout.totalLength);
  let mRad;
  if (isLiquid) {
    mRad = Math.max(0.008, (cfg.pet.nozzleMm / 1000) / 2);
  } else {
    mRad = Math.min(a.R * M * 0.8, (a.motor?.diameter || mount.diameter * 0.6) / 2 * M);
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
    const size = chute.type === 'streamer' ? Math.max(chute.stripLength, chute.stripWidth) / 2 : chute.diameter;
    const cRad = Math.max(0.15, (size / 100) / 2);
    const canopy = new THREE.Mesh(
      chute.type === 'streamer'
        ? new THREE.PlaneGeometry((chute.stripWidth || 5) * M * 2, Math.max(0.3, chute.stripLength * M))
        : new THREE.SphereGeometry(cRad, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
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

/** Draws a stack of body parts (the rocket, or one pod) and everything attached to them. */
function buildStack(items, group, ctx) {
  const real = kitPieces(items);
  for (const it of items) {
    const kit = it.comp.kit;
    if (kit?.stub && it.length < 0.1) { /* an open front: nothing to draw */ }
    else if (kit && real.has(kit.pid)) { if (kit.own) buildKitPiece(it, group, ctx); drawMotor(it.comp, it.x0, it.length, it.aftD / 2, [[0, 0]], group, ctx); }
    else buildBody(it, group, ctx);
    buildChildren(it.children, group, ctx);
  }
}

/**
 * Pieces made on the workbench that still have the size, material and look they were built with. When someone
 * changes one of them in the editor, that piece is drawn as a plain part again.
 */
function kitPieces(items) {
  const ok = new Map();
  for (const it of items) {
    const k = it.comp.kit;
    if (!k?.pid) continue;
    const same = isAsBuilt(it.comp) && Math.abs(it.length - k.len) < 0.02 && Math.abs(it.foreD - k.d1) < 0.05 && Math.abs(it.aftD - k.d2) < 0.05;
    const e = ok.get(k.pid) || { same: true, own: false };
    ok.set(k.pid, { same: e.same && same, own: e.own || !!k.piece });
  }
  return new Set([...ok].filter(([, e]) => e.same && e.own).map(([id]) => id));
}

/** Adds a workbench model (built in cm) to the rocket (in meters). */
function addKit(model, id, y, group, ctx, extra = {}) {
  model.scale.setScalar(M);
  model.position.y = y;
  model.traverse(o => {
    if (!o.isMesh) return;
    tag(o, id, o.userData.decoration || o.renderOrder === 1 ? { ...extra, noExport: true } : extra);
    if (ctx.cutaway && !extra.solid) for (const m of [].concat(o.material)) { if (m.userData.clear) continue; m.transparent = true; m.opacity = 0.25; m.depthWrite = false; }
  });
  group.add(model);
  return model;
}

/** The real object behind a body part: a cut bottle, a paper roll, a ball... with its tape. */
function buildKitPiece(it, group, ctx) {
  const { kit, id } = it.comp;
  const L = kit.piece.y1 - kit.piece.y0;
  const front = it.x0 - kit.from; // nose end of the whole piece, hidden overlap included
  addKit(buildPiece(kit.piece), id, ctx.yOf(front + L / 2), group, ctx);
  if (kit.band) addKit(buildBand(getItem(kit.band.fix), kit.band.r1, kit.band.r2), id, ctx.yOf(front + kit.band.s), group, ctx, { decoration: true });
}

function buildBody(it, group, ctx) {
  const { yOf, cutaway } = ctx;
  const c = it.comp;
  const yFore = yOf(it.x0), yAft = yOf(it.x0 + it.length);
  const r1 = it.foreD / 2 * M, r2 = it.aftD / 2 * M, L = it.length * M;
  if (L <= 0 || Math.max(r1, r2) <= 0) return;

  if (c.type === 'nosecone') {
    const p = c.shapeParameter ?? defaultShapeParameter(c.profile);
    const R = Math.max(r1, r2);
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const r = c.flipped ? noseRadiusAt(c.profile, 1 - t, R, L, p) : noseRadiusAt(c.profile, t, R, L, p);
      pts.push(new THREE.Vector2(Math.max(0.0005, r), yFore - t * L));
    }
    group.add(tag(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), makePBRMaterial(c.id, c.material, c.color, c.texture, cutaway, { u: Math.PI * R * 2 / M, v: it.length })), c.id));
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
    } else if (c.style === 'petbottle') {
      // Straight-walled PET bottle, mouth down: rounded shoulder at the aft end, flat base at the top
      const R = r1, y0 = yAft;
      const pts = [[0.3, 0], [0.62, 0.03], [0.93, 0.1], [1.0, 0.16], [1.0, 0.95], [0.96, 0.99], [0.75, 1]]
        .map(([k, f]) => new THREE.Vector2(R * k, y0 + L * f));
      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(c.color), roughness: 0.08, metalness: 0.04, clearcoat: 1.0,
        transparent: true, opacity: cutaway ? 0.2 : 0.42, depthWrite: false, side: THREE.DoubleSide,
      });
      group.add(tag(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), mat), c.id));
    } else {
      const geo = new THREE.CylinderGeometry(r1, r1, L, 40, 1, false);
      geo.translate(0, yAft + L / 2, 0);
      group.add(tag(new THREE.Mesh(geo, makePBRMaterial(c.id, c.material, c.color, c.texture, cutaway, { u: Math.PI * it.foreD, v: it.length })), c.id));
    }
  } else if (c.type === 'transition') {
    const p = c.shapeParameter ?? defaultShapeParameter(c.shape);
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector2(Math.max(0.0005, transitionRadiusAt(c.shape, t, r1, r2, p)), yFore - t * L));
    }
    group.add(tag(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), makePBRMaterial(c.id, c.material, c.color, c.texture, cutaway, { u: Math.PI * Math.max(it.foreD, it.aftD), v: it.length })), c.id));
  }
  drawMotor(c, it.x0, it.length, it.aftD / 2, [[0, 0]], group, ctx);
}

/** Motor case inside a mount (visible in X-ray), once per cluster tube. */
function drawMotor(comp, x0, length, mountR, offsets, group, ctx) {
  const m = ctx.mountsByComp.get(comp);
  if (!m?.data) return;
  const mo = m.data;
  const r = Math.min(mountR, mo.diameter / 2) * M;
  const aft = x0 + length + (m.motor.overhang || 0);
  for (const [dx, dz] of offsets) {
    const geo = new THREE.CylinderGeometry(r, r, mo.length * M, 20);
    geo.translate(dx * M, ctx.yOf(aft) + mo.length * M / 2, dz * M);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 }));
    mesh.visible = ctx.cutaway;
    group.add(tag(mesh, 'motor', { noExport: true, internal: true }));
  }
}

function buildChildren(entries, group, ctx) {
  for (const ch of entries) {
    addChildMesh(ch, group, ctx);
    if (ch.comp.type === 'podset') buildPods(ch, group, ctx);
    else if (ch.children?.length) {
      if (ch.comp.type === 'innertube') {
        // Parts inside a clustered tube repeat in every tube.
        for (const [dx, dz] of clusterOffsets(ch.comp)) {
          const g = new THREE.Group();
          g.position.set(dx * M, 0, dz * M);
          buildChildren(ch.children, g, ctx);
          group.add(g);
        }
      } else {
        buildChildren(ch.children, group, ctx);
      }
    }
  }
}

/** A pod set or booster: its own stack, drawn once per pod around the body. */
function buildPods(entry, group, ctx) {
  const k = entry.comp;
  const n = Math.max(1, k.count || 1);
  for (let i = 0; i < n; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = -((k.angleDeg || 0) * DEG + (i * Math.PI * 2) / n);
    const pod = new THREE.Group();
    pod.position.x = (entry.radial || 0) * M;
    buildStack(entry.pods.items, pod, ctx);
    holder.add(pod);
    group.add(holder);
  }
}

/** Builds the mesh(es) of a child component (fins, tubes, lugs, buttons, internal parts, imported parts). */
function addChildMesh(ch, group, ctx) {
  const { yOf, cutaway } = ctx;
  const k = ch.comp;
  const parentR = ch.parentR * M;
  const yTop = yOf(ch.x0), yBot = yOf(ch.x0 + ch.length);
  const yMid = (yTop + yBot) / 2;
  const internal = (mesh, extra = {}) => { mesh.visible = cutaway; group.add(tag(mesh, k.id, { internal: true, ...extra })); };

  if (k.kit && addKitChild(ch, group, ctx)) return;

  switch (k.type) {
    case 'finset': {
      const geom = analyzeFinGeometry(k);
      const thick = Math.max(0.001, (k.thickness ?? 3) / 1000);
      const rootLenM = geom.rootChord * M;
      const shape = new THREE.Shape();
      geom.pts.forEach((pt, idx) => {
        const sx = pt[1] * M;
        const sy = rootLenM / 2 - pt[0] * M;
        if (idx === 0) shape.moveTo(sx, sy); else shape.lineTo(sx, sy);
      });
      shape.closePath();
      const fGeo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.2, bevelSize: thick * 0.2, bevelSegments: 2 });
      fGeo.translate(0, 0, -thick / 2);
      const fMat = makePBRMaterial(k.id, k.material, k.color, k.texture || 'auto', false, { perMeter: true });
      const rotOffset = ((k.rotationDeg ?? k.angleDeg ?? 0) * Math.PI) / 180;
      const yRootMid = yOf(ch.x0 + geom.rootChord / 2);
      for (let i = 0; i < k.count; i++) {
        const holder = new THREE.Group();
        const mesh = new THREE.Mesh(fGeo, fMat);
        mesh.position.set(parentR * 0.96, yRootMid, 0);
        mesh.rotation.x = (k.cant || 0) * DEG;
        tag(mesh, k.id, { finIndex: i, sharedGeometry: i > 0 });
        holder.add(mesh);
        holder.rotation.y = rotOffset + (i / k.count) * Math.PI * 2;
        group.add(holder);
      }
      break;
    }
    case 'tubefinset': {
      const ro = (ch.outerR ?? (k.outerDiameter || 2.5) / 2) * M;
      const ri = Math.max(0, ro - (k.thickness ?? 0.8) / 10 * M);
      const mat = makePBRMaterial(k.id, k.material || 'kraft', k.color, k.texture || 'auto', false, { u: Math.PI * ro * 2 / M, v: ch.length });
      mat.side = THREE.DoubleSide;
      const n = k.count || 6;
      for (let i = 0; i < n; i++) {
        const ang = ((k.angleDeg || 0) * DEG) + (i / n) * Math.PI * 2;
        const geo = ringGeometry(ri, ro, yBot, yTop, 24);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(Math.cos(ang) * (parentR + ro), 0, -Math.sin(ang) * (parentR + ro));
        group.add(tag(mesh, k.id));
      }
      break;
    }
    case 'launchlug': {
      const r = Math.max(0.002, (k.diameter || 0.6) / 2 * M);
      const n = Math.max(1, k.count || 1);
      const ang = ((k.angleDeg || 0) * Math.PI) / 180;
      for (let i = 0; i < n; i++) {
        const geo = new THREE.CylinderGeometry(r, r, ch.length * M, 12, 1, true);
        const lug = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#94a3b8'), metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
        lug.position.set(Math.cos(ang) * (parentR + r), yMid - i * (k.separation || 0) * M, -Math.sin(ang) * (parentR + r));
        group.add(tag(lug, k.id));
      }
      break;
    }
    case 'railbutton': {
      const n = Math.max(1, k.count || 1);
      const ang = ((k.angleDeg || 0) * Math.PI) / 180;
      const ro = (k.outerDiameter || 1) / 2 * M, ri = (k.innerDiameter || 0.8) / 2 * M;
      const h = (k.height || 1) * M, fh = (k.flangeHeight || 0.2) * M, bh = (k.baseHeight || 0.2) * M;
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#1e293b'), roughness: 0.5 });
      for (let i = 0; i < n; i++) {
        const b = new THREE.Group();
        const parts = [[ro, bh, bh / 2], [ri, Math.max(0.0005, h - bh - fh), bh + (h - bh - fh) / 2], [ro, fh, h - fh / 2]];
        for (const [r, hh, at] of parts) {
          const geo = new THREE.CylinderGeometry(r, r, hh, 16);
          geo.rotateZ(Math.PI / 2);
          geo.translate(at, 0, 0);
          b.add(tag(new THREE.Mesh(geo, mat), k.id));
        }
        b.position.set(Math.cos(ang) * parentR, yMid - i * (k.separation || 0) * M, -Math.sin(ang) * parentR);
        b.rotation.y = ang;
        group.add(b);
      }
      break;
    }
    case 'innertube': {
      const ro = (ch.outerR ?? k.diameter / 2) * M, ri = (ch.innerR ?? 0) * M;
      const offsets = clusterOffsets(k);
      for (const [dx, dz] of offsets) {
        const tube = new THREE.Mesh(ringGeometry(ri, ro, yBot, yTop, 24), new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#d6b98c'), roughness: 0.8, side: THREE.DoubleSide }));
        tube.position.set(dx * M, 0, dz * M);
        internal(tube);
      }
      drawMotor(k, ch.x0, ch.length, ch.outerR ?? k.diameter / 2, offsets, group, ctx);
      break;
    }
    case 'tubecoupler':
    case 'centeringring':
    case 'bulkhead':
    case 'engineblock': {
      const ro = (ch.outerR ?? (k.diameter || 1) / 2) * M, ri = (ch.innerR ?? 0) * M;
      const n = Math.max(1, k.count || 1);
      for (let i = 0; i < n; i++) {
        const dy = i * (k.separation || 0) * M;
        const mesh = new THREE.Mesh(ringGeometry(ri, ro, Math.min(yTop, yBot) - dy, Math.max(yTop, yBot) - dy + 0.0005, 28),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#c08b5c'), roughness: 0.75, side: THREE.DoubleSide }));
        internal(mesh);
      }
      break;
    }
    case 'mass':
    case 'shockcord':
    case 'parachute':
    case 'streamer': {
      if ((k.type === 'parachute' || k.type === 'streamer') && k.enabled === false) break;
      // Internal parts: drawn as translucent blocks, visible in X-ray mode.
      const r = k.packedDiameter > 0 ? Math.min(parentR, k.packedDiameter / 2 * M) : parentR * 0.7;
      const geo = new THREE.CylinderGeometry(r, r, Math.max(0.005, ch.length * M), 20);
      geo.translate(0, yMid, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color || '#14b8a6'), transparent: true, opacity: 0.55, roughness: 0.7 }));
      internal(mesh, { noExport: true });
      break;
    }
    case 'custom': {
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
      mesh.rotation.set((k.rotX || 0) * DEG, (k.rotY || 0) * DEG, (k.rotZ || 0) * DEG);
      // Surface parts sit on the body: their inner face touches the tube.
      const halfRadial = asset?.size ? customExtent(k, asset)[0] / 2 * M : 0.01;
      const radial = k.radial === 'axis' ? (k.radialOffset || 0) * M : parentR + halfRadial + (k.radialOffset || 0) * M;
      mesh.position.set(radial, yMid, 0);
      const holder = new THREE.Group();
      holder.rotation.y = (k.angleDeg || 0) * DEG;
      holder.add(tag(mesh, k.id));
      group.add(holder);
      break;
    }
    default:
  }
}

/** Fins, weights and guides from the workbench keep the look of their real material. */
function addKitChild(ch, group, ctx) {
  const k = ch.comp, { kit } = k;
  if (kit.sheet && k.mode === 'freeform') {
    const sheet = getItem(kit.sheet);
    if (!sheet || !isAsBuilt(k)) return false;
    const x0 = Math.min(0, ...k.points.map(p => p[0]));
    for (let i = 0; i < k.count; i++) {
      const holder = new THREE.Group();
      const fin = buildFin(sheet, k.points, kit.color && k.color === kit.color ? kit.color : k.color !== sheet.look.tone && k.color !== '#e2e8f0' ? k.color : null, null, rootLineOf(k));
      addKit(fin, k.id, ctx.yOf(ch.x0 - x0), holder, { ...ctx, cutaway: false }, { finIndex: i });
      fin.position.x = ch.parentR * M; fin.rotation.x = (k.cant || 0) * DEG;
      holder.rotation.y = (k.rotationDeg || 0) * DEG + (i / k.count) * Math.PI * 2;
      group.add(holder);
    }
    return true;
  }
  if (kit.weight) {
    // Seen through clear plastic; opaque noses hide it by themselves.
    const weight = buildWeight(getItem(kit.weight), k.mass, (k.packedDiameter || 3) / 2, k.length);
    if (!isAsBuilt(k)) weight.traverse(o => { if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ color: new THREE.Color(k.color), roughness: 0.6 }); });
    addKit(weight, k.id, ctx.yOf(ch.x0 + ch.length / 2), group, ctx, { noExport: true, solid: true });
    return true;
  }
  if (kit.guide) {
    const g = getItem(kit.guide);
    if (!g || !isAsBuilt(k)) return false;
    const holder = new THREE.Group(), m = addKit(buildGuide(g), k.id, ctx.yOf(ch.x0 + ch.length / 2), holder, { ...ctx, cutaway: false });
    m.position.x = (ch.parentR + g.diameter / 2) * M;
    holder.rotation.y = -(k.angleDeg || 0) * DEG;
    group.add(holder);
    return true;
  }
  return false;
}

/** Gives the selected component a subtle glow so it is easy to find in the 3D view. */
export function highlightSelection() {
  if (!gfx.rocketInnerGroup) return;
  gfx.rocketInnerGroup.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const selected = o.userData?.compId && o.userData.compId === state.selectedComp && state.currentMode === 'editor' && !state.photoMode;
    for (const m of [].concat(o.material)) m.emissive?.setHex(selected ? 0x0c4a6e : 0x000000);
  });
}
