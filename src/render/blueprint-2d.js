/**
 * OpenRocket-style 2D views: side view (profile with ruler, components, CG and CP symbols)
 * and rear view (fin sets around the body).
 */
import { state } from '../core/state.js';
import { customExtent, walkLayoutChildren } from '../core/components.js';
import { defaultShapeParameter, noseRadiusAt, transitionRadiusAt } from '../core/shapes.js';
import { analyzeFinGeometry } from '../physics/fin-geometry.js';

const FIN_COLORS = ['#f59e0b', '#a78bfa', '#34d399', '#f472b6', '#60a5fa'];

export function draw2DView() {
  const canvas = document.getElementById('canvas-2d');
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width; canvas.height = rect.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#070b14'; ctx.fillRect(0, 0, canvas.width, canvas.height);

  const a = state.aeroMetrics;
  if (!a.layout) return;
  if (state.editorView === '2d-side') drawSide(ctx, canvas, a);
  else drawRear(ctx, canvas, a);
}

function drawSide(ctx, canvas, a) {
  const pad = 75;
  const finEntries = [];
  walkLayoutChildren(a.layout, (e, parent, pod) => { if (e.comp.type === 'finset' && !pod) finEntries.push(e); });
  let podReach = 0;
  walkLayoutChildren(a.layout, (e, parent, pod) => { if (e.comp.type === 'podset' && !pod) podReach = Math.max(podReach, (e.radial || 0) + (e.pods?.maxDiameter || 0) / 2); });
  const maxSpan = Math.max(0, ...finEntries.map(c => analyzeFinGeometry(c.comp).span));
  const halfH = Math.max(a.D / 2 + maxSpan, podReach + maxSpan);
  const scale = Math.min((canvas.width - pad * 2) / a.totalLength, (canvas.height - pad * 2) / Math.max(a.D * 4.5, halfH * 2.4));
  const ox = (canvas.width - a.totalLength * scale) / 2;
  const cy = canvas.height / 2;
  const X = (cm) => ox + cm * scale;
  const Rpx = (cm) => cm * scale;

  // Ruler (cm)
  const rulerY = cy + Math.max(Rpx(a.D / 2) * 2.8, Rpx(halfH) + 24);
  ctx.strokeStyle = '#334155'; ctx.fillStyle = '#64748b'; ctx.font = '10px JetBrains Mono'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(ox, rulerY); ctx.lineTo(X(a.totalLength), rulerY); ctx.stroke();
  const step = a.totalLength > 150 ? 10 : 5;
  for (let cm = 0; cm <= Math.ceil(a.totalLength); cm += step) {
    const px = X(cm);
    const major = cm % (step * 2) === 0;
    ctx.beginPath(); ctx.moveTo(px, rulerY); ctx.lineTo(px, rulerY + (major ? 8 : 4)); ctx.stroke();
    if (major) ctx.fillText(`${cm}`, px - 6, rulerY + 18);
  }

  // Center line
  ctx.setLineDash([6, 4]); ctx.strokeStyle = '#1e293b';
  ctx.beginPath(); ctx.moveTo(ox - 20, cy); ctx.lineTo(X(a.totalLength) + 20, cy); ctx.stroke();
  ctx.setLineDash([]);

  let finIdx = 0;
  const INTERNAL_COLORS = { innertube: '#a3e635', mass: '#2dd4bf', parachute: '#f472b6', streamer: '#fb923c', shockcord: '#facc15', tubecoupler: '#bef264', centeringring: '#fdba74', bulkhead: '#fdba74', engineblock: '#fb923c' };

  // A stack of body parts (the rocket, or one pod drawn `dy` cm off the axis).
  const drawStack = (items, dy) => {
    const cyS = cy - Rpx(dy);
    for (const it of items) {
      const c = it.comp;
      const sel = c.id === state.selectedComp;
      ctx.lineWidth = sel ? 3 : 2;
      const x0 = X(it.x0), x1 = X(it.x0 + it.length);
      const r1 = Rpx(it.foreD / 2), r2 = Rpx(it.aftD / 2);
      if (it.length <= 0 || Math.max(r1, r2) <= 0) { drawChildren(it.children, dy); continue; }
      if (c.type === 'nosecone') {
        const p = c.shapeParameter ?? defaultShapeParameter(c.profile);
        const R = Math.max(r1, r2);
        ctx.strokeStyle = sel ? '#7dd3fc' : '#38bdf8';
        outline(ctx, 24, t => [x0 + (x1 - x0) * t, noseRadiusAt(c.profile, c.flipped ? 1 - t : t, R, x1 - x0, p)], cyS);
      } else if (c.type === 'bodytube') {
        ctx.strokeStyle = sel ? '#ffffff' : '#e2e8f0';
        ctx.strokeRect(x0, cyS - r1, x1 - x0, r1 * 2);
      } else {
        const p = c.shapeParameter ?? defaultShapeParameter(c.shape);
        ctx.strokeStyle = sel ? '#67e8f9' : '#22d3ee';
        outline(ctx, 12, t => [x0 + (x1 - x0) * t, transitionRadiusAt(c.shape, t, r1, r2, p)], cyS);
      }
      drawChildren(it.children, dy);
    }
  };

  const drawChildren = (entries, dy) => {
    const cyS = cy - Rpx(dy);
    for (const ch of entries) {
      const k = ch.comp;
      const chSel = k.id === state.selectedComp;
      const pr = Rpx(ch.parentR);
      if (k.type === 'finset') {
        const geom = analyzeFinGeometry(k);
        const col = FIN_COLORS[finIdx++ % FIN_COLORS.length];
        ctx.strokeStyle = chSel ? '#ffffff' : col; ctx.fillStyle = col + '28'; ctx.lineWidth = chSel ? 2.5 : 2;
        [-1, 1].forEach(sign => {
          ctx.beginPath();
          geom.pts.forEach((p, i) => {
            const px = X(ch.x0 + p[0]), py = cyS + sign * (pr + p[1] * scale);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.closePath(); ctx.fill(); ctx.stroke();
        });
      } else if (k.type === 'tubefinset') {
        const ro = Rpx(ch.outerR ?? (k.outerDiameter || 2.5) / 2);
        ctx.strokeStyle = chSel ? '#ffffff' : '#fcd34d'; ctx.lineWidth = chSel ? 2.5 : 1.8;
        [-1, 1].forEach(sign => ctx.strokeRect(X(ch.x0), cyS + sign * (pr + ro) - ro, Rpx(ch.length), ro * 2));
      } else if (k.type === 'launchlug' || k.type === 'railbutton') {
        const h = Math.max(2, Rpx(k.type === 'launchlug' ? k.diameter : k.height));
        const w = k.type === 'launchlug' ? Rpx(ch.length) : Math.max(2, Rpx(k.outerDiameter));
        ctx.strokeStyle = chSel ? '#ffffff' : '#94a3b8'; ctx.lineWidth = 1.5;
        for (let i = 0; i < Math.max(1, k.count || 1); i++) ctx.strokeRect(X(ch.x0 + i * (k.separation || 0)), cyS - pr - h, w, h);
      } else if (k.type === 'podset') {
        const n = Math.max(1, k.count || 1);
        for (let i = 0; i < n; i++) {
          const ang = (k.angleDeg || 0) * Math.PI / 180 + (i * 2 * Math.PI) / n;
          const off = (ch.radial || 0) * Math.cos(ang);
          if (Math.abs(Math.cos(ang)) < 0.2 && n > 1) continue;
          drawStack(ch.pods.items, dy + off);
        }
        continue;
      } else if (k.type === 'custom') {
        ctx.strokeStyle = chSel ? '#ffffff' : '#e879f9'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
        const asset = state.assets[k.assetId];
        const ext = asset?.size ? customExtent(k, asset) : [2, 2, 2];
        const hh = Rpx(ext[0]);
        const yC = k.radial === 'axis' ? cyS - Rpx(k.radialOffset || 0) : cyS - pr - Rpx(k.radialOffset || 0) - Rpx(ext[0]) / 2;
        ctx.strokeRect(X(ch.x0), yC - hh / 2, Rpx(ch.length), hh);
        ctx.setLineDash([]);
      } else if (INTERNAL_COLORS[k.type]) {
        // Internal parts: dashed outline inside the body
        if ((k.type === 'parachute' || k.type === 'streamer') && k.enabled === false) continue;
        ctx.strokeStyle = chSel ? '#ffffff' : INTERNAL_COLORS[k.type]; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
        const r = ch.outerR != null ? Rpx(ch.outerR) : (k.packedDiameter > 0 ? Rpx(k.packedDiameter / 2) : Rpx(ch.parentInnerR ?? ch.parentR) * 0.75);
        const n = Math.max(1, k.count || 1);
        for (let i = 0; i < n; i++) ctx.strokeRect(X(ch.x0 + i * (k.separation || 0)), cyS - r, Math.max(1, Rpx(ch.length)), r * 2);
        if (k.type === 'mass' || k.type === 'parachute' || k.type === 'streamer') {
          ctx.beginPath(); ctx.moveTo(X(ch.x0), cyS - r); ctx.lineTo(X(ch.x0 + ch.length), cyS + r); ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      if (ch.children?.length) drawChildren(ch.children, dy);
    }
  };

  drawStack(a.layout.items, 0);

  // Official OpenRocket CG and CP symbols
  const cgX = X(a.cgRef), cpX = X(a.cp);
  ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cgX, cy, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cgX, cy); ctx.arc(cgX, cy, 9, 0, Math.PI / 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cgX, cy); ctx.arc(cgX, cy, 9, Math.PI, Math.PI * 1.5); ctx.fill();
  ctx.fillText('CG', cgX - 8, cy - 15);

  ctx.strokeStyle = '#f43f5e'; ctx.fillStyle = '#f43f5e';
  ctx.beginPath(); ctx.arc(cpX, cy, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cpX, cy, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillText('CP', cpX - 8, cy + 23);
}

/** Draws a closed profile symmetric about the center line. fn(t) -> [px, radiusPx]. */
function outline(ctx, steps, fn, cy) {
  const top = [], bottom = [];
  for (let i = 0; i <= steps; i++) {
    const [px, r] = fn(i / steps);
    top.push([px, cy - r]); bottom.push([px, cy + r]);
  }
  ctx.beginPath();
  top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  bottom.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.stroke();
}

function drawRear(ctx, canvas, a) {
  const cx = canvas.width / 2, cy = canvas.height / 2;
  const finsets = [];
  walkLayoutChildren(a.layout, (e, parent, pod) => { if (e.comp.type === 'finset' && !pod) finsets.push(e); });
  const tubes = [], pods = [];
  walkLayoutChildren(a.layout, (e, parent, pod) => {
    if (pod) return;
    if (e.comp.type === 'tubefinset') tubes.push(e);
    if (e.comp.type === 'podset') pods.push(e);
  });
  const maxSpan = Math.max(0, ...finsets.map(f => analyzeFinGeometry(f.comp).span), ...tubes.map(t => 2 * (t.outerR || 0)));
  const podReach = Math.max(0, ...pods.map(p => (p.radial || 0) + (p.pods?.maxDiameter || 0) / 2));
  const scale = Math.min(canvas.width, canvas.height) / Math.max(a.D * 4.5, (a.D / 2 + maxSpan) * 2.6, podReach * 2.6);
  const R = (a.D / 2) * scale;
  ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

  const around = (e, n, offsetDeg, fn) => {
    for (let i = 0; i < n; i++) fn((offsetDeg || 0) * Math.PI / 180 + (i * Math.PI * 2) / n);
  };
  tubes.forEach(t => {
    const ro = (t.outerR || 1) * scale, pr = t.parentR * scale;
    ctx.strokeStyle = t.comp.id === state.selectedComp ? '#ffffff' : '#fcd34d'; ctx.lineWidth = 1.8;
    around(t, t.comp.count || 6, t.comp.angleDeg, ang => { ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * (pr + ro), cy + Math.sin(ang) * (pr + ro), ro, 0, Math.PI * 2); ctx.stroke(); });
  });
  pods.forEach(p => {
    const rp = (p.pods?.maxDiameter || 1) / 2 * scale, rr = (p.radial || 0) * scale;
    ctx.strokeStyle = p.comp.id === state.selectedComp ? '#ffffff' : '#a5b4fc'; ctx.lineWidth = 1.8;
    around(p, p.comp.count || 2, p.comp.angleDeg, ang => { ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, rp, 0, Math.PI * 2); ctx.stroke(); });
  });

  finsets.forEach((f, idx) => {
    const k = f.comp;
    const geom = analyzeFinGeometry(k);
    const pr = f.parentR * scale;
    ctx.strokeStyle = k.id === state.selectedComp ? '#ffffff' : FIN_COLORS[idx % FIN_COLORS.length];
    ctx.lineWidth = Math.max(2.5, (k.thickness / 10) * scale);
    const rot = ((k.rotationDeg || 0) * Math.PI) / 180;
    for (let i = 0; i < k.count; i++) {
      const ang = rot + (i * Math.PI * 2) / k.count;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * pr, cy + Math.sin(ang) * pr);
      ctx.lineTo(cx + Math.cos(ang) * (pr + geom.span * scale), cy + Math.sin(ang) * (pr + geom.span * scale));
      ctx.stroke();
    }
  });
}
