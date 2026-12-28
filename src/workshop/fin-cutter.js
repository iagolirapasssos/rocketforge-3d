/**
 * Fin cutting table: the chosen sheet lies on the screen with a 1 cm grid and the outline of the
 * fin on top. The bottom edge touches the body; the nose is to the left.
 */
import { t } from '../i18n/index.js';
import { surfaceTexture } from '../render/kit-textures.js';
import { moldOutline } from '../core/shapes.js';
import { SHEET_COLORS, getItem } from './catalog.js';
import { FIN_TEMPLATES, finFromTemplate, finMetrics } from './model.js';
import { playSound } from './sounds.js';

const byId = (id) => document.getElementById(id);
let C = null; // open session

/**
 * Opens the table. opts: { sheet, color, points, count, root, span, stability(fin) -> cal | null,
 * onDone(fin) } and, when the body narrows toward the tail, `mold`: { on, size: { root, span },
 * line(root) -> curve of the body under the fin }.
 */
export function openFinCutter(opts) {
  C = { template: 'classic', free: false, stroke: null, drag: -1, cutting: 0, hover: null, ...opts };
  C.molded = !!opts.mold?.on;
  const size = C.molded ? opts.mold.size : opts;
  C.points = (opts.points || finFromTemplate('classic', size.root, size.span)).map(p => [...p]);
  if (opts.points) C.template = null;
  const m = finMetrics(C.points);
  C.root = +m.root.toFixed(1); C.span = +m.span.toFixed(1);
  byId('modal-fincut').classList.replace('hidden', 'flex');
  renderControls();
  fitView();
  draw();
}

function close() { byId('modal-fincut').classList.replace('flex', 'hidden'); C = null; }

const fin = () => ({ sheet: C.sheet, color: C.color, points: C.points.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]), count: C.count, molded: C.molded });

function templateIcon(key) {
  const pts = FIN_TEMPLATES[key].map(([x, y]) => `${(4 + x * 24).toFixed(1)},${(29 - y * 24).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 38 32" class="w-9 h-8"><polygon points="${pts}" fill="currentColor" opacity=".85"/><line x1="1" x2="33" y1="30" y2="30" stroke="currentColor" stroke-width="2" opacity=".5"/></svg>`;
}

function renderControls() {
  const sheet = getItem(C.sheet);
  byId('fincut-sheet').textContent = t(`kit.${sheet.id}`);
  byId('fincut-templates').innerHTML = Object.keys(FIN_TEMPLATES).map(k =>
    `<button data-tpl="${k}" title="${t(`ws.fin.${k}`)}" aria-label="${t(`ws.fin.${k}`)}" class="ws-tpl ${k === C.template && !C.free ? 'on' : ''}">${templateIcon(k)}</button>`).join('')
    + `<button data-tpl="free" class="ws-tpl px-2 ${C.free ? 'on' : ''}"><span class="ms">draw</span><span class="text-[11px] font-semibold">${t('ws.cutter.free')}</span></button>`;
  byId('fincut-colors').innerHTML = sheet.colors ? SHEET_COLORS.map(c => `<button data-col="${c}" class="ws-swatch ${(C.color || sheet.look.tone) === c ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('') : '';
  byId('fincut-count').textContent = C.count;
  byId('fincut-mold-box').classList.toggle('hidden', !C.mold); byId('fincut-mold-box').classList.toggle('flex', !!C.mold);
  byId('fincut-mold').checked = C.molded;
  byId('fincut-hint').textContent = t(C.free ? 'ws.cutter.freeHint' : 'ws.cutter.hint');
  for (const [id, v] of [['root', C.root], ['span', C.span]]) { byId(`fincut-${id}`).value = v; byId(`fincut-${id}-val`).textContent = `${v.toFixed(1)} cm`; }
  updateResult();
}

function updateResult() {
  const sheet = getItem(C.sheet), g = finMetrics(whole()).area * sheet.gsm / 10000 * C.count;
  const s = C.stability?.(fin());
  const [key, col] = s == null ? ['', ''] : s < 0 ? ['ws.stab.bad', 'text-rose-300'] : s < 1 ? ['ws.stab.almost', 'text-amber-300'] : s <= 3 ? ['ws.stab.good', 'text-emerald-300'] : ['ws.stab.over', 'text-amber-300'];
  byId('fincut-result').innerHTML = `<span class="text-slate-300">${t('ws.cutter.result', { g: g.toFixed(1) })}</span>${key ? `<span class="${col} font-semibold">${t(key)} (${s.toFixed(1)} cal)</span>` : ''}`;
}

/** Curve of the body under the fin, in the coordinates of its points; null on a straight wall. */
const curve = () => { if (!C.molded) return null; const m = finMetrics(C.points); return C.mold.line(m.root).map(([x, y]) => [x + m.rootStart, y]); };
/** The outline that is cut from the sheet: the drawn shape plus what reaches down to the body. */
const whole = () => moldOutline(C.points, curve());

/* ---- view ---- */

const canvas = () => byId('fincut-canvas');

function fitView() {
  const c = canvas(), r = c.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.max(300, r.width * k); c.height = Math.max(200, r.height * k);
  const w = Math.max(16, C.root * 1.7, ...C.points.map(p => p[0] + 4)), deep = C.molded ? -Math.min(...curve().map(p => p[1])) : 0, h = Math.max(10, C.span + 3 + deep);
  C.k = Math.min(c.width / (w + 2), (c.height - 34 * k) / h);
  C.ox = (c.width - C.root * C.k) / 2 - C.k * 0.5; C.oy = c.height - 34 * k - deep * C.k; C.dpr = k;
}
const px = ([x, y]) => [C.ox + x * C.k, C.oy - y * C.k];
const cm = (e) => { const r = canvas().getBoundingClientRect(); return [((e.clientX - r.left) * canvas().width / r.width - C.ox) / C.k, (C.oy - (e.clientY - r.top) * canvas().height / r.height) / C.k]; };

function path(g, pts, closed = true) { g.beginPath(); pts.forEach((p, i) => { const [x, y] = px(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); if (closed) g.closePath(); }

function sheetPattern(g, sheet) {
  const tone = C.color || sheet.look.tone || sheet.look.tint;
  const tx = surfaceTexture(sheet.look.surface, tone);
  if (!tx) return { style: tone || '#dbeafe', alpha: sheet.look.surface === 'clear' ? 0.5 : 1 };
  const p = g.createPattern(tx.canvas, 'repeat');
  const s = tx.tile * C.k / tx.canvas.width;
  p.setTransform(new DOMMatrix().translate(C.ox, C.oy).scale(s, s));
  return { style: p, alpha: 1 };
}

function draw() {
  if (!C) return;
  const c = canvas(), g = c.getContext('2d'), sheet = getItem(C.sheet), W = c.width, H = c.height;
  g.fillStyle = '#1f6b52'; g.fillRect(0, 0, W, H);
  const { style, alpha } = sheetPattern(g, sheet);
  // The sheet, a little smaller than the mat
  const m = 10 * C.dpr, bottom = H - 34 * C.dpr, line = curve(), cut = whole();
  g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14 * C.dpr; g.globalAlpha = alpha; g.fillStyle = style; g.fillRect(m, m, W - 2 * m, bottom - m); g.restore();
  const done = C.cutting;
  g.fillStyle = `rgba(15,23,42,${0.35 + done * 0.35})`; g.fillRect(m, m, W - 2 * m, bottom - m);
  g.lineWidth = 1;
  for (let i = Math.ceil((m - C.ox) / C.k); i <= (W - m - C.ox) / C.k; i++) { g.strokeStyle = i % 5 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(C.ox + i * C.k, m); g.lineTo(C.ox + i * C.k, C.oy); g.stroke(); }
  for (let i = 0; i <= (C.oy - m) / C.k; i++) { g.strokeStyle = i % 5 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(m, C.oy - i * C.k); g.lineTo(W - m, C.oy - i * C.k); g.stroke(); }
  // The fin itself, bright
  path(g, cut); g.save(); g.clip(); g.globalAlpha = 1; g.fillStyle = sheet.look.surface === 'clear' ? '#eaf6ff' : style; g.fillRect(0, 0, W, H); g.restore();
  path(g, cut); g.lineJoin = 'round'; g.lineWidth = 2.4 * C.dpr;
  g.strokeStyle = '#0f172a'; g.setLineDash([]); g.stroke();
  g.strokeStyle = '#ffffff'; g.setLineDash([7 * C.dpr, 6 * C.dpr]); g.stroke(); g.setLineDash([]);
  // Body of the rocket under the fin
  const grd = g.createLinearGradient(0, C.oy, 0, H); grd.addColorStop(0, '#e2e8f0'); grd.addColorStop(1, '#64748b');
  g.fillStyle = grd;
  if (line) {
    // The straight wall, the shoulder under the fin and the neck behind it
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, C.oy);
    for (const p of line) g.lineTo(...px(p));
    g.lineTo(W, px(line[line.length - 1])[1]); g.lineTo(W, H); g.closePath(); g.fill();
  } else g.fillRect(0, C.oy, W, H - C.oy);
  g.fillStyle = '#0f172a'; g.font = `600 ${12 * C.dpr}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`\u2190  ${t('ws.cutter.body')}`, line ? W * 0.18 : W / 2, bottom + (H - bottom) / 2);
  if (C.stroke) { path(g, C.stroke, false); g.strokeStyle = '#fbbf24'; g.lineWidth = 3 * C.dpr; g.stroke(); } else if (!C.free && !done) {
    C.points.forEach((p, i) => { const [x, y] = px(p); g.beginPath(); g.arc(x, y, (i === C.drag ? 9 : 7) * C.dpr, 0, 7); g.fillStyle = p[1] <= 0.01 ? '#38bdf8' : '#ff8a1f'; g.fill(); g.lineWidth = 2 * C.dpr; g.strokeStyle = '#fff'; g.stroke(); });
  }
  if (done) {
    // Scissors run along the outline.
    const seg = C.points.map((p, i) => [px(p), px(C.points[(i + 1) % C.points.length])]).slice(0, -1);
    const len = seg.map(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1])), total = len.reduce((a, b) => a + b, 0);
    let left = total * done;
    g.strokeStyle = '#ff8a1f'; g.lineWidth = 4 * C.dpr; g.beginPath(); g.moveTo(...seg[0][0]);
    for (let i = 0; i < seg.length && left > 0; i++) { const k = Math.min(1, left / Math.max(1, len[i])), [a, b] = seg[i]; g.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); left -= len[i]; }
    g.stroke();
  }
}

/* ---- editing ---- */

function rescale(root, span) {
  const m = finMetrics(C.points), kx = root / m.root, ky = span / Math.max(0.1, m.span);
  C.points = C.points.map(([x, y]) => [(x - m.rootStart) * kx, y * ky]);
  C.root = root; C.span = span;
}

function syncSize() { const m = finMetrics(C.points); C.root = m.root; C.span = m.span; }

/** Turns a freehand stroke into a clean outline whose ends sit on the body. */
export function strokeToOutline(stroke) {
  if (stroke.length < 4) return null;
  let pts = stroke.map(([x, y]) => [x, Math.max(0, y)]);
  if (pts[0][0] > pts[pts.length - 1][0]) pts.reverse();
  pts[0][1] = 0; pts[pts.length - 1][1] = 0;
  const simplify = (a, eps) => {
    if (a.length < 3) return a;
    const [p, q] = [a[0], a[a.length - 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-6;
    let k = 0, d = 0;
    for (let i = 1; i < a.length - 1; i++) { const e = Math.abs((q[0] - p[0]) * (p[1] - a[i][1]) - (p[0] - a[i][0]) * (q[1] - p[1])) / L; if (e > d) { d = e; k = i; } }
    return d > eps ? [...simplify(a.slice(0, k + 1), eps).slice(0, -1), ...simplify(a.slice(k), eps)] : [p, q];
  };
  let eps = 0.15;
  let out = simplify(pts, eps);
  while (out.length > 24) { eps *= 1.4; out = simplify(pts, eps); }
  // Points on the body line in the middle of the stroke would split the fin.
  out = out.map((p, i) => (i && i < out.length - 1 ? [p[0], Math.max(0.15, p[1])] : p));
  const m = finMetrics(out);
  if (out.length < 3 || m.root < 1.5 || m.span < 1 || m.area < 1.5) return null;
  return out.map(([x, y]) => [x - out[0][0], y]);
}

function onDown(e) {
  if (!C || C.cutting) return;
  const p = cm(e);
  canvas().setPointerCapture(e.pointerId);
  if (C.free) { C.stroke = [p]; draw(); return; }
  const near = 16 * C.dpr / C.k;
  let best = -1, d = near;
  C.points.forEach((q, i) => { const k = Math.hypot(q[0] - p[0], q[1] - p[1]); if (k < d) { d = k; best = i; } });
  if (best < 0) {
    // On an edge: add a point there (not on the root line).
    for (let i = 0; i < C.points.length - 1; i++) {
      const [a, b] = [C.points[i], C.points[i + 1]], L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
      const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L2 || 1)));
      if (Math.hypot(a[0] + u * (b[0] - a[0]) - p[0], a[1] + u * (b[1] - a[1]) - p[1]) < near * 0.8) { C.points.splice(i + 1, 0, [p[0], Math.max(0.2, p[1])]); best = i + 1; break; }
    }
  }
  C.drag = best;
  if (best >= 0) C.template = null;
  draw();
}

function onMove(e) {
  if (!C) return;
  const p = cm(e);
  if (C.stroke) { const q = C.stroke[C.stroke.length - 1]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.12) C.stroke.push(p); draw(); return; }
  if (C.drag < 0) return;
  const i = C.drag, last = C.points.length - 1;
  const q = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
  if (i === 0) C.points[0] = [Math.min(q[0], C.points[last][0] - 1.5), 0];
  else if (i === last) C.points[last] = [Math.max(q[0], C.points[0][0] + 1.5), 0];
  else C.points[i] = [Math.max(-6, Math.min(30, q[0])), Math.max(0.2, Math.min(25, q[1]))];
  syncSize();
  draw(); updateResult();
}

function onUp() {
  if (!C) return;
  if (C.stroke) {
    const out = strokeToOutline(C.stroke);
    C.stroke = null;
    if (out) { C.points = out; C.free = false; C.template = null; syncSize(); }
  }
  if (C.drag >= 0) { const x0 = C.points[0][0]; C.points = C.points.map(([x, y]) => [x - x0, y]); syncSize(); }
  C.drag = -1;
  renderControls(); fitView(); draw();
}

export function initFinCutter() {
  const c = canvas();
  if (!c) return;
  c.addEventListener('pointerdown', onDown); c.addEventListener('pointermove', onMove);
  c.addEventListener('pointerup', onUp); c.addEventListener('pointercancel', onUp);
  byId('fincut-templates').addEventListener('click', (e) => {
    const k = e.target.closest('[data-tpl]')?.dataset.tpl;
    if (!k || !C) return;
    if (k === 'free') C.free = !C.free;
    else { C.free = false; C.template = k; C.points = finFromTemplate(k, C.root, C.span); }
    renderControls(); fitView(); draw();
  });
  byId('fincut-colors').addEventListener('click', (e) => { const col = e.target.closest('[data-col]')?.dataset.col; if (col && C) { C.color = col; renderControls(); draw(); } });
  for (const id of ['root', 'span']) byId(`fincut-${id}`).addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    rescale(id === 'root' ? v : C.root, id === 'span' ? v : C.span);
    byId(`fincut-${id}-val`).textContent = `${v.toFixed(1)} cm`; fitView(); draw(); updateResult();
  });
  byId('fincut-mold').addEventListener('change', (e) => {
    if (!C?.mold) return;
    C.molded = e.target.checked;
    // A shape from the list takes the usual size for its place; a drawn one keeps its own.
    if (C.template) { const s = C.molded ? C.mold.size : C.mold.flat; C.root = s.root; C.span = s.span; C.points = finFromTemplate(C.template, C.root, C.span); }
    renderControls(); fitView(); draw();
  });
  byId('fincut-less').addEventListener('click', () => { C.count = Math.max(2, C.count - 1); renderControls(); });
  byId('fincut-more').addEventListener('click', () => { C.count = Math.min(8, C.count + 1); renderControls(); });
  document.querySelectorAll('[data-close-fincut]').forEach(b => b.addEventListener('click', close));
  byId('fincut-ok').addEventListener('click', () => {
    if (!C || C.cutting) return;
    playSound('scissors');
    const start = performance.now();
    const step = () => {
      if (!C) return;
      C.cutting = Math.min(1, 0.001 + (performance.now() - start) / 700);
      draw();
      if (C.cutting < 1) { requestAnimationFrame(step); return; }
      const { onDone } = C, out = fin();
      close(); onDone(out);
    };
    step();
  });
  window.addEventListener('resize', () => { if (C) { fitView(); draw(); } });
}
