/**
 * Workbench model: what is on the bench and how it becomes a rocket. No DOM, no three.js.
 *
 * doc = {
 *   pieces: { [id]: { id, item, y0, y1, flip, cap, label, finish, slide, x?, z? } },
 *   stack: [ids from nose to tail], loose: [ids on the bench],
 *   sides: [{ id, stack: [ids], count, on: pieceId, motor }],
 *   fins:  [{ id, sheet, color, points, count, on: pieceId, offset, angle, molded }],
 *   weights: [{ id, item, grams }], chute: { item, size } | null, guide: itemId | null,
 *   fix: itemId of the tape or glue in use,
 *   noSkirt: true when the builder chose molded fins instead of a skirt,
 *   power: { kind: 'water' | 'vinegar' | 'motor' | null, waterPct, psi, motor, delay, spliced },
 *   tuned: { bottle, pet, motor, finish } settings made in the editor that the bench has no tool for,
 * }
 *
 * A piece is a slice y0..y1 (cm) of the outline of its catalogue item. `flip` turns it upside down:
 * an uncut bottle is flipped, because rockets fly with the mouth down.
 * "s" is always the distance in cm from the nose end of the piece.
 */
import { markBuilt } from '../core/bench-parts.js';
import { shapeRadius } from '../core/shapes.js';
import { DEFAULT_LIQUID_C } from '../physics/bottle-gas.js';
import { bakingSodaForLimit, bottleLimitPSI } from '../physics/bottle-limits.js';
import { CATALOG, getItem } from './catalog.js';

let counter = 0;
const uid = (p) => `${p}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export function emptyDoc() {
  return {
    v: 1, name: '', pieces: {}, stack: [], loose: [], sides: [], fins: [], weights: [], chute: null, guide: null,
    fix: 'ductTape', power: { kind: null, waterPct: 35, psi: 80, motor: null, delay: 5, spliced: false },
  };
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** Radius of the item's outline at height y (cm). */
export function outlineRadius(item, y) {
  const p = item.profile;
  if (y <= p[0][1]) return p[0][0];
  for (let i = 1; i < p.length; i++) {
    if (y <= p[i][1]) {
      const [r0, a] = p[i - 1], [r1, b] = p[i];
      return b - a < 1e-9 ? r1 : r0 + (r1 - r0) * (y - a) / (b - a);
    }
  }
  return p[p.length - 1][0];
}

/** Material is thicker at the neck finish and the base of a blown bottle. */
function thicknessFactor(item, y) {
  if (!item.bottle) return 1;
  if (y > item.H - 2.7) return 7;
  if (y > item.H - 4.5) return 2.2;
  return y < 1.2 ? 2.4 : y < item.R * 0.5 ? 1.5 : 1;
}

/** Mass (g) and center (height) of the slice a..b. End disks count for closed objects. */
function sliceMass(item, a, b) {
  const n = 160;
  const integrate = (from, to) => {
    let m = 0, mom = 0;
    const d = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const y = from + (i + 0.5) * d;
      const r0 = outlineRadius(item, y - d / 2), r1 = outlineRadius(item, y + d / 2);
      const solid = !item.bottle && !item.openBottom && item.nose;
      const dm = solid ? Math.PI * ((r0 + r1) / 2) ** 2 * d : 2 * Math.PI * ((r0 + r1) / 2) * Math.hypot(d, r1 - r0) * thicknessFactor(item, y);
      m += dm; mom += dm * y;
    }
    const disk = (y, r) => { const dm = Math.PI * r * r * (item.bottle ? 2.4 : 1); m += dm; mom += dm * y; };
    if (item.closedBottom && from < 0.05) disk(0, outlineRadius(item, 0));
    if (item.closedTop && !item.bottle && !item.nose && to > item.H - 0.05) disk(item.H, outlineRadius(item, item.H));
    return { m, mom };
  };
  const whole = integrate(0, item.H), part = integrate(a, b);
  return { mass: item.mass * part.m / whole.m, y: part.m > 0 ? part.mom / part.m : (a + b) / 2 };
}

const CAP_MASS = 2.4;

export function newPiece(item, over = {}) {
  return { id: uid('pc'), item: item.id, y0: 0, y1: item.H, flip: !!item.bottle || (!!item.closedBottom && !item.closedTop), cap: !!item.bottle, label: !!item.look.label, finish: null, slide: 0, ...over };
}

const cache = new Map();
/** Everything derived from a piece: length, radii, open ends, mass and center of gravity. */
export function pieceInfo(p) {
  const item = getItem(p.item);
  const key = `${p.item}|${p.y0}|${p.y1}|${p.flip}|${p.cap}`;
  let info = cache.get(key);
  if (!info) {
    const L = p.y1 - p.y0;
    // Its own copy: the piece may be turned or cut later, while the cache keeps this entry.
    const { y0, y1, flip } = p;
    const yAt = (s) => (flip ? y0 + s : y1 - s);
    const rAt = (s) => outlineRadius(item, yAt(Math.max(0, Math.min(L, s))));
    const hasMouth = !!item.bottle && p.y1 > item.H - 0.05;
    const lowOpen = p.y0 > 0.05 || !item.closedBottom && !(item.nose && !item.openBottom);
    const highOpen = p.y1 < item.H - 0.05 || !item.closedTop;
    const { mass, y } = sliceMass(item, p.y0, p.y1);
    let rMax = 0;
    for (let i = 0; i <= 60; i++) rMax = Math.max(rMax, rAt(L * i / 60));
    const capMass = p.cap && hasMouth ? CAP_MASS : 0;
    const m = mass + capMass;
    const yc = (mass * y + capMass * item.H) / m;
    info = {
      item, L, rAt, rMax, hasMouth, whole: p.y0 < 0.05 && p.y1 > item.H - 0.05,
      openFore: p.flip ? lowOpen : highOpen, openAft: p.flip ? highOpen : lowOpen,
      rFore: rAt(0), rAft: rAt(L), mass: m, cg: p.flip ? yc - p.y0 : p.y1 - yc,
      wall: item.wall / 10, solid: !!item.nose && !item.openBottom,
    };
    if (cache.size > 400) cache.clear();
    cache.set(key, info);
  }
  return info;
}

/** Mass of the paint or covering on a piece (g). */
export function finishMass(p) {
  const f = p.finish && getItem(p.finish);
  if (!f) return 0;
  const i = pieceInfo(p);
  return f.gsm / 10000 * 2 * Math.PI * i.rMax * 0.9 * i.L;
}

/** A bottle that can hold pressure: uncut, mouth toward the tail. */
export function isPressureBottle(p) {
  const i = pieceInfo(p);
  return !!i.item.bottle && i.whole && p.flip && i.item.vol >= 0.2;
}

/** Straight stretch of a piece as [from, to] measured from its nose end. */
export function straightRange(p) {
  const i = pieceInfo(p);
  let a = null, b = null;
  const n = Math.max(40, Math.round(i.L * 10));
  for (let k = 0; k <= n; k++) {
    const s = i.L * k / n;
    if (i.rAt(s) >= i.rMax * 0.97) { if (a == null) a = s; b = s; }
  }
  return [a ?? 0, b ?? i.L];
}

/* ------------------------------------------------------------------ */
/* Joints and positions                                                */
/* ------------------------------------------------------------------ */

const GRIP = 2.5;

/** How far an inner end goes into an opening of radius R, and how much of it is taper. */
function insertion(R, soft, inner, fromFore) {
  const tol = soft ? 1.035 : 1.004;
  const r = (s) => inner.rAt(fromFore ? s : inner.L - s);
  const target = 0.97 * Math.min(R, inner.rMax);
  let taper = null;
  for (let s = 0; s <= inner.L + 1e-9; s += 0.1) {
    if (r(s) > R * tol) return { depth: Math.max(0, s - 0.1), taper: s, stops: true };
    if (taper == null && r(s) >= target) taper = s;
  }
  return { depth: Math.min((taper ?? 0) + GRIP, inner.L * 0.7), taper: taper ?? 0, stops: false };
}

/** Joint between piece a (toward the nose) and b (toward the tail): { overlap, outer: 'a' | 'b' | null }. */
export function joint(a, b) {
  const A = pieceInfo(a), B = pieceInfo(b);
  const options = [];
  if (A.openAft) { const i = insertion(A.rAft - (A.item.soft ? 0 : A.wall), A.item.soft, B, true); options.push({ overlap: i.depth, outer: 'a', ...i }); }
  if (B.openFore) { const i = insertion(B.rFore - (B.item.soft ? 0 : B.wall), B.item.soft, A, false); options.push({ overlap: i.depth, outer: 'b', ...i }); }
  // Two tubes of the same size meet edge to edge.
  options.sort((x, y) => y.overlap - x.overlap);
  const best = options[0] || { overlap: 0, outer: null };
  // An outer ring never slides past the whole length of the other piece.
  const slide = b.slide || 0;
  const overlap = Math.max(0, Math.min(best.overlap - slide, A.L - 0.5, B.L - 0.5 + (best.outer === 'b' ? A.L : 0), best.overlap + 6));
  return { overlap, outer: overlap > 0 ? best.outer : null, weak: !best.outer || (best.overlap < 0.3 && Math.abs(A.rAft - B.rFore) > 0.25 * Math.max(A.rAft, B.rFore)) };
}

/** Absolute positions (cm from the nose) of a list of pieces. */
export function layoutStack(doc, ids) {
  const out = [];
  let x = 0;
  ids.forEach((id, i) => {
    const p = doc.pieces[id], info = pieceInfo(p);
    let j = null;
    if (i > 0) {
      j = joint(doc.pieces[ids[i - 1]], p);
      x = Math.max(out[i - 1].x + 0.2, out[i - 1].x + out[i - 1].info.L - j.overlap);
      // Two whole bottles inside the same ring stop when the neck of one touches the bottom of the other.
      const far = out[i - 2];
      if (far && isPressureBottle(far.piece) && isPressureBottle(p)) x = Math.max(x, far.x + far.info.L);
    }
    out.push({ id, piece: p, info, x, joint: j });
  });
  const start = Math.min(0, ...out.map(o => o.x));
  for (const o of out) o.x -= start;
  return { items: out, length: Math.max(0, ...out.map(o => o.x + o.info.L)), rMax: Math.max(0, ...out.map(o => o.info.rMax)) };
}

/** Radius of the outside of the stack at x, and which item is on the outside there. */
function outside(items, x) {
  let best = null;
  items.forEach((o, i) => {
    if (x < o.x - 1e-6 || x > o.x + o.info.L + 1e-6) return;
    const r = o.info.rAt(x - o.x);
    if (!best) { best = { i, r }; return; }
    // In an overlap the outer piece of the joint wins.
    const outerIsNew = i === best.i + 1 ? o.joint.outer === 'b' : r > best.r;
    if (outerIsNew) best = { i, r };
  });
  return best;
}

/* ------------------------------------------------------------------ */
/* Editing                                                             */
/* ------------------------------------------------------------------ */

export function removeFromLists(doc, id) {
  doc.stack = doc.stack.filter(x => x !== id);
  doc.loose = doc.loose.filter(x => x !== id);
  for (const s of doc.sides) s.stack = s.stack.filter(x => x !== id);
  doc.sides = doc.sides.filter(s => s.stack.length);
}

/** Drops fins and side bodies whose host left the rocket, moving fins to the tail piece. */
function rehost(doc) {
  const ok = new Set([...doc.stack, ...doc.sides.flatMap(s => s.stack)]);
  const tail = defaultFinHost(doc);
  doc.fins = doc.fins.filter(f => { if (!ok.has(f.on)) f.on = tail; return !!f.on; });
  for (const s of doc.sides) if (!doc.stack.includes(s.on)) s.on = biggestPiece(doc);
  for (const s of doc.sides.filter(k => !k.on)) doc.loose.push(...s.stack);
  doc.sides = doc.sides.filter(s => s.on);
}

function biggestPiece(doc) {
  let best = null;
  for (const id of doc.stack) {
    const [a, b] = straightRange(doc.pieces[id]);
    if (!best || b - a > best.len) best = { id, len: b - a };
  }
  return best?.id || null;
}

/** Puts a new object on the bench. The first body goes straight to the rocket stand. */
export function addBody(doc, itemId, { loose = null } = {}) {
  const item = getItem(itemId);
  const p = newPiece(item);
  doc.pieces[p.id] = p;
  const toStack = loose === null ? !doc.stack.length && !item.nose : !loose;
  if (toStack) doc.stack.push(p.id); else doc.loose.push(p.id);
  return p;
}

/** Mounts a piece at position `index` of the rocket (0 = nose), turning it the useful way round. */
export function attach(doc, id, index, { orient = true } = {}) {
  const from = doc.stack.indexOf(id);
  removeFromLists(doc, id);
  if (from >= 0 && from < index) index--;
  index = Math.max(0, Math.min(doc.stack.length, index));
  const p = doc.pieces[id];
  if (orient && from < 0) orientFor(p, index === 0 && doc.stack.length > 0, index === doc.stack.length && index > 0);
  p.slide = 0;
  delete p.x; delete p.z;
  doc.stack.splice(index, 0, id);
  rehost(doc);
  return p;
}

function orientFor(p, atNose, atTail) {
  const i = pieceInfo(p);
  if (i.item.bottle && i.whole) { p.flip = true; return; }
  if (atNose && i.rFore > i.rAft + 0.05) p.flip = !p.flip;
  if (atTail && i.rFore < i.rAft - 0.05 && i.hasMouth) p.flip = !p.flip;
  // A ring closed on one side goes with the opening toward the rocket.
  const j = pieceInfo(p);
  if (atNose && !j.openAft && j.openFore) p.flip = !p.flip;
}

export function detach(doc, id) {
  removeFromLists(doc, id);
  if (!doc.loose.includes(id)) doc.loose.push(id);
  rehost(doc);
}

/**
 * Adds one more bottle like `id` in front of it, held by a ring cut from a third bottle, and makes all
 * of them one tank. Fins and skirt stay where they are. Returns the new bottle.
 */
export function joinBottle(doc, id) {
  const p = doc.pieces[id], it = getItem(p.item), at = doc.stack.indexOf(id);
  if (at < 0 || !isPressureBottle(p)) return null;
  const ring = addBody(doc, p.item, { loose: true }), next = addBody(doc, p.item, { loose: true });
  const [a, b] = straightRange(p), L = pieceInfo(p).L, grip = 2 * GRIP;
  // Long enough to hold both straight walls across the neck, and no longer than the wall it is cut from.
  const len = Math.min(L - b + a + grip, b - a);
  ring.y0 = +(p.flip ? a : L - b).toFixed(2); ring.y1 = +(ring.y0 + len).toFixed(2);
  ring.flip = false; ring.label = false; ring.cap = false; next.label = false; next.cap = false;
  attach(doc, ring.id, at); attach(doc, next.id, at);
  next.flip = p.flip;
  doc.power.spliced = true;
  return next;
}

/** Moves a piece to the side of the rocket, repeated `count` times around it. */
export function attachSide(doc, id, count = 2) {
  removeFromLists(doc, id);
  const p = doc.pieces[id];
  delete p.x; delete p.z;
  const on = biggestPiece(doc);
  if (!on) { doc.loose.push(id); return null; }
  const s = { id: uid('side'), stack: [id], count, on, motor: false };
  doc.sides.push(s);
  rehost(doc);
  return s;
}

/** Closes the front of a side body with a nose piece. */
export function attachSideNose(doc, sideId, id) {
  const s = doc.sides.find(k => k.id === sideId);
  if (!s) return false;
  removeFromLists(doc, id);
  orientFor(doc.pieces[id], true, false);
  s.stack.unshift(id);
  return true;
}

export function discard(doc, id) {
  removeFromLists(doc, id);
  delete doc.pieces[id];
  rehost(doc);
}

export function flipPiece(doc, id) { const p = doc.pieces[id]; p.flip = !p.flip; }

/** Limits of a cut, in cm from the nose end of the piece. */
export function cutLimits(p) { const L = pieceInfo(p).L; return [Math.min(1, L * 0.2), Math.max(L - 1, L * 0.8)]; }

export function canCut(p) {
  const it = getItem(p.item);
  return !(it.nose && !it.openBottom && it.look.surface !== 'styrofoam' && it.look.surface !== 'foam' && it.look.surface !== 'balsa' && it.look.surface !== 'felt')
    && pieceInfo(p).L > 2.5;
}

/**
 * Cuts a piece at `s` cm from its nose end. The original keeps its place with the part that is
 * toward the nose... except on the rocket, where both parts go to the bench only if asked.
 * Returns [front piece, back piece].
 */
export function cutPiece(doc, id, s) {
  const p = doc.pieces[id];
  const [lo, hi] = cutLimits(p);
  s = Math.max(lo, Math.min(hi, s));
  const y = +(p.flip ? p.y0 + s : p.y1 - s).toFixed(2);
  const front = { ...p, id: uid('pc'), slide: 0 }, back = { ...p, id: uid('pc'), slide: 0 };
  if (p.flip) { front.y1 = y; back.y0 = y; } else { front.y0 = y; back.y1 = y; }
  delete front.x; delete back.x; delete front.z; delete back.z;
  doc.pieces[front.id] = front; doc.pieces[back.id] = back;
  const li = doc.loose.indexOf(id), si = doc.stack.indexOf(id);
  if (li >= 0) doc.loose.splice(li, 1, front.id, back.id);
  else {
    // Cut while mounted: the larger part stays in place, the other goes to the bench.
    const keep = pieceInfo(front).L >= pieceInfo(back).L ? front : back;
    const off = keep === front ? back : front;
    if (si >= 0) doc.stack.splice(si, 1, keep.id);
    for (const sd of doc.sides) sd.stack = sd.stack.map(x => (x === id ? keep.id : x));
    for (const f of doc.fins) if (f.on === id) f.on = keep.id;
    for (const sd of doc.sides) if (sd.on === id) sd.on = keep.id;
    doc.loose.push(off.id);
  }
  delete doc.pieces[id];
  return [front, back];
}

/** Useful cuts for a piece: [{ key, s }] with s in cm from the nose end. */
export function suggestedCuts(p) {
  const i = pieceInfo(p), it = i.item, out = [];
  const add = (key, y) => { const s = p.flip ? y - p.y0 : p.y1 - y; if (s > 1 && s < i.L - 1) out.push({ key, s: +s.toFixed(1) }); };
  if (it.bottle && i.hasMouth) {
    // MOBFOG guide: 15 to 20 cm from the mouth of a 2 L bottle.
    add('nose', it.H - Math.min(it.H * 0.55, it.shoulder + 2.7 + 5.5));
  }
  if (it.bottle && p.y0 < 0.05) add('base', it.R * 0.5 + 1.2);
  if (!i.hasMouth && i.L > 14) add('ring', p.y0 + (p.y0 < 0.05 && it.closedBottom ? it.R * 0.5 + 1.2 : 12));
  add('half', (p.y0 + p.y1) / 2);
  return out;
}

/* ---- fins, weights and the rest ---- */

/** Default place for fins: the piece at the tail with a straight wall. */
export function defaultFinHost(doc) {
  // A printed tail is made to hold the fins.
  const last = doc.stack[doc.stack.length - 1];
  if (last && getItem(doc.pieces[last].item).tail) return last;
  for (let i = doc.stack.length - 1; i >= 0; i--) {
    const [a, b] = straightRange(doc.pieces[doc.stack[i]]);
    if (b - a >= 4) return doc.stack[i];
  }
  return doc.stack[doc.stack.length - 1] || null;
}

/** Fin templates: outline points [along the root from the front, span], in fractions of root and span. */
export const FIN_TEMPLATES = {
  classic: [[0, 0], [0.5, 1], [0.92, 1], [1, 0]],
  swept: [[0, 0], [0.8, 1], [1.2, 1], [1, 0]],
  delta: [[0, 0], [1, 1], [1, 0]],
  square: [[0, 0], [0.12, 1], [1, 1], [1, 0]],
  shark: [[0, 0], [0.35, 0.62], [0.7, 0.93], [1.08, 1], [1, 0.72], [0.93, 0.4], [1, 0]],
  ellipse: Array.from({ length: 13 }, (_, i) => [0.5 - 0.5 * Math.cos(Math.PI * i / 12), i === 12 ? 0 : Math.sin(Math.PI * i / 12)]),
  arrow: [[0, 0], [0.75, 1], [1.3, 1.02], [0.95, 0.35], [1, 0]],
  clipped: [[0, 0], [0.45, 0.8], [0.6, 1], [0.95, 1], [1, 0.85], [1, 0]],
  rounded: [[0, 0], [0.3, 0.6], [0.45, 0.85], [0.62, 0.98], [0.82, 0.98], [0.96, 0.85], [1, 0.6], [1, 0]],
};

export function finFromTemplate(key, root, span) {
  return FIN_TEMPLATES[key].map(([x, y]) => [+(x * root).toFixed(2), +(y * span).toFixed(2)]);
}

/** Length left free at the mouth of a bottle, for the cap and the launcher (cm). */
const MOUTH_FREE = 3;

/** Where the fins of a piece can end, from its nose end: the mouth of a bottle stays free. */
const finEnd = (i) => (i.hasMouth ? i.L - MOUTH_FREE : i.L);

/**
 * True when the rocket gets narrower behind the straight part of this piece, as at the shoulder of
 * a bottle: fins can then be molded to the curve instead of needing a skirt.
 */
export function canMold(doc, hostId, lay = layoutStack(doc, doc.stack)) {
  const it = lay.items.find(o => o.id === hostId);
  if (!it || straightRange(it.piece)[1] > finEnd(it.info) - 1.5) return false;
  const o = outside(lay.items, it.x + finEnd(it.info) - 0.05);
  return !!o && o.r < 0.9 * it.info.rMax;
}

/** Curve of the body under a molded fin: points [along the root, depth <= 0] from front to back. */
export function moldLine(doc, hostId, x, root, lay = layoutStack(doc, doc.stack)) {
  const it = lay.items.find(o => o.id === hostId), n = Math.max(8, Math.round(root * 3));
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = root * i / n;
    return [+s.toFixed(3), +Math.min(0, (outside(lay.items, Math.min(lay.length - 0.01, x + s))?.r ?? it.info.rMax) - it.info.rMax).toFixed(3)];
  });
}

/** Sensible fin size for the body it goes on. */
export function finSizeFor(doc, hostId, molded = false) {
  const p = doc.pieces[hostId];
  if (!p) return { root: 10, span: 7 };
  if (molded) {
    // From the straight wall, over the shoulder, to the start of the neck.
    const i = pieceInfo(p), b = straightRange(p)[1];
    return { root: +Math.max(4, Math.min(22, finEnd(i) - b + Math.max(3, i.rMax))).toFixed(1), span: +Math.max(2.5, Math.min(14, i.rMax * 2)).toFixed(1) };
  }
  const i = pieceInfo(p), [a, b] = straightRange(p);
  const len = layoutStack(doc, doc.stack).length;
  const root = Math.max(3, Math.min(b - a, 12, Math.max(i.rMax * 2.2, len * 0.2)));
  return { root: +root.toFixed(1), span: +Math.max(2.5, Math.min(14, i.rMax * 2)).toFixed(1) };
}

export function addFins(doc, { sheet, color = null, points, count = 3, on = null, molded = false }) {
  const host = on && doc.pieces[on] ? on : defaultFinHost(doc);
  if (!host) return null;
  const f = { id: uid('fin'), sheet, color, points, count, on: host, offset: 0, angle: 0 };
  if (molded) f.molded = true;
  doc.fins.push(f);
  return f;
}

export function addWeight(doc, itemId) {
  const it = getItem(itemId);
  const w = { id: uid('wt'), item: itemId, grams: it.start };
  doc.weights.push(w);
  return w;
}

/** Outline helpers for a fin: root length, span and area. */
export function finMetrics(points) {
  let area = 0, x0 = Infinity, x1 = -Infinity, span = 0;
  points.forEach(([x, y], i) => {
    const [a, b] = points[(i + 1) % points.length];
    area += x * b - a * y;
    if (y <= 0.01) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    span = Math.max(span, y);
  });
  return { area: Math.abs(area) / 2, root: Math.max(0.1, x1 - x0), rootStart: x0, span };
}

/* ------------------------------------------------------------------ */
/* From the bench to a rocket design                                   */
/* ------------------------------------------------------------------ */

const NOSE_SHAPES = [['conical', 0], ['ogive', 1], ['ellipsoid', 0], ['power', 0.5], ['parabolic', 1], ['haack', 0]];

/** The nose shape of the simulator that best matches the real outline. */
function bestNoseShape(rAt, L, R) {
  let best = null;
  for (const [shape, p] of NOSE_SHAPES) {
    let e = 0;
    for (let i = 1; i < 20; i++) e += (rAt(L * i / 20) - shapeRadius(shape, L * i / 20, L, R, p)) ** 2;
    if (!best || e < best.e) best = { shape, p, e };
  }
  return best;
}

/**
 * Turns a stack of pieces into axial components (nose cone, tubes, transitions) with the real
 * outside shape and the real masses. Each piece keeps its look in `kit`.
 */
function compileStack(doc, ids, { isMain }) {
  const lay = layoutStack(doc, ids);
  const comps = [], where = [];
  if (!lay.items.length) return { comps, where, lay };
  const step = 0.1;
  const runs = [];
  const n = Math.round(lay.length / step);
  for (let k = 0; k < n; k++) {
    const x = (k + 0.5) * step;
    const o = outside(lay.items, x);
    if (!o) continue;
    const last = runs[runs.length - 1];
    if (last && last.i === o.i) last.b = (k + 1) * step; else runs.push({ i: o.i, a: k * step, b: (k + 1) * step });
  }
  // A bare neck sticking out of the skirt does not count as body.
  while (runs.length > 1) {
    const r = runs[runs.length - 1], it = lay.items[r.i];
    const prev = runs[runs.length - 2];
    if (r.i < prev.i && it.info.rAt(r.a - it.x) < 0.6 * lay.items[prev.i].info.rMax) runs.pop(); else break;
  }
  const fixItem = getItem(doc.fix);
  const seen = new Set();
  // Every visible part weighs its own stretch of the piece; stretches hidden in a joint go with the next one.
  const visible = new Map();
  const vesselId = isMain ? mainBottle(doc) : null;

  runs.forEach((run) => {
    const it = lay.items[run.i], info = it.info, item = info.item;
    const r = (x) => info.rAt(x - it.x);
    const L = run.b - run.a;
    let rRef = 0;
    const m = Math.max(10, Math.round(L * 5));
    for (let k = 0; k <= m; k++) rRef = Math.max(rRef, r(run.a + L * k / m));
    let c0 = null, c1 = null;
    for (let k = 0; k <= m; k++) { const x = run.a + L * k / m; if (r(x) >= rRef * 0.97) { c0 ??= x; c1 = x; } }
    const lead = c0 - run.a > 0.3, trail = run.b - c1 > 0.3;
    if (!lead) c0 = run.a;
    if (!trail) c1 = run.b;
    if ((lead || trail) && c1 - c0 < 0.15 * L) c0 = c1 = !trail ? run.b : !lead ? run.a : (c0 + c1) / 2;
    const segs = [];
    if (c0 > run.a) segs.push({ type: 'taper', a: run.a, b: c0 });
    if (c1 - c0 > 0.05) segs.push({ type: 'tube', a: c0, b: c1 });
    if (run.b > c1) segs.push({ type: 'taper', a: c1, b: run.b });
    segs.forEach((sg) => {
      const len = +(sg.b - sg.a).toFixed(2);
      const d = +(2 * rRef).toFixed(2);
      // Next to its own straight part a taper ends at the full diameter: the profile has no step there.
      const joins = (x) => segs.some(o => o.type === 'tube' && (o.a === x || o.b === x));
      const d1 = joins(sg.a) ? d : +(2 * r(sg.a)).toFixed(2), d2 = joins(sg.b) ? d : +(2 * r(sg.b)).toFixed(2);
      const common = { wallThickness: Math.max(0.1, item.wall), material: item.material, color: item.look.tone || item.look.tint || '#e2e8f0', texture: 'auto', children: [], name: '' };
      let c;
      if (sg.type === 'tube') c = { type: 'bodytube', length: len, diameter: d, style: 'tube', ...common };
      else if (!comps.length && d1 < 0.6 * d2) {
        const shape = bestNoseShape((s) => r(sg.a + s), len, d2 / 2);
        c = { type: 'nosecone', profile: shape.shape, shapeParameter: shape.p, length: len, diameter: d2, autoDiameter: false, ballast: 0, filled: info.solid, ...common };
      } else c = { type: 'transition', shape: 'conical', length: len, foreDiameter: d1, aftDiameter: d2, autoForeDiameter: false, autoAftDiameter: false, filled: info.solid, ...common };
      c.id = uid(c.type);
      // The real curve of a shoulder or a nose, for fins molded to it.
      const curve = sg.type === 'taper' && Array.from({ length: 21 }, (_, k) => +r(sg.a + len * k / 20).toFixed(2));
      const first = !seen.has(it.id);
      seen.add(it.id);
      if (it.id === vesselId && c.type === 'bodytube') { c.style = 'petbottle'; c.nameKey = 'part.petBottle'; }
      if (!c.nameKey && c.type === 'bodytube' && item.bottle && vesselId && it.x > lay.items.find(o => o.id === vesselId).x) c.nameKey = 'part.skirt';
      if (!c.nameKey && c.type !== 'nosecone') c.nameKey = `kit.${item.id}`;
      if (!visible.has(it.id)) visible.set(it.id, []);
      visible.get(it.id).push({ c, a: sg.a, b: sg.b, it });
      c.kit = { pid: it.id, own: first, vessel: it.id === vesselId && c.type === 'bodytube', from: +(sg.a - it.x).toFixed(2), len, d1: sg.type === 'tube' ? d : c.type === 'nosecone' ? 0 : d1, d2: sg.type === 'tube' ? d : d2, ...(curve ? { outline: curve } : {}) };
      if (first) {
        c.kit.piece = { item: it.piece.item, y0: it.piece.y0, y1: it.piece.y1, flip: it.piece.flip, cap: it.piece.cap && !(it.id === vesselId), label: it.piece.label, finish: it.piece.finish };
        if (it.joint) c.kit.band = { fix: doc.fix, ...bandAt(lay.items, run.i, it.x) };
      }
      comps.push(c);
      where.push({ comp: c, a: sg.a, b: sg.b, pid: it.id, r: rRef, tube: sg.type === 'tube' });
    });
  });
  for (const list of visible.values()) {
    const { it } = list[0], { info, piece } = it;
    // The edge of a printed sleeve, at the end that holds the bottle.
    if (info.item.lip && !piece.flip) {
      if (info.item.nose ? piece.y0 < 0.05 : piece.y1 > info.item.H - 0.05) list[info.item.nose ? list.length - 1 : 0].c.kit.lip = true;
    }
    list.forEach((v, i) => {
      const s0 = i ? v.a - it.x : 0, s1 = i < list.length - 1 ? list[i + 1].a - it.x : info.L;
      const y = (s) => (piece.flip ? piece.y0 + s : piece.y1 - s);
      const cut = sliceMass(info.item, Math.min(y(s0), y(s1)), Math.max(y(s0), y(s1)));
      const at = (h) => (piece.flip ? h - piece.y0 : piece.y1 - h) + it.x - v.a;
      Object.assign(v.c.kit, { mass: +cut.mass.toFixed(3), cg: +at(cut.y).toFixed(3) });
      if (i) return;
      // The cap, the tape of the joint and the paint do not change with the plastic.
      const cap = piece.cap && info.hasMouth ? CAP_MASS : 0;
      const dress = finishMass(piece) + (it.joint ? fixItem.mass * info.rMax / 5 : 0);
      const extra = cap + dress;
      if (extra > 0) Object.assign(v.c.kit, { extra: +extra.toFixed(3), extraCg: +((cap * at(info.item.H) + dress * (it.x + info.cg - v.a)) / extra).toFixed(3) });
    });
    list.forEach(v => markBuilt(v.c));
  }
  return { comps, where, lay };
}

/** Place of the tape band of a joint, relative to the front of piece i: { s, r1, r2 }. */
export function bandAt(items, i, x0 = 0) {
  const b = items[i], a = items[i - 1];
  // The tape covers the visible edge of the outer piece.
  const edge = b.joint.outer === 'a' ? a.x + a.info.L : b.x;
  const o = (x) => outside(items, x)?.r ?? b.info.rMax;
  return { s: +(edge - x0).toFixed(2), r1: +o(edge - 0.4).toFixed(2), r2: +o(edge + 0.4).toFixed(2) };
}

/** The bottle that is filled and pressurized: the uncut one closest to the tail. */
export function mainBottle(doc) {
  for (let i = doc.stack.length - 1; i >= 0; i--) if (isPressureBottle(doc.pieces[doc.stack[i]])) return doc.stack[i];
  return null;
}

/** Pieces that can hold a commercial motor: an open tube at the tail. */
export function motorTube(doc, ids = doc.stack) {
  const id = ids[ids.length - 1];
  if (!id) return null;
  const p = doc.pieces[id], i = pieceInfo(p);
  return i.openAft && !i.hasMouth && !i.solid && i.L >= 5 ? id : null;
}

const MOTOR_SIZE = { 'Estes 1/2A3': [1.3, 4.5] };
export const motorSize = (id) => MOTOR_SIZE[id] || ({ 'Estes D12': [2.4, 7], 'Estes F15': [2.9, 11.4] }[id] || [1.8, 7]);

/** Free radius inside the tail tube (cm). */
const boreOf = (p) => { const i = pieceInfo(p); return i.rAft - i.wall; };

/** Volume held by the weight (cm³) and the length it takes inside radius r. */
export function weightLength(w, r) {
  const it = getItem(w.item);
  return Math.max(0.6, Math.min(12, (w.grams / it.dens) / (Math.PI * r * r)));
}

/**
 * Where weights rest inside the nose: s (cm from the nose of the rocket) and the radius there.
 * They start where the nose is wide enough to hold them.
 */
export function weightSpots(doc, lay = layoutStack(doc, doc.stack)) {
  const first = lay.items[0];
  if (!first) return [];
  const { info } = first;
  const wide = Math.min(info.rMax * 0.55, 3);
  let s = 0;
  while (s < info.L - 0.5 && info.rAt(s) < wide) s += 0.2;
  if (info.solid) s = Math.max(0.5, info.L * 0.6);
  return doc.weights.map((w) => {
    const r = Math.max(0.6, Math.min(info.rAt(Math.min(info.L, s + 1)) * 0.8, 3.2));
    const len = weightLength(w, r);
    const spot = { w, x: first.x + s, len, r };
    s += len * 0.9;
    return spot;
  });
}

/** Problems that keep the rocket from flying, in order. Each is a key under ws.issue.* */
export function issues(doc) {
  const out = [];
  if (!doc.stack.length) return ['body'];
  const k = doc.power.kind;
  if (!k) out.push('power');
  if ((k === 'water' || k === 'vinegar') && !mainBottle(doc)) out.push('bottle');
  if (k === 'motor') {
    const t = motorTube(doc);
    if (!t) out.push('motorTube');
    else if (boreOf(doc.pieces[t]) < motorSize(doc.power.motor)[0] / 2 - 0.02) out.push('motorFit');
  }
  return out;
}

/**
 * The rocket design (state.config) made from the bench, or null while there is no body.
 */
export function compile(doc) {
  if (!doc.stack.length) return null;
  const { comps, where, lay } = compileStack(doc, doc.stack, { isMain: true });
  if (!comps.length) return null;
  // The simulator needs a nose first and one body tube.
  if (comps[0].type !== 'nosecone') {
    comps.unshift({ id: uid('nosecone'), type: 'nosecone', name: '', nameKey: 'kit.openFront', profile: 'conical', shapeParameter: 0, length: 0.05, diameter: comps[0].diameter || comps[0].foreDiameter, autoDiameter: false, wallThickness: 0.1, material: 'pet', color: '#e2e8f0', texture: 'auto', ballast: 0, children: [], kit: { stub: true } });
  }
  if (!comps.some(c => c.type === 'bodytube')) {
    const last = comps[comps.length - 1];
    comps.push({ id: uid('bodytube'), type: 'bodytube', name: '', nameKey: 'kit.openFront', length: 0.05, diameter: last.aftDiameter || last.diameter || last.foreDiameter, wallThickness: 0.1, material: 'pet', color: '#e2e8f0', texture: 'auto', style: 'tube', children: [], kit: { stub: true } });
  }
  const segAt = (x, pid) => {
    const own = where.filter(w => !pid || w.pid === pid);
    const list = own.length ? own : where;
    return list.find(w => x >= w.a - 0.01 && x <= w.b + 0.01) || list.reduce((b, w) => (Math.abs((w.a + w.b) / 2 - x) < Math.abs((b.a + b.b) / 2 - x) ? w : b), list[0]);
  };
  const put = (seg, comp, x) => {
    const child = { name: '', positionRef: 'top', offset: +(x - seg.a).toFixed(2), ...comp, id: uid(comp.type) };
    seg.comp.children.push(child.kit ? markBuilt(child) : child);
  };

  for (const f of doc.fins) {
    const place = finPlace(doc, f, lay);
    if (!place) continue;
    const sh = getItem(f.sheet), met = finMetrics(f.points);
    const pts = f.points.map(([x, y]) => [+(x - met.rootStart).toFixed(3), Math.max(0, y)]);
    // Molded fins hang from the widest part of the body.
    put(place.line && where.find(w => w.pid === f.on && w.tube) || segAt(place.x + met.root / 2, f.on), {
      type: 'finset', ...(place.line ? { molded: true } : {}), nameKey: 'part.fins', mode: 'freeform', count: f.count, points: pts,
      rootChord: +met.root.toFixed(2), tipChord: +(met.root / 2).toFixed(2), span: met.span, sweep: +(met.root / 3).toFixed(2),
      thickness: sh.thickness, density: +(sh.gsm / sh.thickness).toFixed(1), materialType: 'bulk', material: sh.material,
      color: f.color || sh.look.tone || '#e2e8f0', texture: 'auto', rotationDeg: f.angle || 0, cant: 0, crossSection: sh.edge || 'square',
      kit: { sheet: f.sheet, color: f.color },
    }, place.x + Math.min(0, ...pts.map(p => p[0])));
  }

  for (const spot of weightSpots(doc, lay)) {
    const it = getItem(spot.w.item);
    put(segAt(spot.x, lay.items[0].id), {
      type: 'mass', kind: it.payload ? 'payload' : 'ballast', nameKey: `kit.${it.id}`, mass: spot.w.grams,
      length: +spot.len.toFixed(2), packedDiameter: +(spot.r * 2).toFixed(2), color: it.look.tone || '#94a3b8',
      kit: { weight: it.id },
    }, spot.x);
  }

  if (doc.chute) {
    const it = getItem(doc.chute.item);
    const seg = segAt(lay.items[0].x + lay.items[0].info.L * 0.6);
    const base = { enabled: true, color: it.color, density: it.gsm / 1000, materialType: 'surface', nameKey: `kit.${it.id}`, deployMode: 'apogee', deployDelay: 0, deployAltitude: 200, cd: it.cd, autoCd: false, packedLength: 4, packedDiameter: Math.min(4, +(seg.r * 1.4).toFixed(1)) };
    put(seg, it.streamer
      ? { type: 'streamer', stripLength: doc.chute.size, stripWidth: it.width, ...base }
      : { type: 'parachute', diameter: doc.chute.size, lineCount: 8, lineLength: doc.chute.size, lineDensity: 0.0005, ...base }, seg.a + Math.max(0, (seg.b - seg.a) / 2 - 2));
  }

  if (doc.guide) {
    const g = getItem(doc.guide), seg = segAt(lay.length * 0.55, biggestPiece(doc));
    put(seg, { type: 'launchlug', nameKey: `kit.${g.id}`, length: g.length, diameter: g.diameter, wallThickness: g.wall, density: g.density * 1000, materialType: 'bulk', material: 'kraft', color: g.look.tone || '#e2e8f0', angleDeg: guideAngle(doc), count: 1, separation: 0, kit: { guide: g.id } },
      (seg.a + seg.b) / 2 - g.length / 2);
  }

  const pw = doc.power;
  const solid = pw.kind === 'motor';
  const motor = { id: pw.motor || 'Estes C6', delay: pw.delay ?? 5, overhang: 0.5 };
  if (solid && motorTube(doc)) {
    const seg = where[where.length - 1];
    mountMotor(seg.comp, seg, boreOf(doc.pieces[seg.pid]), motor, false);
  }

  for (const s of doc.sides) {
    const sub = compileStack(doc, s.stack, { isMain: false });
    if (!sub.comps.length) continue;
    if (solid && s.motor && motorTube(doc, s.stack)) {
      const seg = sub.where[sub.where.length - 1];
      mountMotor(seg.comp, seg, boreOf(doc.pieces[seg.pid]), motor, true);
    }
    const p = sidePlace(doc, s, lay);
    put(segAt(p.x + sub.lay.length / 2, s.on), { type: 'podset', count: s.count, radialMethod: 'surface', radialValue: 0, angleDeg: p.angle, booster: false, separationEvent: 'never', separationDelay: 0, components: sub.comps }, p.x);
  }

  const main = mainBottle(doc);
  const bottles = main ? doc.stack.filter(id => isPressureBottle(doc.pieces[id])) : [];
  const vol = main ? (pw.spliced ? bottles : [main]).reduce((v, id) => v + getItem(doc.pieces[id].item).vol, 0) : 2;
  const waterish = !solid;
  const returnable = !!main && (pw.spliced ? bottles : [main]).every(id => getItem(doc.pieces[id].item).returnable);
  const mix = { volumeL: +vol.toFixed(2), returnable, vinegarAcidity: 4, vinegarML: Math.round(vol * 1000 * 0.35) };
  mix.bakingSodaG = bakingSodaForLimit(mix);
  return applyTuning(doc, {
    formatVersion: 3, name: doc.name || '', nameKey: doc.name ? undefined : 'ws.myRocket',
    propulsionMode: solid ? 'solid' : pw.kind === 'vinegar' ? 'vinegar' : 'pet',
    finish: 'regular', components: comps,
    motor,
    pet: {
      waterPct: pw.waterPct, pressurePSI: Math.min(pw.psi, bottleLimitPSI(mix)), nozzleMm: 21.5,
      dryMassG: main ? +(pieceInfo(doc.pieces[main]).mass - (doc.pieces[main].cap ? CAP_MASS : 0)).toFixed(1) : 48,
      ...mix, launchTubeCm: 0, liquidTempC: DEFAULT_LIQUID_C,
    },
    env: { elevationAngle: waterish ? 45 : 90, windSpeed: 0, rodLength: waterish ? 0.9 : 1.2, vacuum: false },
    stages: [{ name: '', separationEvent: 'ejection', separationDelay: 0 }],
    workbench: JSON.parse(JSON.stringify(doc)),
  });
}

/** The bottle setup that editor settings such as volume and mass belong to. */
const bottleKey = (doc) => { const id = mainBottle(doc); return id ? `${doc.pieces[id].item}|${!!doc.power.spliced}` : ''; };
const PET_TUNING = ['volumeL', 'nozzleMm', 'dryMassG', 'vinegarAcidity', 'vinegarML', 'bakingSodaG', 'launchTubeCm', 'liquidTempC', 'returnable'];

/**
 * Brings the propulsion and launch settings of a design changed in the editor back to its bench
 * document, so going back to the workbench does not undo them. The parts must be the same.
 */
export function keepTuning(doc, cfg) {
  const pw = doc.power;
  if (cfg.propulsionMode !== 'solid') {
    if (pw.kind !== 'water' && pw.kind !== 'vinegar') return;
    pw.kind = cfg.propulsionMode === 'vinegar' ? 'vinegar' : 'water';
    if (pw.kind === 'water') { pw.waterPct = cfg.pet.waterPct; pw.psi = cfg.pet.pressurePSI; }
  } else if (pw.kind !== 'motor') return;
  const known = CATALOG.some(i => i.motorId === cfg.motor.id);
  if (pw.kind === 'motor') { if (known) pw.motor = cfg.motor.id; if (typeof cfg.motor.delay === 'number') pw.delay = cfg.motor.delay; }
  delete doc.tuned;
  const base = compile(doc);
  const pet = Object.fromEntries(PET_TUNING.filter(k => cfg.pet[k] !== base.pet[k]).map(k => [k, cfg.pet[k]]));
  const motor = Object.fromEntries(['id', 'delay', 'overhang'].filter(k => cfg.motor[k] !== base.motor[k]).map(k => [k, cfg.motor[k]]));
  const tuned = { bottle: bottleKey(doc), pet, motor: { for: pw.motor, ...motor }, finish: cfg.finish };
  if (Object.keys(pet).length || Object.keys(motor).length || cfg.finish !== base.finish) doc.tuned = tuned;
  if (cfg.name) doc.name = cfg.name;
}

/** Applies the settings kept by keepTuning() while the bottle or the motor is still the same. */
function applyTuning(doc, cfg) {
  const { tuned } = doc;
  if (!tuned) return cfg;
  if (tuned.bottle === bottleKey(doc)) Object.assign(cfg.pet, tuned.pet);
  const { for: motorId, ...motor } = tuned.motor || {};
  if (motorId === doc.power.motor) Object.assign(cfg.motor, motor);
  if (tuned.finish) cfg.finish = tuned.finish;
  return cfg;
}

/** Motor tube glued inside the tail (or the tail tube itself when the motor fits snugly). */
function mountMotor(comp, seg, bore, motor, side) {
  const [d, L] = motorSize(motor.id);
  if (comp.type === 'bodytube' && bore - d / 2 < 0.12) { comp.motorMount = true; if (side) comp.motor = { ...motor }; return; }
  const tubeD = +(d + 0.12).toFixed(2), len = L + 0.5;
  const mount = { id: uid('innertube'), type: 'innertube', name: '', length: len, diameter: tubeD, wallThickness: 0.5, positionRef: 'bottom', offset: 0, material: 'kraft', color: '#d6b98c', motorMount: true, cluster: 'single', clusterScale: 1, clusterRotation: 0, children: [] };
  if (side) mount.motor = { ...motor };
  comp.children.push(mount);
  for (const off of [-0.5, -(len - 1)]) {
    comp.children.push({ id: uid('centeringring'), type: 'centeringring', name: '', length: 0.3, diameter: +(bore * 2).toFixed(2), autoDiameter: false, innerDiameter: tubeD, autoInnerDiameter: false, positionRef: 'bottom', offset: off, material: 'kraft', color: '#c08b5c' });
  }
}

/** Fin position: x of the front of the root (cm from the nose), the body radius there and, for molded fins, the curve under the root. */
export function finPlace(doc, f, lay = layoutStack(doc, doc.stack)) {
  let it = lay.items.find(o => o.id === f.on);
  if (!it) return null;
  const [a, b] = straightRange(it.piece);
  const met = finMetrics(f.points);
  if (f.molded && canMold(doc, f.on, lay)) {
    const x = Math.max(it.x, it.x + finEnd(it.info) - met.root - (f.offset || 0));
    return { x, r: it.info.rMax, root: met.root, line: moldLine(doc, f.on, x, met.root, lay) };
  }
  const x = Math.max(it.x, it.x + b - met.root - (f.offset || 0));
  return { x, r: it.info.rAt(Math.max(a, Math.min(b, x - it.x + met.root / 2))), root: met.root };
}

/** Side body position: x of its nose end, distance from the axis (cm) and angle of the first one. */
export function sidePlace(doc, s, lay = layoutStack(doc, doc.stack)) {
  const host = lay.items.find(o => o.id === s.on) || lay.items[0];
  const sub = layoutStack(doc, s.stack);
  const [a, b] = straightRange(host.piece);
  const x = Math.max(0.5, host.x + (a + b) / 2 - sub.length / 2 + (s.offset || 0));
  // Between the fins.
  const fin = doc.fins[0];
  const angle = fin && fin.count % s.count === 0 ? 180 / fin.count : fin ? 90 / fin.count : 90;
  return { x, radial: host.info.rMax + sub.rMax, angle, sub };
}

/** The launch guide goes halfway between two fins. */
export function guideAngle(doc) {
  const f = doc.fins[0];
  return f ? (f.angle || 0) + 180 / f.count + (doc.sides.length ? 20 : 0) : 0;
}

/* ------------------------------------------------------------------ */
/* Guided build                                                        */
/* ------------------------------------------------------------------ */

/** Steps of the build with their state, adapted to a bottle or a motor rocket (`stability` in calibers, when known). */
export function buildSteps(doc, stability = null) {
  const has = doc.stack.length > 0;
  const first = has && pieceInfo(doc.pieces[doc.stack[0]]);
  const nosed = has && first.rFore < 0.6 * first.rMax && doc.stack.length > 0 && !(isPressureBottle(doc.pieces[doc.stack[0]]));
  const main = mainBottle(doc);
  const bottleRocket = doc.power.kind !== 'motor' && !!main;
  const steps = [{ id: 'body', done: has }, { id: 'nose', done: nosed }];
  // Fins molded to the shoulder of the bottle take the place of the skirt.
  const bare = bottleRocket && doc.stack[doc.stack.length - 1] === main && (doc.noSkirt || doc.fins.some(f => f.molded && f.on === main));
  if (bottleRocket && !bare) steps.push({ id: 'skirt', done: has && doc.stack[doc.stack.length - 1] !== main });
  steps.push({ id: 'fins', done: doc.fins.length > 0 }, { id: 'weight', done: stability == null ? doc.weights.length > 0 : stability >= 1, optional: !bottleRocket && stability == null });
  steps.push({ id: 'power', done: has && !issues(doc).length });
  return steps;
}

export function nextStep(doc, stability = null) { return buildSteps(doc, stability).find(s => !s.done && !s.optional)?.id || null; }

/**
 * Does one step for the builder, the way the MOBFOG guide teaches it. Returns the ids touched.
 */
export function doStep(doc, step) {
  const main = mainBottle(doc);
  const bodyId = main || biggestPiece(doc);
  const body = bodyId && doc.pieces[bodyId];
  const it = body && getItem(body.item);
  switch (step) {
    case 'body': return [addBody(doc, 'pet2').id];
    case 'nose': {
      if (it?.bottle) {
        // The top of a second bottle of the same kind.
        const p = findLoose(doc, body.item, q => pieceInfo(q).hasMouth && !pieceInfo(q).whole) || cutFrom(doc, body.item, 'nose')[0];
        attach(doc, p.id, 0);
        return [p.id];
      }
      const r = body ? pieceInfo(body).rFore : 2;
      const best = [['balsaNose', 1.24], ['paperCone', 2.1], ['printedOgive', 2.08], ['foamCone', 3.5], ['printedBig', 5.25]].sort((a, b) => Math.abs(a[1] - r) - Math.abs(b[1] - r))[0][0];
      const p = addBody(doc, best, { loose: true });
      attach(doc, p.id, 0);
      return [p.id];
    }
    case 'skirt': {
      if (!it?.bottle) return [];
      const straight = q => { const i = pieceInfo(q); return !i.hasMouth && q.y0 > 0.5 * it.R && i.L >= 8 && i.L <= 16; };
      const p = findLoose(doc, body.item, straight) || cutFrom(doc, body.item, 'skirt')[0];
      attach(doc, p.id, doc.stack.length);
      return [p.id];
    }
    case 'fins': {
      const host = defaultFinHost(doc);
      if (!host) return [];
      const molded = (isPressureBottle(doc.pieces[host]) || !!getItem(doc.pieces[host].item).tail) && canMold(doc, host);
      const { root, span } = finSizeFor(doc, host, molded);
      const f = addFins(doc, { molded, sheet: it?.bottle ? 'polionda2' : 'balsa2', color: it?.bottle ? '#2563eb' : null, points: finFromTemplate('classic', root, span), count: 3, on: host });
      return [f.id];
    }
    case 'weight': { const w = addWeight(doc, 'clay'); return [w.id]; }
    case 'power':
      if (main) Object.assign(doc.power, { kind: 'water' });
      else {
        let t = motorTube(doc);
        if (!t && doc.stack.length) {
          // A closed end (a can, a cup) is cut off so the motor can go in.
          const id = doc.stack[doc.stack.length - 1], q = doc.pieces[id], L = pieceInfo(q).L;
          if (canCut(q) && L > 6) { cutPiece(doc, id, L - Math.min(3, L * 0.2)); t = motorTube(doc); }
        }
        const bore = t ? boreOf(doc.pieces[t]) : 1;
        Object.assign(doc.power, { kind: 'motor', motor: bore >= 1.6 ? 'Estes C6' : bore >= 0.88 ? 'Estes A8' : 'Estes 1/2A3' });
      }
      return [];
    default: return [];
  }
}

function findLoose(doc, itemId, test) {
  return doc.loose.map(id => doc.pieces[id]).find(p => p.item === itemId && test(p)) || null;
}

/** Cuts a fresh (or already cut) bottle for a nose or a skirt; leftovers stay on the bench. */
function cutFrom(doc, itemId, part) {
  const it = getItem(itemId);
  const noseY = it.H - Math.min(it.H * 0.55, it.shoulder + 2.7 + 5.5);
  // The guide's 12 cm ring for a 2 L bottle, shorter on small bottles; it must cover the neck.
  if (part === 'nose') {
    const whole = findLoose(doc, itemId, q => pieceInfo(q).whole) || addBody(doc, itemId, { loose: true });
    whole.flip = false;
    const [front] = cutPiece(doc, whole.id, it.H - noseY);
    return [front];
  }
  const need = Math.min(it.shoulder + 2.7 + 2.5, 14);
  let rest = findLoose(doc, itemId, q => !pieceInfo(q).hasMouth && pieceInfo(q).L > need);
  if (!rest || straightLength(rest) < need) {
    const whole = findLoose(doc, itemId, q => pieceInfo(q).whole) || addBody(doc, itemId, { loose: true });
    whole.flip = false;
    [, rest] = cutPiece(doc, whole.id, it.shoulder + 2.7 + 0.3);
  }
  rest.flip = false;
  const [ring] = cutPiece(doc, rest.id, Math.min(need, straightLength(rest)));
  return [ring];
}

function straightLength(p) { const [a, b] = straightRange(p); return b - a; }

/** Smallest nose weight (g) that makes the rocket stable; `stabilityOf(doc)` returns calibers. */
export function balanceWeight(doc, stabilityOf, target = 1.2) {
  let w = doc.weights.find(k => !getItem(k.item).payload) || addWeight(doc, 'clay');
  const before = w.grams, unit = getItem(w.item).unit;
  for (let g = unit; g <= 600; g += unit) {
    w.grams = g;
    if (stabilityOf(doc) >= target) return g;
  }
  w.grams = before;
  return null;
}
