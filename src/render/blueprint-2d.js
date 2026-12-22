/**
 * Vistas 2D no estilo OpenRocket (lateral e traseira).
 */
import { state } from '../core/state.js';

export function draw2DView() {
  const canvas = document.getElementById('canvas-2d');
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width; canvas.height = rect.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#070b14'; ctx.fillRect(0, 0, canvas.width, canvas.height);

  const a = state.aeroMetrics;
  const r = state.config;
  if (state.editorView === '2d-side') {
    const pad = 75;
    const scale = Math.min((canvas.width - pad * 2) / a.totalLength, (canvas.height - pad * 2) / (a.D * 4.5));
    const ox = (canvas.width - a.totalLength * scale) / 2;
    const cy = canvas.height / 2;
    const R = (a.D / 2) * scale;

    // Régua em cm
    ctx.strokeStyle = '#334155'; ctx.fillStyle = '#64748b'; ctx.font = '10px JetBrains Mono';
    ctx.beginPath(); ctx.moveTo(ox, cy + R * 2.8); ctx.lineTo(ox + a.totalLength * scale, cy + R * 2.8); ctx.stroke();
    for (let cm = 0; cm <= Math.ceil(a.totalLength); cm += 5) {
      const px = ox + cm * scale;
      ctx.beginPath(); ctx.moveTo(px, cy + R * 2.8); ctx.lineTo(px, cy + R * 2.8 + (cm % 10 === 0 ? 8 : 4)); ctx.stroke();
      if (cm % 10 === 0) ctx.fillText(`${cm}`, px - 6, cy + R * 2.8 + 18);
    }

    // Eixo central
    ctx.setLineDash([6, 4]); ctx.strokeStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(ox - 20, cy); ctx.lineTo(ox + a.totalLength * scale + 20, cy); ctx.stroke();
    ctx.setLineDash([]);

    // Nariz
    const xNose = ox + r.nose.length * scale;
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, cy);
    ctx.quadraticCurveTo(ox + r.nose.length * 0.45 * scale, cy - R, xNose, cy - R);
    ctx.lineTo(xNose, cy + R);
    ctx.quadraticCurveTo(ox + r.nose.length * 0.45 * scale, cy + R, ox, cy);
    ctx.stroke();

    // Fuselagem
    const xBodyEnd = xNose + r.body.length * scale;
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(xNose, cy - R, r.body.length * scale, R * 2);

    // Boat-tail
    if (r.boattail.enabled) {
      const Rbt = (r.boattail.rearDia / 2) * scale;
      const xBtEnd = xBodyEnd + r.boattail.length * scale;
      ctx.strokeStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(xBodyEnd, cy - R); ctx.lineTo(xBtEnd, cy - Rbt);
      ctx.lineTo(xBtEnd, cy + Rbt); ctx.lineTo(xBodyEnd, cy + R);
      ctx.stroke();
    }

    // Aletas Principais & Superiores
    const drawFinPoly = (x0, pts, col) => {
      ctx.strokeStyle = col; ctx.fillStyle = col + '28';
      [-1, 1].forEach(sign => {
        ctx.beginPath();
        pts.forEach((p, i) => {
          const px = x0 + p[0] * scale, py = cy + sign * (R + p[1] * scale);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
    };
    const xF0 = xBodyEnd - (r.fins.posFromBase + a.finGeom.rootChord) * scale;
    drawFinPoly(xF0, a.finGeom.pts, '#f59e0b');
    if (r.upperfins.enabled && a.ufinGeom) {
      drawFinPoly(ox + r.upperfins.posFromTip * scale, a.ufinGeom.pts, '#a78bfa');
    }

    // Símbolos Oficiais OpenRocket: CG & CP
    const cgX = ox + a.cgRef * scale, cpX = ox + a.cp * scale;
    ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(cgX, cy, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cgX, cy); ctx.arc(cgX, cy, 9, 0, Math.PI / 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cgX, cy); ctx.arc(cgX, cy, 9, Math.PI, Math.PI * 1.5); ctx.fill();
    ctx.fillText('CG', cgX - 8, cy - 15);

    ctx.strokeStyle = '#f43f5e'; ctx.fillStyle = '#f43f5e';
    ctx.beginPath(); ctx.arc(cpX, cy, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cpX, cy, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillText('CP', cpX - 8, cy + 23);
  } else {
    // 2D Vista Traseira (mostra rotação das aletas em torno do corpo)
    const cx = canvas.width / 2, cy = canvas.height / 2;
    const scale = Math.min(canvas.width, canvas.height) / (a.D * 4.5);
    const R = (a.D / 2) * scale;
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    const drawRear = (f, spanCm, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.5, (f.thickness / 10) * scale);
      const rot = ((f.rotationDeg || 0) * Math.PI) / 180;
      for (let i = 0; i < f.count; i++) {
        const ang = rot + (i * Math.PI * 2) / f.count;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
        ctx.lineTo(cx + Math.cos(ang) * (R + spanCm * scale), cy + Math.sin(ang) * (R + spanCm * scale));
        ctx.stroke();
      }
    };
    drawRear(r.fins, a.finGeom.span, '#f59e0b');
    if (r.upperfins.enabled && a.ufinGeom) drawRear(r.upperfins, a.ufinGeom.span, '#a78bfa');
  }
}
