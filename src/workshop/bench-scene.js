/**
 * The 3D workbench: a table with a cutting mat, the rocket on its stand, loose pieces in front.
 * It draws what is in the workbench document and reports what the user grabs, drops or cuts;
 * it never changes the document itself.
 *
 * World axes in centimeters (the root group is scaled to meters): the rocket lies along x with
 * the nose toward -x, y is up and the builder stands at +z.
 */
import { gfx } from '../render/context.js';
import { createLabelSprite } from '../render/materials.js';
import {
  buildBand, buildFin, buildGuide, buildKnife, buildLiquid, buildMotor, buildPiece, buildShelfModel, buildWeight, disposeModel, surfaceMaterial,
} from '../render/kit-models.js';
import { getItem } from './catalog.js';
import {
  bandAt, cutLimits, finPlace, guideAngle, isPressureBottle, layoutStack, mainBottle, motorSize, motorTube, pieceInfo, sidePlace, weightSpots,
} from './model.js';

const HALF = Math.PI / 2;
const DEG = Math.PI / 180;
const ease = (t) => 1 - (1 - t) ** 3;
let tilt = null;
/** Quarter turn that lays a piece down with its nose end toward -x. */
const lyingDown = () => tilt || (tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), HALF));

const B = {
  ready: false, scene: null, root: null, rocket: null, rig: null, props: null, stand: null, pad: null,
  pieces: new Map(), rigSig: '', doc: null, lay: null, axisY: 8, len: 0,
  pose: 0, poseTo: 0, cam: null, cut: null, drag: null, test: null, selected: null, cb: {}, raycaster: null,
};

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return t;
}

const MAT_W = 100, MAT_H = 56;

function drawMat(c, w, h) {
  const k = w / MAT_W;
  c.fillStyle = '#12513d'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(226,245,214,.9)'; c.fillStyle = 'rgba(226,245,214,.95)';
  const m = 3, x1 = MAT_W - m, y1 = MAT_H - m;
  for (let i = 0; i <= MAT_W - 2 * m; i++) { c.globalAlpha = i % 10 === 0 ? 0.55 : i % 5 === 0 ? 0.26 : 0.1; c.lineWidth = i % 10 === 0 ? 2.4 : 1.4; c.beginPath(); c.moveTo((m + i) * k, m * k); c.lineTo((m + i) * k, y1 * k); c.stroke(); }
  for (let i = 0; i <= MAT_H - 2 * m; i++) { c.globalAlpha = i % 10 === 0 ? 0.55 : i % 5 === 0 ? 0.26 : 0.1; c.lineWidth = i % 10 === 0 ? 2.4 : 1.4; c.beginPath(); c.moveTo(m * k, (m + i) * k); c.lineTo(x1 * k, (m + i) * k); c.stroke(); }
  c.globalAlpha = 0.85; c.lineWidth = 5; c.strokeRect(m * k, m * k, (x1 - m) * k, (y1 - m) * k);
  c.font = `600 ${1.5 * k}px sans-serif`; c.textAlign = 'center';
  for (let i = 0; i <= MAT_W - 2 * m; i += 10) { c.fillText(String(i), (m + i) * k, (y1 + 2) * k); c.fillText(String(i), (m + i) * k, (m - 0.7) * k); }
  for (let i = 10; i <= MAT_H - 2 * m; i += 10) c.fillText(String(i), (m - 1.5) * k, (y1 - i + 0.5) * k);
  c.globalAlpha = 1;
}

function drawPlanks(c, w, h) {
  const n = 6;
  for (let i = 0; i < n; i++) {
    const tone = [168, 176, 160, 172, 164, 178][i];
    c.fillStyle = `rgb(${tone},${Math.round(tone * 0.68)},${Math.round(tone * 0.42)})`; c.fillRect(0, i * h / n, w, h / n);
    for (let j = 0; j < 160; j++) {
      const y = i * h / n + ((j * 37.7) % (h / n)), x = (j * 211.3 + i * 97) % w, L = 120 + (j * 53) % 700;
      c.fillStyle = j % 3 ? 'rgba(70,38,12,.10)' : 'rgba(255,220,170,.09)'; c.fillRect(x, y, L, 1 + (j % 3)); c.fillRect(x - w, y, L, 1 + (j % 3));
    }
    c.fillStyle = 'rgba(30,15,5,.6)'; c.fillRect(0, i * h / n, w, 3);
  }
}

function drawPegboard(c, w, h) {
  c.fillStyle = '#8d8478'; c.fillRect(0, 0, w, h);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,240,215,.25)'); g.addColorStop(1, 'rgba(20,15,10,.45)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(25,18,12,.75)';
  for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); }
}

function prop(id, x, y, z, s = 1, ry = 0, tweak = null) {
  const m = buildShelfModel(getItem(id));
  m.position.set(x, y, z); m.scale.setScalar(s);
  m.rotation.y += ry;
  tweak?.(m);
  m.traverse(o => { o.castShadow = o.isMesh; });
  B.props.add(m);
  return m;
}

function buildRoom() {
  B.scene = new THREE.Scene();
  B.scene.background = new THREE.Color(0x2a251f);
  B.scene.fog = new THREE.Fog(0x2a251f, 2.2, 5);
  if (gfx.renderer) {
    const env = new THREE.Scene(); env.background = new THREE.Color(0x4a4540);
    const box = (w, h, col, k, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
    box(7, 4, 0xffffff, 3.2, [0, 9, 3]); box(3, 7, 0xfff0dc, 2.4, [-8, 4, 3]); box(3, 7, 0xdce9ff, 2, [8, 4, 2]); box(30, 30, 0x6b4a2c, 0.5, [0, -6, 0]);
    B.scene.environment = new THREE.PMREMGenerator(gfx.renderer).fromScene(env).texture;
  }
  B.scene.add(new THREE.HemisphereLight(0xfff4e2, 0x4d3a28, 0.32));
  const lamp = new THREE.DirectionalLight(0xffedd2, 1.5);
  lamp.position.set(-0.5, 1.7, 1.0); lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.002; lamp.shadow.radius = 5;
  Object.assign(lamp.shadow.camera, { left: -0.95, right: 0.95, top: 0.95, bottom: -0.7, near: 0.2, far: 4 });
  B.scene.add(lamp, lamp.target);

  B.root = new THREE.Group(); B.root.scale.setScalar(0.01); B.scene.add(B.root);
  B.props = new THREE.Group(); B.root.add(B.props);
  const wood = canvasTexture(2048, 1024, drawPlanks);
  const table = new THREE.Mesh(new THREE.BoxGeometry(220, 4, 116), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62 }));
  table.position.set(0, -2.35, 8); table.receiveShadow = true; B.props.add(table);
  const mat = new THREE.Mesh(new THREE.BoxGeometry(MAT_W, 0.3, MAT_H), [0, 0, 1, 0, 0, 0].map(k => new THREE.MeshStandardMaterial(k ? { map: canvasTexture(2400, 1344, drawMat), roughness: 0.78 } : { color: 0x0f3a2c, roughness: 0.8 })));
  mat.position.set(0, -0.15, 16); mat.receiveShadow = true; B.props.add(mat);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(420, 170), new THREE.MeshStandardMaterial({ map: canvasTexture(2048, 832, drawPegboard), roughness: 0.95 }));
  wall.position.set(0, 60, -50); wall.receiveShadow = true; B.props.add(wall);
  // Things that are always lying around in a workshop
  prop('sprayRed', -66, 0, -30); prop('sprayBlue', -59, 0, -34); prop('sprayYellow', -72, 0, -36);
  prop('ductTape', 64, 2.4, -26, 1, 0, m => m.rotation.set(0, 0, 0)); prop('electricRed', 64, 5.8, -26, 0.95, 0, m => m.rotation.set(0, 0, 0));
  prop('pet2green', 78, 15.4, -30, 1, 0.3); prop('pet2', 92, 15.4, -22, 1, 0.6);
  prop('kraftWide', -88, 30, -44, 1, 0, m => m.rotation.set(0, 0.4, 0.06)); prop('superGlue', 54, 0, -34);
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(31, 0.3, 3), [0, 0, 1, 0, 0, 0].map(k => (k ? surfaceMaterial({ surface: 'ruler' }) : new THREE.MeshStandardMaterial({ color: 0xf5e7b2 }))));
  { const uv = ruler.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.1, 1 - (1 - uv.getY(i)) * 0.3); }
  ruler.position.set(-70, 0.2, 26); ruler.rotation.y = 1.25; ruler.castShadow = ruler.receiveShadow = true; B.props.add(ruler);
  const knife = buildKnife(); knife.position.set(62, 0.7, 22); knife.rotation.set(-HALF, 0, 0.5); knife.traverse(o => { o.castShadow = o.isMesh; }); B.props.add(knife);
  B.restKnife = knife;

  B.rocket = new THREE.Group(); B.root.add(B.rocket);
  B.rig = new THREE.Group(); B.rig.rotation.z = HALF; B.rocket.add(B.rig);
  B.stand = new THREE.Group(); B.root.add(B.stand);
  B.pad = buildPad(); B.root.add(B.pad);

  // Cutting guide
  const orange = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.95, depthTest: false });
  B.cutRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 72), orange); B.cutRing.rotation.y = HALF; B.cutRing.renderOrder = 20;
  B.cutDisc = new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); B.cutDisc.rotation.y = HALF; B.cutDisc.renderOrder = 19;
  B.cutLine = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false })); B.cutLine.renderOrder = 21;
  B.cutGroup = new THREE.Group(); B.cutGroup.add(B.cutRing, B.cutDisc, B.cutLine); B.cutGroup.visible = false; B.root.add(B.cutGroup);
  B.knife = buildKnife(); B.knife.visible = false; B.root.add(B.knife);

  // Where a dragged piece will land
  B.slot = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 10, 64), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.9, depthTest: false }));
  B.slot.rotation.y = HALF; B.slot.visible = false; B.slot.renderOrder = 20; B.root.add(B.slot);

  B.marks = ['CG', 'CP'].map((n, i) => {
    const m = createLabelSprite(n, i ? '#f43f5e' : '#0ea5e9');
    m.scale.set(11, 5.5, 1); m.visible = false; m.renderOrder = 30; B.root.add(m);
    return m;
  });

  // String test: rope and wind
  B.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 90, 8).translate(0, 45, 0), new THREE.MeshStandardMaterial({ color: 0xf5efe0, roughness: 0.9 }));
  B.rope.visible = false; B.root.add(B.rope);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 6), 3));
  B.wind = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.55 })); B.wind.visible = false; B.wind.frustumCulled = false; B.root.add(B.wind);
  B.raycaster = new THREE.Raycaster();
}

/** The PVC launch base of the MOBFOG guide, with its hose and hand pump. */
function buildPad() {
  const g = new THREE.Group();
  const brown = () => surfaceMaterial({ surface: 'plastic', tone: '#7a4a2a' });
  const pipe = (L, x, y, z, axis) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, L, 20), brown()); m.position.set(x, y, z); if (axis === 'x') m.rotation.z = HALF; if (axis === 'z') m.rotation.x = HALF; g.add(m); return m; };
  const joint = (x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.55, 18, 14), brown()); m.position.set(x, y, z); g.add(m); };
  pipe(20, 0, 1.6, 0, 'x'); pipe(20, -10, 1.6, 0, 'z'); pipe(20, 10, 1.6, 0, 'z');
  joint(-10, 1.6, 0); joint(10, 1.6, 0); joint(0, 1.6, 0);
  for (const x of [-10, 10]) for (const z of [-10, 10]) joint(x, 1.6, z);
  const tube = pipe(25, 0, 13.5, 0); tube.name = 'launchTube';
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 4, 28, 1, true), surfaceMaterial({ surface: 'plastic', tone: '#f8fafc' }, { side: THREE.DoubleSide })); ring.position.y = 6; g.add(ring);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const tie = new THREE.Mesh(new THREE.BoxGeometry(0.36, 5, 0.16), surfaceMaterial({ surface: 'plastic', tone: '#0f172a' })); tie.position.set(1.4 * Math.cos(a), 6.4, 1.4 * Math.sin(a)); tie.rotation.y = -a + HALF; g.add(tie); }
  const curve = new THREE.CatmullRomCurve3([[10, 1.6, 10], [18, 0.6, 14], [28, 0.5, 8], [36, 0.5, 2], [40, 3, 0]].map(p => new THREE.Vector3(...p)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.42, 8), surfaceMaterial({ surface: 'rubber', tone: '#111827' })));
  const pump = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 30, 28), surfaceMaterial({ surface: 'paint', tone: '#dc2626' })); cyl.position.y = 16; pump.add(cyl);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(16, 1, 5), surfaceMaterial({ surface: 'metal' })); foot.position.y = 0.5; pump.add(foot);
  B.handle = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 26, 14), surfaceMaterial({ surface: 'metal' })); rod.position.y = 13; B.handle.add(rod);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 15, 16), surfaceMaterial({ surface: 'rubber', tone: '#1f2937' })); grip.rotation.z = HALF; grip.position.y = 26; B.handle.add(grip);
  B.handle.position.y = 10; pump.add(B.handle);
  pump.position.set(40, 0, 0); g.add(pump);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.visible = false;
  return g;
}

/* ------------------------------------------------------------------ */
/* Drawing the document                                                */
/* ------------------------------------------------------------------ */

const shadows = (g) => g.traverse(o => { if (o.isMesh) { const clear = [].concat(o.material)[0]?.userData?.clear; o.castShadow = !clear; o.receiveShadow = !clear; } });
const ROLL = 0.55; // turns labels a little toward the builder

const lying = (roll) => new THREE.Quaternion().copy(lyingDown()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll));

function pieceSig(p) { return JSON.stringify([p.item, p.y0, p.y1, p.flip, p.cap, p.label, p.finish]); }

/** Brings the scene in line with the document. New and moved pieces glide to their places. */
export function syncBench(doc, { from = null } = {}) {
  if (!B.ready) return;
  B.doc = doc;
  const lay = B.lay = layoutStack(doc, doc.stack);
  B.len = lay.length;
  const half = lay.length / 2;
  const seen = new Set();

  const place = (id, parent, x, y, z, roll = ROLL) => {
    const p = doc.pieces[id], sig = pieceSig(p);
    seen.add(id);
    let o = B.pieces.get(id);
    const pos = new THREE.Vector3(x, y, z), quat = lying(roll);
    const fresh = !o;
    if (!o || o.sig !== sig) {
      const g = buildPiece(p); shadows(g);
      g.userData.pid = id;
      if (o) { g.position.copy(o.g.position); g.quaternion.copy(o.g.quaternion); if (o.flip !== p.flip) g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI)); o.g.parent.add(g); o.g.parent.remove(o.g); disposeModel(o.g); }
      o = { ...(o || {}), g, sig, flip: p.flip };
      B.pieces.set(id, o);
      if (fresh) {
        parent.add(g);
        const src = from?.[id];
        if (src) { g.position.copy(parent.worldToLocal(B.root.localToWorld(src.clone()))); g.quaternion.copy(quat); } else { g.position.set(x, y + 26, z); g.quaternion.copy(quat); }
      }
    }
    if (o.g.parent !== parent) parent.attach(o.g);
    o.anim = { t: 0, p0: o.g.position.clone(), q0: o.g.quaternion.clone(), p1: pos, q1: quat, hop: fresh && !from?.[id] ? 0 : Math.min(8, o.g.position.distanceTo(pos) * 0.2) };
    if (o.anim.p0.distanceTo(pos) < 0.01 && o.anim.q0.angleTo(quat) < 0.01) { o.g.position.copy(pos); o.g.quaternion.copy(quat); o.anim = null; }
  };

  for (const it of lay.items) place(it.id, B.rocket, it.x + it.info.L / 2 - half, 0, 0);
  B.loosePos = looseLayout(doc);
  for (const id of doc.loose) { const q = B.loosePos.get(id); place(id, B.root, q.x, q.y, q.z, ROLL + 0.3); }
  for (const [id, o] of B.pieces) if (!seen.has(id)) { o.g.parent.remove(o.g); disposeModel(o.g); B.pieces.delete(id); }

  buildRig(doc, lay);
  buildStand(doc, lay);
  setSelection(B.selected);
}

function looseLayout(doc) {
  const out = new Map();
  const rows = [[], []];
  const widths = [0, 0];
  for (const id of doc.loose) {
    const p = doc.pieces[id], info = pieceInfo(p);
    if (p.x != null) { out.set(id, { x: p.x, y: info.rMax + 0.05, z: p.z }); continue; }
    const r = widths[0] + info.L + 4 <= 88 || widths[1] > widths[0] ? 0 : 1;
    rows[r].push({ id, info }); widths[r] += info.L + 4;
  }
  const front = Math.max(18, (B.lay?.rMax || 5) + 12);
  rows.forEach((row, k) => {
    let x = -widths[k] / 2 + 2;
    const deep = Math.max(3, ...rows[0].map(q => q.info.rMax));
    for (const { id, info } of row) { out.set(id, { x: x + info.L / 2, y: info.rMax + 0.05, z: front + (k ? deep + 11 : 0) }); x += info.L + 4; }
  });
  return out;
}

/** Fins, tape, weights, guide, motor, side bodies and water: everything that rides on the pieces. */
function buildRig(doc, lay) {
  const sig = JSON.stringify([doc.stack, doc.sides, doc.fins, doc.weights, doc.chute, doc.guide, doc.fix, doc.power, lay.items.map(i => [pieceSig(i.piece), i.x]), doc.sides.map(s => s.stack.map(id => pieceSig(doc.pieces[id])))]);
  if (sig === B.rigSig) return;
  const before = new Set(B.rig.children.map(c => c.userData.key));
  B.rigSig = sig;
  for (const c of [...B.rig.children]) { B.rig.remove(c); disposeModel(c); }
  const half = lay.length / 2;
  const yOf = (s) => half - s; // rig y points to the nose
  const put = (g, key, extra = {}) => {
    g.userData = { ...g.userData, key, ...extra };
    shadows(g);
    if (!before.has(key) && B.shown) { g.userData.pop = 0; g.scale.setScalar(0.001); }
    B.rig.add(g);
  };
  const fix = getItem(doc.fix);

  lay.items.forEach((it, i) => {
    if (!i) return;
    const b = bandAt(lay.items, i);
    const g = buildBand(fix, b.r1, b.r2); g.position.y = yOf(b.s);
    put(g, `band-${i}-${doc.fix}`);
  });

  for (const f of doc.fins) {
    const pl = finPlace(doc, f, lay);
    if (!pl) continue;
    const set = new THREE.Group();
    const start = Math.min(...f.points.filter(q => q[1] <= 0.01).map(q => q[0]));
    for (let k = 0; k < f.count; k++) {
      const holder = new THREE.Group();
      const fin = buildFin(getItem(f.sheet), f.points, f.color, fix, pl.line);
      fin.position.set(pl.r, yOf(pl.x) + start, 0);
      holder.add(fin); holder.rotation.y = (f.angle || 0) * DEG + k / f.count * Math.PI * 2;
      set.add(holder);
    }
    put(set, f.id, { fin: f.id });
  }

  for (const s of weightSpots(doc, lay)) {
    const g = buildWeight(getItem(s.w.item), s.w.grams, s.r, s.len);
    g.position.y = yOf(s.x + s.len / 2);
    put(g, s.w.id, { weight: s.w.id });
  }

  if (doc.chute && lay.items.length) {
    const it = getItem(doc.chute.item), host = lay.items[0];
    const g = buildWeight({ id: 'chute', unit: 1, shape: 'blob', look: it.look }, 1, Math.min(host.info.rMax * 0.6, 2.4), 5);
    g.position.y = yOf(host.x + host.info.L * 0.72);
    put(g, 'chute', { chute: true });
  }

  if (doc.guide && lay.items.length) {
    const it = getItem(doc.guide), g = new THREE.Group(), m = buildGuide(it);
    const host = lay.items.reduce((a, b) => (b.info.L > a.info.L ? b : a));
    const s = lay.length * 0.55, r = host.info.rMax;
    m.position.set(r + it.diameter / 2, yOf(s), 0); g.add(m);
    for (const k of [-1, 1]) { const t = buildBand({ ...fix, bead: false, width: 1.2, look: fix.bead ? { surface: 'clear', tint: '#f8fafc' } : fix.look }, it.diameter / 2, it.diameter / 2); t.position.set(r + it.diameter / 2, yOf(s) + k * it.length * 0.3, 0); g.add(t); }
    g.rotation.y = -guideAngle(doc) * DEG;
    put(g, 'guide', { guide: true });
  }

  const pw = doc.power;
  const motorAt = (s, x, z) => { const [d, L] = motorSize(pw.motor); const it = getItem(motorItemId(pw.motor)); const m = buildMotor(d, L, it?.look.tone || '#1d4ed8'); m.position.set(x, yOf(s) + L / 2 - 0.5, z); return m; };
  if (pw.kind === 'motor' && motorTube(doc)) put(motorAt(lay.length, 0, 0), 'motor', { motor: true });

  for (const s of doc.sides) {
    const p = sidePlace(doc, s, lay);
    const set = new THREE.Group();
    for (let k = 0; k < s.count; k++) {
      const holder = new THREE.Group(); holder.rotation.y = -(p.angle * DEG + k / s.count * Math.PI * 2);
      p.sub.items.forEach((it, i) => {
        const g = buildPiece(it.piece, { seg: 36 });
        g.position.set(p.radial, yOf(p.x + it.x + it.info.L / 2), 0); g.userData.pid = it.id; holder.add(g);
        if (i) { const b = bandAt(p.sub.items, i), t = buildBand(fix, b.r1, b.r2); t.position.set(p.radial, yOf(p.x + b.s), 0); holder.add(t); }
      });
      // Two straps of tape hold it to the body.
      for (const e of [0.25, 0.75]) { const t = buildBand({ ...fix, bead: false, look: fix.bead ? { surface: 'clear', tint: '#f8fafc' } : fix.look }, p.sub.rMax, p.sub.rMax); t.position.set(p.radial, yOf(p.x + p.sub.length * e), 0); holder.add(t); }
      if (pw.kind === 'motor' && s.motor && motorTube(doc, s.stack)) holder.add(motorAt(p.x + p.sub.length, p.radial, 0));
      set.add(holder);
    }
    put(set, s.id, { side: s.id });
  }

  const main = mainBottle(doc);
  B.liquid = null;
  if (main && (pw.kind === 'water' || pw.kind === 'vinegar')) {
    const ids = pw.spliced ? doc.stack.filter(id => isPressureBottle(doc.pieces[id])) : [main];
    const it = lay.items.find(o => o.id === main);
    const vol = ids.reduce((v, id) => v + it.info.item.vol * (id ? 1 : 1), 0);
    const g = buildLiquid(doc.pieces[main], Math.min(0.97, (pw.kind === 'vinegar' ? 0.35 : pw.waterPct / 100) * vol / it.info.item.vol), pw.kind);
    g.position.y = yOf(it.x + it.info.L / 2);
    put(g, 'liquid'); g.userData.pop = undefined; g.scale.setScalar(1);
    B.liquid = g; g.visible = B.pose > 0.5;
  }
}

const motorItemId = (motorId) => ({ 'Estes 1/2A3': 'motorHalfA3', 'Estes A8': 'motorA8', 'Estes B6': 'motorB6', 'Estes C6': 'motorC6', 'Estes D12': 'motorD12', 'Estes F15': 'motorF15' }[motorId]);

/** Two wooden cradles under the rocket, tall enough for the fins. */
function buildStand(doc, lay) {
  for (const c of [...B.stand.children]) { B.stand.remove(c); disposeModel(c); }
  let low = lay.rMax || 5;
  for (const f of doc.fins) {
    const pl = finPlace(doc, f, lay); if (!pl) continue;
    const span = Math.max(...f.points.map(p => p[1]));
    for (let k = 0; k < f.count; k++) low = Math.max(low, -Math.cos((f.angle || 0) * DEG + k / f.count * Math.PI * 2) * (pl.r + span));
  }
  for (const s of doc.sides) { const p = sidePlace(doc, s, lay); for (let k = 0; k < s.count; k++) low = Math.max(low, -Math.cos(p.angle * DEG + k / s.count * Math.PI * 2) * p.radial + p.sub.rMax); }
  B.axisY = low + 2;
  if (!lay.items.length) return;
  const finFront = Math.min(lay.length, ...doc.fins.map(f => finPlace(doc, f, lay)?.x ?? lay.length));
  const spots = [lay.length * 0.28, Math.max(lay.length * 0.4, Math.min(lay.length * 0.76, finFront - 3))];
  if (lay.length < 14) spots.splice(0, 2, lay.length * 0.3, lay.length * 0.7);
  for (const s of spots) {
    const it = lay.items.find(o => s >= o.x && s <= o.x + o.info.L) || lay.items[0];
    const r = it.info.rAt(s - it.x), w = Math.max(3, r * 0.85), h = B.axisY - Math.sqrt(Math.max(0.1, (r + 0.05) ** 2 - w * w * 0.8));
    const sh = new THREE.Shape(); sh.moveTo(-w - 2, 0); sh.lineTo(w + 2, 0); sh.lineTo(w + 1, h); sh.lineTo(w * 0.9, h);
    for (let i = 0; i <= 16; i++) { const z = w * 0.9 * (1 - i / 8); sh.lineTo(z, B.axisY - Math.sqrt(Math.max(0, (r + 0.05) ** 2 - z * z))); }
    sh.lineTo(-w - 1, h); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false });
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 10, uv.getY(i) / 10);
    const m = new THREE.Mesh(geo, surfaceMaterial({ surface: 'wood', tone: '#d3a567' }));
    m.rotation.y = HALF; m.position.set(s - lay.length / 2 - 0.6, 0, 0); m.castShadow = m.receiveShadow = true;
    B.stand.add(m);
  }
}

/** Shows the balance point (CG) and the center of pressure (CP) above the rocket; null hides them. */
export function setBalance(cg, cp) {
  B.balance = cg == null ? null : [cg, cp];
}

/** Glow on the selected piece, fin set, weight... */
export function setSelection(id) {
  B.selected = id;
  const mark = (g, on) => g.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m.emissive && !m.userData.keepGlow) m.emissive.setHex(on ? 0x0a2a3a : 0); });
  for (const [pid, o] of B.pieces) mark(o.g, pid === id);
  for (const c of B.rig?.children || []) mark(c, c.userData.key === id && !!id);
}

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

function viewSize() { const c = document.getElementById('viewport-container'); return [c.clientWidth || 1, c.clientHeight || 1]; }

/** Camera position and target that show everything of interest (or only `focus`). */
function framing(focus = null) {
  const [w, h] = viewSize(), aspect = w / h, tall = aspect < 0.95;
  const pts = [];
  const box = (x0, x1, y0, y1, z0, z1) => { for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) pts.push(new THREE.Vector3(x, y, z)); };
  let dir;
  if (B.poseTo === 1) {
    const wide = Math.max(14, (B.lay?.rMax || 5) + 12);
    box(-wide, aspect > 1.1 ? 48 : wide, 0, B.len + 10, -10, 10);
    dir = new THREE.Vector3(0.18, 0.22, 1);
  } else if (focus) {
    box(focus.x - focus.L / 2 - 3, focus.x + focus.L / 2 + 3, focus.y - focus.r - 1, focus.y + focus.r + 3, focus.z - focus.r, focus.z + focus.r);
    dir = tall ? new THREE.Vector3(0.5, 0.85, 0) : new THREE.Vector3(0, 0.55, 0.9);
  } else {
    const hl = Math.max(24, B.len / 2 + 5);
    box(-hl, hl, 0, B.axisY + (B.lay?.rMax || 5) + (B.test ? 24 : 3), -10, 14);
    for (const id of B.doc?.loose || []) { const q = B.loosePos.get(id), i = pieceInfo(B.doc.pieces[id]); box(q.x - i.L / 2 - 1, q.x + i.L / 2 + 1, 0, i.rMax * 2, q.z - i.rMax, q.z + i.rMax + 1); }
    dir = tall ? new THREE.Vector3(0.62, 0.9, 0) : new THREE.Vector3(0, 0.72, 0.86);
  }
  dir.normalize();
  const mn = new THREE.Vector3(Infinity, Infinity, Infinity), mx = mn.clone().negate();
  pts.forEach(p => { mn.min(p); mx.max(p); });
  const c = new THREE.Vector3().addVectors(mn, mx).multiplyScalar(0.5);
  // Free part of the view, between the panels on top and the actions below.
  const free = B.cb.freeArea?.() || { top: 0, bottom: 0 };
  const yHi = 1 - 2 * (free.top + 8) / h, yLo = -1 + 2 * (free.bottom + 8) / h;
  const cam = new THREE.PerspectiveCamera(gfx.camera.fov, aspect, 0.1, 1000);
  const look = (d) => { cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); };
  const span = () => { let lo = 9, hi = -9, x = 0; for (const p of pts) { const q = p.clone().project(cam); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); x = Math.max(x, Math.abs(q.x)); } return { lo, hi, x }; };
  let d = 20;
  for (; d < 400; d += 3) { look(d); const s = span(); if (s.x < 0.95 && s.hi - s.lo < (yHi - yLo) * 0.98) break; }
  // Slide the view up or down so the content sits in the middle of the free part.
  for (let i = 0; i < 3; i++) {
    look(d); const s = span();
    const shift = ((s.hi + s.lo) - (yHi + yLo)) / 2 * d * Math.tan(gfx.camera.fov * DEG / 2);
    c.addScaledVector(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), shift);
  }
  look(d);
  return { pos: cam.position.clone().multiplyScalar(0.01), target: c.clone().multiplyScalar(0.01) };
}

/** Glides the camera to show the whole bench, or one piece while cutting. */
export function frameBench({ focus = null, instant = false } = {}) {
  if (!B.ready) return;
  const f = framing(focus);
  if (instant) { gfx.camera.position.copy(f.pos); gfx.controls.target.copy(f.target); gfx.controls.update(); B.cam = null; return; }
  B.cam = { t: 0, p0: gfx.camera.position.clone(), t0: gfx.controls.target.clone(), ...f };
}

/** 0 = lying on the bench, 1 = standing on the launch base. */
export function setPose(up) {
  if (B.poseTo === (up ? 1 : 0)) return;
  B.poseTo = up ? 1 : 0;
  frameBench();
}
export const getPose = () => B.poseTo;

/* ------------------------------------------------------------------ */
/* Grabbing and dropping                                               */
/* ------------------------------------------------------------------ */

function rayAt(e) {
  const r = gfx.renderer.domElement.getBoundingClientRect();
  B.raycaster.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, gfx.camera);
  return B.raycaster.ray;
}

/** Point under the pointer on the horizontal plane at height y (cm). */
export function pointOnPlane(e, y) {
  const ray = rayAt(e), v = new THREE.Vector3();
  const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y / 100), v);
  return hit ? v.multiplyScalar(100) : null;
}

function pick(e) {
  rayAt(e);
  const hits = B.raycaster.intersectObjects([B.rocket, ...[...B.pieces.values()].map(o => o.g).filter(g => g.parent === B.root)], true);
  for (const h of hits) {
    let o = h.object;
    if (!o.isMesh) continue;
    while (o && o !== B.root) {
      const u = o.userData;
      if (u.fin || u.weight || u.chute || u.guide || u.motor) return { part: u.key };
      if (u.pid) return { pid: u.pid };
      if (u.side) return { part: u.key };
      o = o.parent;
    }
  }
  return null;
}

/** Position in the stack for something dropped at x, or null when it is far from the rocket. */
export function slotAt(pt, skip = null) {
  if (!pt || !B.lay || Math.abs(pt.z) > Math.max(11, B.lay.rMax + 5) || Math.abs(pt.x) > B.len / 2 + 30) return null;
  const items = B.lay.items.filter(i => i.id !== skip);
  let index = 0;
  for (const it of items) if (it.x + it.info.L / 2 - B.len / 2 < pt.x) index++;
  return index;
}

export function showSlot(index, skip = null) {
  if (index == null || !B.lay) { if (B.slot) B.slot.visible = false; return; }
  const items = B.lay.items.filter(i => i.id !== skip);
  const it = items[Math.min(index, items.length - 1)];
  const s = !it ? 0 : index >= items.length ? it.x + it.info.L : it.x;
  B.slot.visible = true;
  B.slot.scale.setScalar(((it?.info.rMax || 5) + 1.4));
  B.slot.position.set(s - B.len / 2, B.axisY, 0);
}

function bindPointer() {
  const el = gfx.renderer?.domElement;
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    if (!B.active || e.button) return;
    B.cam = null;
    if (B.cut) {
      if (B.cut.running) return;
      const s = cutPointer(e);
      if (s != null) { B.cut.dragging = true; gfx.controls.enabled = false; B.cb.onCutMove?.(s); }
      return;
    }
    const hit = pick(e);
    B.press = { x: e.clientX, y: e.clientY, hit };
    if (hit?.pid && B.poseTo === 0 && !B.test) gfx.controls.enabled = false;
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!B.active) return;
    if (B.cut?.dragging) { const s = cutPointer(e, true); if (s != null) B.cb.onCutMove?.(s); return; }
    if (!B.press) return;
    const { hit } = B.press;
    if (!B.drag && hit?.pid && B.poseTo === 0 && Math.hypot(e.clientX - B.press.x, e.clientY - B.press.y) > 7) {
      const o = B.pieces.get(hit.pid);
      if (o) { B.root.attach(o.g); o.anim = null; B.drag = { pid: hit.pid, o, r: pieceInfo(B.doc.pieces[hit.pid]).rMax }; B.cb.onGrab?.(hit.pid); }
    }
    if (B.drag) {
      const pt = pointOnPlane(e, B.axisY);
      if (!pt) return;
      B.drag.pt = pt;
      B.drag.o.g.position.set(Math.max(-70, Math.min(70, pt.x)), B.axisY + 2, Math.max(-20, Math.min(46, pt.z)));
      B.drag.o.g.quaternion.copy(lying(ROLL));
      B.drag.slot = slotAt(pt, B.drag.pid);
      showSlot(B.drag.slot, B.drag.pid);
    }
  });
  const up = (e) => {
    if (!B.active) { B.press = null; return; }
    gfx.controls.enabled = true;
    if (B.cut) { B.cut.dragging = false; return; }
    const press = B.press; B.press = null;
    if (B.drag) {
      const d = B.drag; B.drag = null; showSlot(null);
      B.cb.onDrop?.(d.pid, { slot: d.slot ?? null, x: +d.o.g.position.x.toFixed(1), z: +Math.max(16, d.o.g.position.z).toFixed(1) });
      return;
    }
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 7) B.cb.onTap?.(press.hit);
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

/* ------------------------------------------------------------------ */
/* Cutting                                                             */
/* ------------------------------------------------------------------ */

function centerOf(id) {
  const o = B.pieces.get(id);
  if (!o) return null;
  const v = (o.anim ? o.anim.p1.clone() : o.g.position.clone());
  if (o.g.parent === B.rocket) v.y += B.axisY;
  return v;
}

function cutPointer(e, force = false) {
  const c = centerOf(B.cut.pid), p = B.doc.pieces[B.cut.pid], L = pieceInfo(p).L;
  const pt = pointOnPlane(e, c.y + pieceInfo(p).rMax * 0.6);
  if (!pt || (!force && (Math.abs(pt.z - c.z) > pieceInfo(p).rMax + 5 || Math.abs(pt.x - c.x) > L / 2 + 3))) return null;
  return Math.max(0, Math.min(L, pt.x - c.x + L / 2));
}

export function startCut(pid, s) {
  const c = centerOf(pid);
  if (!c) return;
  const info = pieceInfo(B.doc.pieces[pid]);
  B.cut = { pid };
  B.cutGroup.visible = true;
  B.knife.visible = true; B.restKnife.visible = false;
  setCut(s);
  frameBench({ focus: { x: c.x, y: c.y, z: c.z, L: info.L, r: info.rMax } });
}

export function setCut(s) {
  if (!B.cut) return;
  const p = B.doc.pieces[B.cut.pid], info = pieceInfo(p), c = centerOf(B.cut.pid);
  const [lo, hi] = cutLimits(p);
  s = Math.max(lo, Math.min(hi, s));
  B.cut.s = s;
  const r = info.rAt(s);
  B.cut.r = r;
  B.cutGroup.position.set(c.x - info.L / 2 + s, c.y, c.z);
  B.cutRing.scale.setScalar(r + 0.12); B.cutDisc.scale.setScalar(r);
  B.cutLine.visible = false;
  placeKnife(-0.5);
}

/** Knife touching the cut circle at angle a (0 = top, turning toward the builder). */
function placeKnife(a) {
  const { r } = B.cut, c = B.cutGroup.position;
  B.knife.position.set(c.x, c.y + r * Math.cos(a), c.z + r * Math.sin(a));
  // Handle away from the piece, leaning along the cut.
  B.knife.rotation.set(0, 0, 0);
  const out = new THREE.Vector3(0, Math.cos(a), Math.sin(a)), along = new THREE.Vector3(0, -Math.sin(a), Math.cos(a));
  const x = out.clone().multiplyScalar(0.72).addScaledVector(along, -0.69).normalize(), z = new THREE.Vector3(1, 0, 0), y = new THREE.Vector3().crossVectors(z, x);
  B.knife.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** Runs the blade once around and calls done(). */
export function runCut(done) {
  if (!B.cut || B.cut.running) return;
  B.cut.running = 0.0001; B.cut.done = done;
  B.cutLine.visible = true;
}

export function endCut() {
  if (!B.cut) return;
  B.cut = null; B.cutGroup.visible = false; B.knife.visible = false; B.restKnife.visible = true;
  frameBench();
}

/** Where the two halves of a cut start, so they part from the same place. */
export function cutOrigins(pid, s, frontId, backId) {
  const c = centerOf(pid), L = pieceInfo(B.doc.pieces[pid]).L;
  return { [frontId]: new THREE.Vector3(c.x - L / 2 + s / 2, c.y, c.z), [backId]: new THREE.Vector3(c.x + s / 2, c.y, c.z) };
}

/** Screen position (px, relative to the viewport) of the cut line, for its measure tag. */
export function cutTagPosition() {
  if (!B.cut) return null;
  const v = B.cutGroup.position.clone(); v.y += B.cut.r + 1; v.multiplyScalar(0.01).project(gfx.camera);
  const [w, h] = viewSize();
  return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
}

/* ------------------------------------------------------------------ */
/* String test                                                         */
/* ------------------------------------------------------------------ */

/**
 * Hangs the rocket from its balance point in the wind. With the center of pressure behind the
 * center of gravity the nose turns into the wind; otherwise the rocket turns around.
 */
export function runStringTest(stability, cg, done) {
  setPose(false);
  B.test = { t: 0, a: 1.05, w: 0, stab: Math.max(-2, Math.min(2.5, stability)), cg, done, lift: 0 };
  frameBench();
  B.rope.visible = B.wind.visible = true;
}
export function stopStringTest() {
  if (!B.test) return;
  B.test = null; if (B.active) frameBench();
  B.rope.visible = B.wind.visible = false;
  B.rocket.rotation.y = 0;
}

/** One stroke of the hand pump. */
export function pumpStroke() { B.pump = 0; }

/* ------------------------------------------------------------------ */
/* Life cycle                                                          */
/* ------------------------------------------------------------------ */

export function enterBench(cb) {
  if (!B.ready) { buildRoom(); bindPointer(); B.ready = true; }
  B.cb = cb; B.active = true;
  B.back = { pos: gfx.camera.position.clone(), target: gfx.controls.target.clone(), min: gfx.controls.minDistance, max: gfx.controls.maxDistance, polar: gfx.controls.maxPolarAngle };
  Object.assign(gfx.controls, { minDistance: 0.15, maxDistance: 1.9, maxPolarAngle: 1.52 });
  Object.assign(gfx.camera, { near: 0.04, far: 12 }); gfx.camera.updateProjectionMatrix();
  if (gfx.renderer) { gfx.renderer.outputEncoding = THREE.sRGBEncoding; gfx.renderer.toneMappingExposure = 0.6; }
}

export function leaveBench() {
  if (!B.active) return;
  B.active = false; B.cam = null;
  stopStringTest();
  if (B.cut) { B.cut = null; B.cutGroup.visible = B.knife.visible = false; B.restKnife.visible = true; }
  Object.assign(gfx.controls, { minDistance: B.back.min, maxDistance: B.back.max, maxPolarAngle: B.back.polar, enabled: true });
  Object.assign(gfx.camera, { near: 0.01, far: 6000 }); gfx.camera.updateProjectionMatrix();
  gfx.camera.position.copy(B.back.pos); gfx.controls.target.copy(B.back.target);
}

export const benchScene = () => (B.active ? B.scene : null);
export const benchBusy = () => !!(B.cut?.running || B.drag);
export function markShown() { B.shown = true; }

/** Advances the animations; dt in seconds. */
export function updateBench(dt) {
  if (!B.active) return;
  for (const o of B.pieces.values()) {
    const a = o.anim;
    if (!a) continue;
    a.t = Math.min(1, a.t + dt / 0.55);
    const k = ease(a.t);
    o.g.position.lerpVectors(a.p0, a.p1, k); o.g.position.y += Math.sin(Math.PI * k) * a.hop;
    o.g.quaternion.copy(a.q0).slerp(a.q1, k);
    if (a.t >= 1) o.anim = null;
  }
  for (const c of B.rig.children) {
    if (c.userData.pop === undefined) continue;
    c.userData.pop = Math.min(1, c.userData.pop + dt / 0.35);
    const t = c.userData.pop, k = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
    c.scale.setScalar(Math.max(0.001, k));
    if (t >= 1) c.userData.pop = undefined;
  }

  if (B.pose !== B.poseTo) B.pose = B.poseTo > B.pose ? Math.min(1, B.pose + dt / 0.8) : Math.max(0, B.pose - dt / 0.8);
  const k = B.pose * B.pose * (3 - 2 * B.pose);
  let lift = 0;
  if (B.test) {
    const T = B.test;
    T.t += dt; T.lift = Math.min(1, T.t / 0.8); lift = T.lift * T.lift * (3 - 2 * T.lift) * 16;
    if (T.t > 0.8) {
      // Weathervane: the wind pushes the center of pressure away from the string.
      const sub = Math.ceil(dt / 0.01), h = dt / sub;
      for (let i = 0; i < sub; i++) { T.w += (-9 * T.stab * Math.sin(T.a) - (1.1 + Math.abs(T.stab) * 0.8) * T.w + (T.stab < 0.35 ? 0.9 * Math.sin(T.t * 2.1) : 0)) * h; T.a += T.w * h; }
    }
    if (T.t > 6.5) { const d = T.done; stopStringTest(); d?.(); }
  }
  B.rocket.rotation.z = -HALF * k;
  B.rocket.position.set(0, (1 - k) * (B.axisY + lift) + k * (B.len / 2 + 6.5) + Math.sin(Math.PI * k) * 6, 0);
  if (B.test) {
    // Turn around the vertical line through the center of gravity.
    const T = B.test, a = T.a * T.lift, x = T.cg - B.len / 2;
    B.rocket.rotation.y = a;
    B.rocket.position.x = x - x * Math.cos(a); B.rocket.position.z = x * Math.sin(a);
    const top = pieceTop(T.cg);
    B.rope.position.set(x, B.rocket.position.y + top, 0);
    const p = B.wind.geometry.attributes.position;
    for (let i = 0; i < 60; i++) { const s = ((i * 37.3 + T.t * 95) % 130) - 65, y = 6 + (i * 7.7) % 46, z = ((i * 13.1) % 60) - 26; p.setXYZ(i * 2, s, y, z); p.setXYZ(i * 2 + 1, s + 9, y, z); }
    p.needsUpdate = true;
  }
  B.stand.visible = B.pose < 0.05;
  for (const o of B.pieces.values()) if (o.g.parent === B.root) o.g.visible = B.pose < 0.3 || B.drag?.o === o;
  const mainId = B.doc && mainBottle(B.doc);
  for (const [id, o] of B.pieces) { const c = o.g.getObjectByName('cap'); if (c) c.visible = !(id === mainId && B.poseTo === 1); }
  B.pad.visible = B.pose > 0.05 && !!B.lay?.items.length;
  if (B.pad.visible) {
    B.pad.scale.setScalar(Math.max(0.001, Math.min(1, B.pose * 1.4 - 0.3)));
    B.pad.position.x = 0;
    const tube = B.pad.getObjectByName('launchTube');
    tube.scale.set(mainId ? 1 : 0.3, 1.2, mainId ? 1 : 0.3); tube.position.y = 16;
  }
  if (B.liquid) B.liquid.visible = B.pose > 0.6;
  if (B.pump !== undefined && B.handle) { B.pump += dt * 3; B.handle.position.y = 10 + 9 * Math.sin(Math.PI * Math.min(1, B.pump)); if (B.pump >= 1) B.pump = undefined; }

  if (B.cut?.running) {
    B.cut.running = Math.min(1, B.cut.running + dt / 1.1);
    const t = B.cut.running, a = -0.5 + t * Math.PI * 2;
    placeKnife(a);
    B.cutLine.geometry.dispose();
    B.cutLine.geometry = new THREE.TorusGeometry(B.cut.r + 0.08, 0.09, 6, 60, Math.max(0.01, t * Math.PI * 2));
    // The ring grows from where the knife went in (-0.5 rad from the top) toward the builder.
    B.cutLine.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.5).multiply(new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))));
    if (t >= 1) { const { done } = B.cut; B.cut = null; B.cutGroup.visible = B.knife.visible = false; B.restKnife.visible = true; done?.(); }
  }

  B.marks.forEach((m, i) => {
    m.visible = !!B.balance && B.pose === 0 && !B.cut && !B.test && !B.drag && !!B.lay?.items.length;
    if (m.visible) m.position.set(B.balance[i] - B.len / 2 + 2.6, B.axisY + B.lay.rMax + (i ? 4 : 8.5), 0);
  });

  if (B.cam) {
    B.cam.t = Math.min(1, B.cam.t + dt / 0.7);
    const q = ease(B.cam.t);
    gfx.camera.position.lerpVectors(B.cam.p0, B.cam.pos, q); gfx.controls.target.lerpVectors(B.cam.t0, B.cam.target, q);
    if (B.cam.t >= 1) B.cam = null;
  }
  B.cb.onFrame?.();
}

/** Top of the rocket at s cm from the nose, above its axis. */
function pieceTop(s) {
  let r = 1;
  for (const it of B.lay.items) if (s >= it.x && s <= it.x + it.info.L) r = Math.max(r, it.info.rAt(s - it.x));
  return r;
}
