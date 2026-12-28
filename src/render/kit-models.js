/**
 * 3D models of the workbench objects. Everything is built in centimeters with y pointing up in
 * the object's natural position (a bottle stands on its base); callers scale and turn the group.
 * Used by the workbench and by the rocket view, so a rocket keeps its look in the simulation.
 */
import { moldOutline } from '../core/shapes.js';
import { getItem } from '../workshop/catalog.js';
import { outlineRadius, pieceInfo } from '../workshop/model.js';
import { edgeTexture, surfaceTexture, wrapTexture } from './kit-textures.js';

const linear = (hex) => new THREE.Color(hex).convertSRGBToLinear();

/* ------------------------------------------------------------------ */
/* Materials                                                           */
/* ------------------------------------------------------------------ */

/** Clear plastic: see-through when looked at straight on, brighter at grazing angles. */
export function clearMaterial(tint, side, { base = 0.16, edge = 0.72 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: linear(tint), roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
    transparent: true, opacity: 1, side, depthWrite: false, envMapIntensity: 1.25,
  });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
      `float rfRim = pow( 1.0 - abs( dot( normalize( vViewPosition ), normalize( vNormal ) ) ), 2.4 );
       float rfShine = clamp( dot( reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3( 0.45 ) ), 0.0, 0.6 );
       gl_FragColor = vec4( outgoingLight, diffuseColor.a * clamp( mix( ${base.toFixed(3)}, ${edge.toFixed(3)}, rfRim ) + rfShine, 0.0, 1.0 ) );`,
    );
  };
  m.customProgramCacheKey = () => `rf-clear-${base}-${edge}`;
  m.userData.clear = true;
  return m;
}

const PBR = {
  spiral: [0.88, 0], cardstock: [0.7, 0], cardboard: [0.92, 0], pizza: [0.75, 0], cereal: [0.45, 0], carton: [0.4, 0],
  styrofoam: [0.8, 0], foam: [0.95, 0], foamboard: [0.6, 0], flute: [0.35, 0], plastic: [0.32, 0], paint: [0.3, 0.02], printed: [0.5, 0],
  balsa: [0.8, 0], wood: [0.65, 0], mdf: [0.85, 0], popsicle: [0.75, 0], bamboo: [0.5, 0], carbon: [0.28, 0.25], fiberglass: [0.3, 0],
  metal: [0.3, 0.92], tin: [0.32, 0.9], can: [0.28, 0.72], felt: [1, 0], duct: [0.42, 0.25], masking: [0.85, 0], foil: [0.24, 0.92],
  news: [0.9, 0], gift: [0.35, 0], stars: [0.35, 0], checker: [0.35, 0], stripes: [0.35, 0], flames: [0.35, 0], cloth: [0.65, 0], hazard: [0.4, 0],
  clay: [0.75, 0], sand: [1, 0], stone: [0.9, 0], straw: [0.35, 0], cd: [0.12, 0.85], xray: [0.18, 0], ruler: [0.2, 0], card: [0.35, 0],
  pcb: [0.4, 0.1], rubber: [0.35, 0], glass: [0.05, 0], snack: [0.4, 0.05], motor: [0.7, 0],
};

/** Solid material of a surface; `tone` replaces its color where the surface has one. */
export function surfaceMaterial(look, { tone = null, side = THREE.FrontSide, wrap = null } = {}) {
  if (look.surface === 'clear') return clearMaterial(tone || look.tint, side, { base: 0.3, edge: 0.8 });
  if (look.surface === 'glue') return clearMaterial(look.tint, side, { base: 0.5, edge: 0.85 });
  const [roughness, metalness] = PBR[look.surface] || [0.5, 0];
  const color = tone || look.tone;
  const tx = wrap ? wrapTexture(wrap, color) : surfaceTexture(look.surface, color);
  const m = new THREE.MeshPhysicalMaterial({ roughness, metalness, side, color: tx ? 0xffffff : linear(color || '#cbd5e1') });
  if (tx) { m.map = tx.map; if (tx.bump) { m.bumpMap = tx.map; m.bumpScale = tx.bump; } }
  if (['paint', 'carbon', 'gift', 'stars', 'checker', 'stripes', 'flames', 'cereal', 'carton', 'fiberglass', 'glass'].includes(look.surface)) { m.clearcoat = 0.7; m.clearcoatRoughness = 0.15; }
  if (look.surface === 'glass') { m.transparent = true; m.opacity = 0.75; }
  m.userData.tile = tx?.tile || 6;
  return m;
}

/* ------------------------------------------------------------------ */
/* Surfaces of revolution                                              */
/* ------------------------------------------------------------------ */

/**
 * Lathe surface with real scale texture coordinates.
 * rows: [[radius, height], ...]; tile: cm per texture tile, or null for one wrap (u once around, v 0..1).
 * mod(theta, y, r) can reshape the radius (petal bases, cap ridges).
 */
function lathe(rows, { seg = 48, tile = 6, mod = null, flat = false } = {}) {
  const pos = [], uv = [], idx = [];
  const rMax = Math.max(...rows.map(r => r[0]), 0.01);
  const nu = tile ? Math.max(1, Math.round(2 * Math.PI * rMax / tile)) : 1;
  let along = 0;
  const total = rows.reduce((s, r, i) => s + (i ? Math.hypot(r[0] - rows[i - 1][0], r[1] - rows[i - 1][1]) : 0), 0) || 1;
  rows.forEach(([r, y], j) => {
    if (j) along += Math.hypot(r - rows[j - 1][0], y - rows[j - 1][1]);
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI * 2;
      const q = mod ? mod(th, y, r) : r;
      pos.push(q * Math.cos(th), y, -q * Math.sin(th));
      uv.push(i / seg * nu, tile ? along / tile : along / total);
    }
  });
  const w = seg + 1;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  if (!flat) {
    // Same normal on both sides of the seam.
    const n = g.attributes.normal;
    for (let j = 0; j < rows.length; j++) {
      const a = j * w, b = a + seg;
      const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

/** Outline rows of an item between two heights, with extra rows where the shape needs them. */
function outlineRows(item, a, b, step = null) {
  const ys = [a, ...item.profile.map(p => p[1]).filter(y => y > a + 0.01 && y < b - 0.01), b];
  if (step) for (let y = a + step; y < Math.min(b, step * 24); y += step) ys.push(y);
  return [...new Set(ys.map(y => +y.toFixed(3)))].sort((p, q) => p - q).map(y => [outlineRadius(item, y), y]);
}

/** Five-foot (petaloid) base of soda bottles. */
function petals(R) {
  const top = 0.62 * R;
  return (th, y, r) => {
    if (y >= top) return r;
    const k = (1 - y / top) ** 1.3;
    const valley = (0.5 + 0.5 * Math.cos(5 * th)) ** 3;
    return r * (1 - 0.34 * k * valley);
  };
}

function add(group, geo, mat, extra = {}) {
  const m = new THREE.Mesh(geo, mat);
  Object.assign(m.userData, extra);
  group.add(m);
  return m;
}

/** Tape or paint look of a finish item, or null. */
const finishOf = (p) => (p.finish ? getItem(p.finish) : null);

/**
 * Model of a piece (a slice of an item), centered on its own middle: the group's origin is at half
 * of its length on the axis. `flip` is baked in, so +y always points to the nose of the rocket.
 */
export function buildPiece(p, { seg = 56 } = {}) {
  const item = getItem(p.item), info = pieceInfo(p), look = item.look;
  const inner = new THREE.Group();
  const { y0, y1 } = p;
  const fin = finishOf(p);
  const base = y0 < 0.05, top = y1 > item.H - 0.05;

  if (item.bottle) bottle(inner, p, item, { seg, fin, base, top });
  else {
    const wrap = !fin && (look.label || (look.surface === 'snack' ? 'snack' : null));
    const useLook = fin ? fin.look : look;
    const mat = surfaceMaterial(useLook, { wrap });
    const rows = outlineRows(item, y0, y1);
    if (item.nose && !item.openBottom && base && rows[0][0] > 0.05) rows.unshift([0.001, y0]);
    else if (item.nose && !item.openBottom && !base) rows.unshift([0.001, y0]);
    if (item.nose && !item.openBottom && !top) rows.push([0.001, y1]);
    const geo = lathe(rows, { seg, tile: wrap ? null : mat.userData.tile });
    if (wrap) wrapV(geo, y0 / item.H, y1 / item.H, rows);
    if (useLook.surface === 'clear' || mat.userData.clear) {
      const back = add(inner, geo, surfaceMaterial(useLook, { side: THREE.BackSide })); back.renderOrder = 1;
      add(inner, geo, mat).renderOrder = 3;
    } else add(inner, geo, mat);
    if (look.stripes || look.dots) decor(inner, item, y0, y1, look);
    if (!info.solid) {
      inside(inner, item, p, info, look, seg);
      if (item.closedBottom && base) lid(inner, outlineRadius(item, 0), 0, look, -1, seg);
      if (item.closedTop && !item.nose && top) canTop(inner, item, look, seg);
    }
  }
  inner.position.y = p.flip ? (y0 + y1) / 2 : -(y0 + y1) / 2;
  if (p.flip) inner.rotation.x = Math.PI;
  const g = new THREE.Group();
  g.add(inner);
  return g;
}

function wrapV(geo, v0, v1, rows) {
  // v follows the height of the object, so a cut can keeps its part of the print.
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  const a = rows[0][1], b = rows[rows.length - 1][1];
  for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + (v1 - v0) * (pos.getY(i) - a) / Math.max(0.001, b - a));
}

function inside(g, item, p, info, look, seg) {
  const t = Math.max(0.03, item.wall / 10);
  const { y0, y1 } = p;
  const innerLook = ['spiral', 'plastic', 'foam', 'bamboo', 'carbon', 'fiberglass', 'printed', 'clear'].includes(look.surface) ? look
    : look.surface === 'can' || look.surface === 'tin' ? { surface: 'metal' } : { surface: 'cardstock', tone: '#d9cdb8' };
  const rows = outlineRows(item, y0, y1).map(([r, y]) => [Math.max(0.05, r - t), y]);
  const mat = surfaceMaterial(innerLook, { side: THREE.BackSide });
  add(g, lathe(rows, { seg, tile: mat.userData.tile }), mat, { decoration: true });
  const rim = surfaceMaterial(innerLook, { side: THREE.DoubleSide });
  for (const y of [y0, y1]) {
    const r = outlineRadius(item, y);
    if ((y === y0 && y0 < 0.05 && item.closedBottom) || (y === y1 && y1 > item.H - 0.05 && item.closedTop)) continue;
    add(g, lathe([[Math.max(0.05, r - t), y], [r, y]], { seg, tile: rim.userData.tile }), rim, { decoration: true });
  }
}

function lid(g, r, y, look, dir, seg) {
  const metal = look.surface === 'can' || look.surface === 'tin' || look.surface === 'snack';
  const mat = surfaceMaterial(metal ? { surface: 'metal' } : { surface: 'cardstock', tone: '#cbb893' }, { side: THREE.DoubleSide });
  const rows = [[0.001, y - dir * 0.9], [r * 0.5, y - dir * 0.7], [r * 0.85, y - dir * 0.2], [r, y]];
  add(g, lathe(rows, { seg, tile: mat.userData.tile }), mat, { decoration: true });
}

function canTop(g, item, look, seg) {
  const r = outlineRadius(item, item.H), y = item.H, mat = surfaceMaterial({ surface: 'metal' }, { side: THREE.DoubleSide });
  add(g, lathe([[r, y], [r * 1.02, y + 0.12], [r * 0.93, y + 0.1], [r * 0.9, y - 0.35], [0.001, y - 0.3]], { seg, tile: 6 }), mat, { decoration: true });
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 20), mat);
  tab.scale.set(1, 1.6, 0.5); tab.rotation.x = Math.PI / 2; tab.position.set(0, y - 0.2, 0.35); tab.userData.decoration = true;
  g.add(tab);
}

function decor(g, item, y0, y1, look) {
  const mat = surfaceMaterial({ surface: look.dots ? 'gift' : 'stripes' }, {});
  const a = Math.max(y0, item.H * 0.3), b = Math.min(y1, item.H * 0.5);
  if (b - a < 0.4) return;
  add(g, lathe(outlineRows(item, a, b).map(([r, y]) => [r + 0.03, y]), { tile: mat.userData.tile }), mat, { decoration: true });
}

function bottle(g, p, item, { seg, fin, base, top }) {
  const { y0, y1 } = p, look = item.look, R = item.R;
  const mod = look.petals && base ? petals(R) : null;
  const rows = outlineRows(item, y0, y1, mod ? 0.03 * R : null);
  if (base) {
    const r0 = rows[0][0];
    rows.unshift([0.001, 0.1 * R], [r0 * 0.4, 0.085 * R], [r0 * 0.75, 0.04 * R], [r0 * 0.93, 0.008 * R]);
  }
  const s = mod ? Math.max(seg, 80) : seg;
  if (fin) {
    const mat = surfaceMaterial(fin.look, { side: THREE.DoubleSide });
    add(g, lathe(rows, { seg: s, mod, tile: mat.userData.tile }), mat);
  } else {
    const geo = lathe(rows, { seg: s, mod, tile: 6 });
    const thick = item.wall > 0.5;
    const o = thick ? { base: 0.26, edge: 0.85 } : { base: 0.13, edge: 0.7 };
    add(g, geo, clearMaterial(look.tint, THREE.BackSide, o)).renderOrder = 1;
    add(g, geo, clearMaterial(look.tint, THREE.FrontSide, o)).renderOrder = 4;
    // The cut or mouth edge catches the light.
    for (const [y, closed] of [[y0, base], [y1, false]]) {
      if (closed) continue;
      const r = outlineRadius(item, y);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, seg), clearMaterial('#ffffff', THREE.FrontSide, { base: 0.55, edge: 0.95 }));
      rim.rotation.x = Math.PI / 2; rim.position.y = y; rim.renderOrder = 5; rim.userData.decoration = true;
      g.add(rim);
    }
  }
  const H = item.H, nr = outlineRadius(item, H);
  // Support ring and threads
  if (y1 > H - 2.0) {
    const nm = clearMaterial(look.tint, THREE.DoubleSide, { base: 0.4, edge: 0.9 });
    if (y0 < H - 2.2) add(g, lathe([[nr, H - 2.25], [nr + 0.36, H - 2.2], [nr + 0.36, H - 2.05], [nr, H - 2]], { seg: 40, tile: 6 }), nm, { decoration: true }).renderOrder = 5;
    if (top && !p.cap) {
      const pts = [];
      for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2 * 2.4; pts.push(new THREE.Vector3((nr + 0.05) * Math.cos(a), H - 0.35 - i / 80 * 1.05, (nr + 0.05) * Math.sin(a))); }
      const th = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.07, 6), nm);
      th.renderOrder = 5; th.userData.decoration = true; g.add(th);
    }
    if (top && p.cap) g.add(cap(nr + 0.14, look.cap, H));
  }
  // Paper-thin printed label around the straight part
  if (look.label && p.label && !fin) {
    const la = Math.max(y0 + 0.01, H * 0.36), lb = Math.min(y1 - 0.01, H * 0.36 + Math.min(H * 0.26, R * 1.45));
    if (lb - la > 0.5) {
      const full = [H * 0.36, H * 0.36 + Math.min(H * 0.26, R * 1.45)];
      const rr = outlineRows(item, la, lb).map(([r, y]) => [r + 0.035, y]);
      for (const side of [THREE.FrontSide, THREE.BackSide]) {
        const geo = lathe(rr, { seg, tile: null });
        wrapV(geo, (la - full[0]) / (full[1] - full[0]), (lb - full[0]) / (full[1] - full[0]), rr);
        const mat = surfaceMaterial({ surface: 'cereal' }, { side, wrap: look.label });
        if (side === THREE.BackSide) { mat.map = null; mat.color = linear('#cfd4da'); }
        add(g, geo, mat, { decoration: true });
      }
    }
  }
}

function cap(r, color, H) {
  const g = new THREE.Group();
  g.name = 'cap';
  const mat = surfaceMaterial({ surface: 'plastic', tone: color });
  const ridges = (th, y, q) => (q > r - 0.02 && y > H - 1.35 && y < H + 0.05 ? q + 0.045 * (Math.cos(th * 60) > 0 ? 1 : 0) : q);
  add(g, lathe([[r, H - 1.7], [r + 0.02, H - 1.4], [r, H - 1.35], [r, H - 1.3], [r, H + 0.02], [r - 0.08, H + 0.12], [0.001, H + 0.12]], { seg: 120, tile: 6, mod: ridges }), mat, { decoration: true });
  return g;
}

/** Water or vinegar inside a mouth-down bottle: `f` is the filled fraction (0..1). */
export function buildLiquid(p, f, kind = 'water') {
  const item = getItem(p.item);
  const g = new THREE.Group();
  if (f <= 0) return g;
  // Mouth down: the liquid fills from the neck (y = H) toward the base.
  let v = 0, y = item.H - 0.1;
  const target = item.vol * 1000 * f, d = 0.1;
  while (y > 0.3 && v < target) { v += Math.PI * outlineRadius(item, y) ** 2 * d; y -= d; }
  const rows = outlineRows(item, y, item.H - 0.1).map(([r, h]) => [Math.max(0.05, r - 0.08), h]);
  rows.unshift([0.001, y]);
  const m = clearMaterial(kind === 'vinegar' ? '#dfa53a' : '#4fb4f0', THREE.FrontSide, { base: 0.42, edge: 0.78 });
  const mesh = add(g, lathe(rows, { tile: 6 }), m);
  mesh.renderOrder = 2;
  mesh.position.y = p.flip ? 0 : 0;
  const inner = new THREE.Group();
  inner.add(mesh);
  inner.rotation.x = p.flip ? Math.PI : 0;
  inner.position.y = p.flip ? item.H / 2 : -item.H / 2;
  g.add(inner);
  return g;
}

/* ------------------------------------------------------------------ */
/* Sheets, fins                                                        */
/* ------------------------------------------------------------------ */

/** Flat part cut from a sheet: `pts` [[x, y], ...] in cm, centered on its thickness. */
export function buildPlate(sheet, pts, color = null) {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const t = sheet.thickness / 10;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 8 });
  geo.translate(0, 0, -t / 2);
  const tone = color || sheet.look.tone;
  const face = surfaceMaterial(sheet.look, { tone, side: THREE.DoubleSide });
  const edgeTx = edgeTexture(sheet.look.surface, tone);
  const edge = edgeTx ? new THREE.MeshStandardMaterial({ map: edgeTx.map, roughness: 0.8, side: THREE.DoubleSide }) : face.clone();
  if (!edgeTx && !face.userData.clear && face.map) { edge.color = linear('#d6dbe2'); }
  if (face.userData.clear) { edge.onBeforeCompile = face.onBeforeCompile; edge.customProgramCacheKey = face.customProgramCacheKey; }
  const uv = geo.attributes.uv, tile = face.userData.tile || 6;
  // Faces come first in the extruded geometry, then the sides (u along the edge, v = thickness).
  const sideStart = geo.groups[1]?.start ?? uv.count;
  for (let i = 0; i < uv.count; i++) {
    if (i < sideStart) uv.setXY(i, uv.getX(i) / tile + 0.5, uv.getY(i) / tile + 0.5);
    else uv.setXY(i, uv.getX(i) / (edgeTx?.tile || 6), (uv.getY(i) + t / 2) / t);
  }
  const m = new THREE.Mesh(geo, [face, edge]);
  if (face.userData.clear) m.renderOrder = 4;
  return m;
}

/**
 * One fin standing on the body: the root runs along -y from y = 0 (its front end) and the span
 * goes along +x starting at the skin. Includes the glue line. `line` is the curve of the body under
 * a molded fin (see shapes.js), in the coordinates of the root.
 */
export function buildFin(sheet, points, color, fix = null, line = null) {
  const g = new THREE.Group();
  const front = Math.min(...points.filter(q => q[1] <= 0.01).map(q => q[0]));
  // Outline [along root, span] -> [x = span, y = -along]
  const outline = line ? moldOutline(points, line.map(([a, s]) => [a + front, s - 0.1])) : points.map(([a, s]) => [a, s <= 0.01 ? -0.1 : s]);
  g.add(buildPlate(sheet, outline.map(([a, s]) => [s, -a]), color));
  if (fix && line) {
    // Tape or glue goes along the curve, in short straight stretches.
    const t = sheet.thickness / 10, mat = surfaceMaterial(fix.look, fix.bead ? {} : { side: THREE.DoubleSide });
    const step = Math.max(1, Math.round(line.length / 14));
    for (let i = 0; i + step < line.length; i += step) {
      const [a0, s0] = line[i], [a1, s1] = line[i + step], L = Math.hypot(a1 - a0, s1 - s0), tilt = Math.atan2(s1 - s0, a1 - a0);
      const r = fix.thin ? 0.07 : 0.17;
      const geo = fix.bead ? new THREE.CylinderGeometry(r, r, L * 1.04, 8) : new THREE.PlaneGeometry(1.1, L * 1.04);
      if (!fix.bead) scaleUV(geo, 1.1 / mat.userData.tile, L / mat.userData.tile);
      for (const z of [-1, 1]) {
        const m = new THREE.Mesh(geo, mat), out = fix.bead ? 0.05 : 0.42;
        m.position.set((s0 + s1) / 2 + out * Math.cos(tilt), -front - (a0 + a1) / 2 + out * Math.sin(tilt), z * (t / 2 + (fix.bead ? 0.06 : 0.03)));
        m.rotation.z = tilt; m.userData.decoration = true; m.renderOrder = 5; g.add(m);
      }
    }
  } else if (fix) {
    const root = points.filter(q => q[1] <= 0.01).map(q => q[0]);
    const a = Math.min(...root), L = Math.max(...root) - a, t = sheet.thickness / 10;
    if (fix.bead) {
      const geo = new THREE.CylinderGeometry(fix.thin ? 0.07 : 0.17, fix.thin ? 0.07 : 0.17, L, 8);
      for (const z of [-1, 1]) { const m = new THREE.Mesh(geo, surfaceMaterial(fix.look)); m.position.set(0.05, -a - L / 2, z * (t / 2 + 0.06)); m.userData.decoration = true; m.renderOrder = 5; g.add(m); }
    } else {
      for (const z of [-1, 1]) {
        const pl = new THREE.PlaneGeometry(1.1, L * 0.92), mat = surfaceMaterial(fix.look, { side: THREE.DoubleSide });
        scaleUV(pl, 1.1 / mat.userData.tile, L / mat.userData.tile);
        const m = new THREE.Mesh(pl, mat);
        m.position.set(0.42, -a - L / 2, z * (t / 2 + 0.03)); m.userData.decoration = true; m.renderOrder = 5; g.add(m);
      }
    }
  }
  return g;
}

function scaleUV(geo, u, v) { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); }

/* ------------------------------------------------------------------ */
/* Tape, guides, weights, motor, parachute                             */
/* ------------------------------------------------------------------ */

/** Band of tape (or a bead of glue) around a joint, centered at y = 0; r1 is the radius above, r2 below. */
export function buildBand(fix, r1, r2) {
  const g = new THREE.Group();
  if (fix.bead) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(Math.min(r1, r2) + (fix.thin ? 0.03 : 0.08), fix.thin ? 0.06 : 0.15, 8, 60), surfaceMaterial(fix.look));
    m.rotation.x = Math.PI / 2; m.renderOrder = 5; g.add(m);
    return g;
  }
  const w = fix.width / 2, mat = surfaceMaterial(fix.look, { side: THREE.DoubleSide });
  const o = 0.09;
  const m = add(g, lathe([[r2 + o, -w], [r2 + o, -0.12], [r1 + o, 0.12], [r1 + o, w]], { tile: mat.userData.tile || 3 }), mat);
  m.renderOrder = 5;
  return g;
}

export function buildGuide(item) {
  const g = new THREE.Group();
  const mat = surfaceMaterial(item.look, { side: THREE.DoubleSide }), r = item.diameter / 2;
  add(g, lathe([[r, -item.length / 2], [r, item.length / 2], [r - item.wall / 10, item.length / 2], [r - item.wall / 10, -item.length / 2]], { seg: 20, tile: mat.userData.tile || 3 }), mat);
  return g;
}

function blob(r, h, seed, look, rough = 0.12) {
  const geo = new THREE.SphereGeometry(1, 28, 20), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + rough * (Math.sin(x * 3 + seed) * Math.cos(z * 4 + seed * 2) + 0.5 * Math.sin(y * 6 + seed));
    p.setXYZ(i, x * r * k, y * h / 2 * k, z * r * k);
  }
  geo.computeVertexNormals();
  scaleUV(geo, 2, 1);
  return new THREE.Mesh(geo, surfaceMaterial(look));
}

/** A nose weight that fills radius r and length len, centered at the origin. */
export function buildWeight(item, grams, r, len) {
  const g = new THREE.Group(), look = item.look;
  const n = Math.max(1, Math.round(grams / item.unit));
  const metal = () => surfaceMaterial(look);
  const scatter = (make, size, max = 40) => {
    const count = Math.min(max, n), geo = make(), mat = surfaceMaterial(look);
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, q = Math.sqrt((i + 0.5) / count) * Math.max(0, r - size);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(q * Math.cos(a), -len / 2 + size + ((i * 0.618) % 1) * Math.max(0, len - 2 * size), q * Math.sin(a));
      m.rotation.set(i * 1.7, i * 2.3, i);
      g.add(m);
    }
  };
  const size = (vol) => Math.cbrt(vol * 3 / (4 * Math.PI));
  switch (item.shape) {
    case 'balloon': {
      const b = blob(r, len, 1, look, 0.02); b.material.clearcoat = 1; g.add(b);
      const knot = new THREE.Mesh(new THREE.ConeGeometry(r * 0.16, r * 0.35, 12), surfaceMaterial(look)); knot.position.y = len / 2 + r * 0.05; knot.rotation.x = Math.PI; g.add(knot);
      break;
    }
    case 'grains': g.add(blob(r, len, 3, { surface: 'sand', tone: '#f5efdc' }, 0.05)); break;
    case 'nuts': scatter(() => { const s = size(item.unit / 7.8 * 1.6); const geo = new THREE.TorusGeometry(s, s * 0.45, 4, 6); return geo; }, 0.7); break;
    case 'washers': scatter(() => new THREE.TorusGeometry(0.7, 0.28, 4, 24).scale(1, 1, 0.3), 0.8); break;
    case 'coins': {
      const count = Math.min(40, n), per = Math.max(1, Math.floor((r / 1.25) ** 2 * 0.8));
      const geo = new THREE.CylinderGeometry(1.25, 1.25, 0.18, 32), mat = metal();
      for (let i = 0; i < count; i++) { const m = new THREE.Mesh(geo, mat), a = (i % per) * 2.4; const q = per > 1 ? Math.max(0, r - 1.3) : 0; m.position.set(q * Math.cos(a), -len / 2 + 0.1 + Math.floor(i / per) * 0.2, q * Math.sin(a)); m.rotation.y = i; g.add(m); }
      break;
    }
    case 'marbles': { const s = Math.min(r * 0.9, size(item.unit / (item.id === 'marbles' ? 2.5 : 11))); scatter(() => new THREE.SphereGeometry(s, 20, 14), s); break; }
    case 'pebbles': { const s = size(item.unit / 2.6); for (let i = 0; i < Math.min(24, n); i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n) * Math.max(0, r - s); const b = blob(s, s * 1.5, i * 3, look, 0.22); b.position.set(q * Math.cos(a), -len / 2 + s + ((i * 0.618) % 1) * Math.max(0, len - 2 * s), q * Math.sin(a)); g.add(b); } break; }
    case 'bolt': {
      const mat = metal();
      for (let i = 0; i < Math.min(6, n); i++) {
        const b = new THREE.Group(), L = Math.min(4.5, len * 1.6 + 1);
        b.add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, L, 16), mat));
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.6, 6), mat); head.position.y = L / 2; b.add(head);
        for (let k = 0; k < 9; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 5, 18), mat); t.rotation.x = Math.PI / 2; t.position.y = -L / 2 + 0.2 + k * 0.28; b.add(t); }
        b.position.set((i % 3 - (n > 1 ? 1 : 0)) * 1.1 * (n > 1 ? 1 : 0), 0, Math.floor(i / 3) * 1.2);
        g.add(b);
      }
      break;
    }
    case 'battery': {
      for (let i = 0; i < Math.min(5, n); i++) {
        const b = new THREE.Group();
        b.add(new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.71, 3.4, 24), surfaceMaterial(look)));
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.3, 24), surfaceMaterial({ surface: 'metal', tone: '#c98a3c' })); top.position.y = 1.4; b.add(top);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.25, 16), surfaceMaterial({ surface: 'metal' })); tip.position.y = 2.15; b.add(tip);
        const a = i * 2 * Math.PI / Math.max(1, n); if (n > 1) b.position.set(0.95 * Math.cos(a), 0, 0.95 * Math.sin(a));
        g.add(b);
      }
      break;
    }
    case 'egg': { const e = blob(2.2, 5.7, 0, look, 0); const q = e.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 - q.getY(i) * 0.055; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } e.geometry.computeVertexNormals(); g.add(e); break; }
    case 'board': { const cam = item.id === 'camera'; const b = new THREE.Mesh(new THREE.BoxGeometry(cam ? 2.6 : 1.8, cam ? 5 : 4, cam ? 1.6 : 0.5), surfaceMaterial(look)); g.add(b); if (cam) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.4, 24), surfaceMaterial({ surface: 'glass', tone: '#1e3a8a' })); l.rotation.x = Math.PI / 2; l.position.set(0, 1.5, 0.9); g.add(l); } break; }
    default: g.add(blob(r, len, grams * 0.1 + 1, look));
  }
  g.traverse(o => { if (o.isMesh) o.userData.decoration = true; });
  return g;
}

/** Commercial motor with a printed case; nozzle at -y. */
export function buildMotor(d, L, tone) {
  const g = new THREE.Group(), r = d / 2;
  const mat = surfaceMaterial({ surface: 'motor', tone }, { wrap: 'motor' });
  add(g, lathe([[r, -L / 2], [r, L / 2]], { seg: 32, tile: null }), mat);
  const clay = surfaceMaterial({ surface: 'clay', tone: '#6b6257' }, { side: THREE.DoubleSide });
  add(g, lathe([[r * 0.25, -L / 2 + 0.6], [r * 0.7, -L / 2], [r, -L / 2]], { seg: 32, tile: 3 }), clay);
  add(g, lathe([[r, L / 2], [0.001, L / 2]], { seg: 32, tile: 3 }), clay);
  return g;
}

/** Open canopy with its lines, for the shelf. */
export function buildCanopy(item, D = 14) {
  const g = new THREE.Group();
  const mat = surfaceMaterial(item.look, { side: THREE.DoubleSide });
  if (item.streamer) {
    const geo = new THREE.PlaneGeometry(item.width, 30, 1, 40), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 0.55) * 1.6);
    geo.computeVertexNormals(); scaleUV(geo, item.width / mat.userData.tile, 30 / mat.userData.tile);
    add(g, geo, mat);
    return g;
  }
  const R = D / 2, rows = Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI * 0.48; return [Math.max(0.01, R * Math.sin(a)), R * 0.75 * Math.cos(a)]; }).reverse();
  add(g, lathe(rows, { seg: 64, tile: 5, mod: (th, y, r) => r * (1 - 0.06 * Math.abs(Math.sin(th * 4))) }), mat);
  const line = new THREE.LineBasicMaterial({ color: 0xe5e7eb });
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2;
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(R * 0.99 * Math.cos(a), R * 0.1, R * 0.99 * Math.sin(a)), new THREE.Vector3(0, -R * 1.3, 0)]), line));
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Tools and shelf models                                              */
/* ------------------------------------------------------------------ */

/** Utility knife; the tip of the blade is at the origin and the handle goes along +x. */
export function buildKnife() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 2, 1.1), surfaceMaterial({ surface: 'plastic', tone: '#f59e0b' })); body.position.x = 9.2; g.add(body);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(6, 2.15, 1.25), surfaceMaterial({ surface: 'plastic', tone: '#1f2937' })); grip.position.x = 11; g.add(grip);
  const shape = new THREE.Shape(); shape.moveTo(0, -0.9); shape.lineTo(3.4, -0.9); shape.lineTo(3.4, 0.9); shape.lineTo(1.4, 0.9); shape.closePath();
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }), surfaceMaterial({ surface: 'metal' }, { side: THREE.DoubleSide })));
  return g;
}

function sprayCan(look) {
  const g = new THREE.Group();
  add(g, lathe([[2.6, 0], [2.6, 12]], { tile: 5 }), surfaceMaterial(look));
  add(g, lathe([[2.65, -0.3], [2.65, 0.3]], { tile: 6 }), surfaceMaterial({ surface: 'metal' }));
  add(g, lathe([[2.6, 12], [2.3, 13], [1.2, 13.8], [1.2, 14.1], [0.01, 14.1]], { tile: 6 }), surfaceMaterial({ surface: 'metal' }));
  add(g, lathe([[0.8, 14.1], [0.8, 15.2], [0.01, 15.3]], { tile: 6 }), surfaceMaterial({ surface: 'plastic', tone: '#f8fafc' }));
  return g;
}

function roll(item) {
  const g = new THREE.Group(), w = item.width;
  const mat = surfaceMaterial(item.look, { side: THREE.DoubleSide });
  const m = add(g, lathe([[4.6, -w / 2], [4.6, w / 2], [3.4, w / 2]], { tile: mat.userData.tile || 3 }), mat);
  m.renderOrder = 3;
  add(g, lathe([[3.4, w / 2], [3.3, w / 2], [3.3, -w / 2], [3.4, -w / 2], [4.6, -w / 2]], { tile: 6 }), surfaceMaterial({ surface: 'spiral' }, { side: THREE.DoubleSide }));
  g.rotation.set(1.05, 0, 0.3);
  return g;
}

function gluePack(item) {
  const g = new THREE.Group();
  if (item.id === 'hotGlue') {
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 15, 20), surfaceMaterial(item.look)); m.position.set(i * 1.35 - 2, i % 2 * 0.8, 0); m.rotation.z = 0.12; m.renderOrder = 3; g.add(m); }
    return g;
  }
  const tone = { silicone: '#cbd5e1', superGlue: '#0ea5e9', epoxyGlue: '#facc15' }[item.id];
  add(g, lathe([[2.4, 0], [2.4, 11], [0.6, 12.5], [0.35, 16], [0.01, 16]], { tile: 6 }), surfaceMaterial({ surface: 'plastic', tone }));
  add(g, lathe([[2.44, 3], [2.44, 8.5]], { tile: 5 }), surfaceMaterial({ surface: 'plastic', tone: '#f8fafc' }));
  return g;
}

/** Model shown on the shelf for any catalogue item. */
export function buildShelfModel(item) {
  switch (item.kind) {
    case 'body': {
      // Long tubes show only a stretch, big enough to see the material.
      const long = item.H > item.R * 9;
      const g = buildPiece({ item: item.id, y0: 0, y1: long ? item.R * 7 : item.H, flip: false, cap: true, label: true, finish: null }, { seg: 40 });
      g.rotation.set(long ? 0.35 : 0, 0.28, long ? -0.45 : 0, 'ZXY');
      return g;
    }
    case 'sheet': {
      const g = new THREE.Group();
      const round = item.id === 'cd';
      const pts = round ? Array.from({ length: 48 }, (_, i) => [6 * Math.cos(i / 48 * 6.283), 6 * Math.sin(i / 48 * 6.283)]) : [[-6, -4.5], [6, -4.5], [6, 4.5], [-6, 4.5]];
      const m = buildPlate({ ...item, thickness: Math.max(item.thickness, 1) * 1.6 }, pts);
      if (round) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.4, 24), new THREE.MeshBasicMaterial({ color: 0x1e293b })); h.rotation.x = Math.PI / 2; g.add(h); }
      g.add(m); g.rotation.set(-0.35, 0.45, 0.06);
      return g;
    }
    case 'weight': return buildWeight(item, item.payload ? item.start : Math.max(item.start, item.unit * 6), 2.4, item.shape === 'coins' ? 2.4 : 3.6);
    case 'chute': return buildCanopy(item);
    case 'fix': return item.bead ? gluePack(item) : roll(item);
    case 'guide': { const g = new THREE.Group(); for (let i = 0; i < (item.id === 'pvcRing' ? 1 : 3); i++) { const m = buildGuide(item); m.position.set(i * item.diameter * 1.6, 0, 0); m.rotation.z = -0.5 + i * 0.12; g.add(m); } return g; }
    case 'finish': {
      if (item.can) return sprayCan(item.look);
      const g = new THREE.Group(), mat = surfaceMaterial(item.look, { side: THREE.DoubleSide });
      add(g, lathe([[2, -7], [2, 7]], { tile: mat.userData.tile }), mat);
      const flap = new THREE.PlaneGeometry(7, 14); scaleUV(flap, 7 / mat.userData.tile, 14 / mat.userData.tile);
      const f = add(g, flap, mat); f.position.set(3.4, 0, 1.4); f.rotation.y = -0.35; g.rotation.z = 0.35;
      return g;
    }
    case 'motor': return buildMotor(1.8, 7, item.look.tone);
    case 'water': {
      const g = new THREE.Group();
      const p = { item: 'pet2', y0: 0, y1: getItem('pet2').H, flip: true, cap: false, label: false, finish: null };
      g.add(buildPiece(p, { seg: 40 })); g.add(buildLiquid(p, 0.45));
      return g;
    }
    case 'vinegar': {
      const g = new THREE.Group();
      const p = { item: 'pet600', y0: 0, y1: getItem('pet600').H, flip: false, cap: true, label: false, finish: null };
      const liq = buildLiquid({ ...p, flip: true }, 0.8, 'vinegar'); liq.rotation.x = Math.PI; g.add(liq);
      const bottle2 = buildPiece(p, { seg: 40 }); g.add(bottle2);
      const box = new THREE.Mesh(new THREE.BoxGeometry(8, 11, 4), surfaceMaterial({ surface: 'plastic', tone: '#f97316' })); box.position.set(8, -5.6, 1); box.rotation.y = -0.3; g.add(box);
      const lab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4, 4.1), surfaceMaterial({ surface: 'plastic', tone: '#f8fafc' })); lab.position.copy(box.position); lab.rotation.y = -0.3; g.add(lab);
      return g;
    }
    default: return new THREE.Group();
  }
}

/** Frees the geometries and materials of a model (textures are shared and stay). */
export function disposeModel(obj) {
  obj.traverse(o => {
    o.geometry?.dispose?.();
    for (const m of [].concat(o.material || [])) m.dispose?.();
  });
}
