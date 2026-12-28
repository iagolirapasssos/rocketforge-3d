/**
 * Freeform fin editor (modal): drag vertices, add/remove points and round corners.
 * It edits the selected fin set (or the first fin set of the rocket).
 */
import { refreshAll } from '../app/controller.js';
import { componentsOfType, findComponent } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { finOutline } from '../core/shapes.js';
import { state } from '../core/state.js';
import { FREEFORM_FIN_PRESETS } from '../data/presets.js';
import { t } from '../i18n/index.js';
import { showToast } from './modals.js';

/** The fin set being edited: the selected one, else the first one. Forces freeform mode. */
function editingFinSet() {
  const sel = findComponent(state.config, state.selectedComp)?.comp;
  const fin = sel?.type === 'finset' ? sel : componentsOfType(state.config, 'finset')[0];
  if (!fin) return null;
  if (fin.mode !== 'freeform' || !fin.points || fin.points.length < 3) {
    fin.points = (fin.points && fin.points.length >= 3) ? fin.points : [[0, 0], [fin.sweep, fin.span], [fin.sweep + fin.tipChord, fin.span], [fin.rootChord, 0]];
    fin.mode = 'freeform';
  }
  return fin;
}
const finPoints = () => editingFinSet()?.points || [];

function getModalFinTransform() {
  const c = document.getElementById('modal-fin-canvas');
  const scale = 22; // px per cm
  const ox = 160;
  const oy = c.height - 85; // generous bottom margin to edit the root (y = 0)
  return { c, scale, ox, oy };
}

export function drawModalFinEditor() {
  const { c, scale, ox, oy } = getModalFinTransform();
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#070b14'; ctx.fillRect(0, 0, c.width, c.height);

  // 1 cm grid
  ctx.strokeStyle = 'rgba(56,189,248,0.10)'; ctx.lineWidth = 1;
  for (let x = ox % scale; x < c.width; x += scale) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke(); }
  for (let y = oy % scale; y < c.height; y += scale) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke(); }

  // Body line (y = 0)
  ctx.setLineDash([8, 5]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(c.width, oy); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#38bdf8'; ctx.font = '11px JetBrains Mono';
  ctx.fillText(t('finEditor.rootLine'), 18, oy + 24);

  const pts = finPoints();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  const fin = editingFinSet();
  (fin ? finOutline(fin) : pts).forEach((p, i) => {
    const px = ox + p[0] * scale, py = oy - p[1] * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.fill(); ctx.stroke();

  pts.forEach((p, i) => {
    const px = ox + p[0] * scale, py = oy - p[1] * scale;
    const sel = i === state.selectedFinPtIdx;
    ctx.fillStyle = sel ? '#38bdf8' : (i === 0 || i === pts.length - 1 ? '#22c55e' : '#ffffff');
    ctx.strokeStyle = sel ? '#ffffff' : '#0b101d';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, sel ? 7.5 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  const info = document.getElementById('modal-fin-info');
  if (state.selectedFinPtIdx >= 0 && pts[state.selectedFinPtIdx]) {
    const p = pts[state.selectedFinPtIdx];
    info.textContent = t('finEditor.vertex', { n: state.selectedFinPtIdx + 1, x: p[0].toFixed(1), y: p[1].toFixed(1) });
  } else {
    info.textContent = t('finEditor.clickVertex');
  }
}

export function initModalFinEditorEvents() {
  const c = document.getElementById('modal-fin-canvas');
  let dragging = false;
  const getXY = (e) => {
    const r = c.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return [(cx - r.left) * (c.width / r.width), (cy - r.top) * (c.height / r.height)];
  };
  const onDown = (e) => {
    const { scale, ox, oy } = getModalFinTransform();
    const [mx, my] = getXY(e);
    const pts = finPoints();
    let found = -1;
    pts.forEach((p, i) => {
      if (Math.hypot(mx - (ox + p[0] * scale), my - (oy - p[1] * scale)) < 14) found = i;
    });
    state.selectedFinPtIdx = found;
    dragging = found >= 0;
    if (dragging) pushHistory();
    drawModalFinEditor();
  };
  const onMove = (e) => {
    if (!dragging || state.selectedFinPtIdx < 0) return;
    e.preventDefault();
    const { scale, ox, oy } = getModalFinTransform();
    const [mx, my] = getXY(e);
    const pts = finPoints();
    const xCm = Math.round(Math.max(-4, Math.min(24, (mx - ox) / scale)) * 10) / 10;
    const yCm = Math.round(Math.max(0, Math.min(14, (oy - my) / scale)) * 10) / 10;
    if (state.selectedFinPtIdx === 0 || state.selectedFinPtIdx === pts.length - 1) {
      pts[state.selectedFinPtIdx] = [Math.max(0, xCm), 0];
    } else {
      pts[state.selectedFinPtIdx] = [xCm, Math.max(0.2, yCm)];
    }
    drawModalFinEditor();
    refreshAll(false);
  };
  const onUp = () => { dragging = false; };
  c.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  c.addEventListener('touchstart', onDown, { passive: false });
  c.addEventListener('touchmove', onMove, { passive: false });
  c.addEventListener('touchend', onUp);

  document.getElementById('btn-modal-fin-add').addEventListener('click', () => {
    pushHistory();
    const pts = finPoints();
    const i = Math.max(0, Math.min(state.selectedFinPtIdx >= 0 ? state.selectedFinPtIdx : 1, pts.length - 2));
    pts.splice(i + 1, 0, [
      Math.round(((pts[i][0] + pts[i + 1][0]) / 2) * 10) / 10,
      Math.max(0.5, Math.round(((pts[i][1] + pts[i + 1][1]) / 2 + 0.8) * 10) / 10)
    ]);
    state.selectedFinPtIdx = i + 1;
    drawModalFinEditor(); refreshAll(false);
  });

  document.getElementById('btn-modal-fin-del').addEventListener('click', () => {
    pushHistory();
    const pts = finPoints();
    if (state.selectedFinPtIdx > 0 && state.selectedFinPtIdx < pts.length - 1 && pts.length > 3) {
      pts.splice(state.selectedFinPtIdx, 1);
      state.selectedFinPtIdx = Math.max(0, state.selectedFinPtIdx - 1);
      drawModalFinEditor(); refreshAll(false);
    }
  });

  document.getElementById('btn-modal-fin-round').addEventListener('click', () => {
    pushHistory();
    const pts = finPoints();
    const i = state.selectedFinPtIdx;
    if (i <= 0 || i >= pts.length - 1) return showToast(t('toast.selectInnerVertex'));
    const radCm = Math.max(0.2, parseFloat(document.getElementById('fin-round-radius').value) || 1.5);
    const angDeg = Math.max(20, parseFloat(document.getElementById('fin-round-angle').value) || 90);
    const segs = Math.max(3, Math.round(angDeg / 15));
    const pPrev = pts[i - 1], pCur = pts[i], pNext = pts[i + 1];
    const v1 = [pPrev[0] - pCur[0], pPrev[1] - pCur[1]];
    const v2 = [pNext[0] - pCur[0], pNext[1] - pCur[1]];
    const l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
    const d = Math.min(radCm, l1 * 0.42, l2 * 0.42);
    const pA = [pCur[0] + (v1[0] / l1) * d, pCur[1] + (v1[1] / l1) * d];
    const pB = [pCur[0] + (v2[0] / l2) * d, pCur[1] + (v2[1] / l2) * d];
    const arc = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, mt = 1 - t;
      arc.push([
        Math.round((mt * mt * pA[0] + 2 * mt * t * pCur[0] + t * t * pB[0]) * 100) / 100,
        Math.round((mt * mt * pA[1] + 2 * mt * t * pCur[1] + t * t * pB[1]) * 100) / 100
      ]);
    }
    pts.splice(i, 1, ...arc);
    state.selectedFinPtIdx = i + Math.floor(segs / 2);
    drawModalFinEditor(); refreshAll(false);
    showToast(t('toast.vertexRounded', { r: radCm, a: angDeg }));
  });

  document.querySelectorAll('.fin-modal-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = FREEFORM_FIN_PRESETS[btn.dataset.finpreset];
      if (p) {
        const fin = editingFinSet();
        if (!fin) return;
        pushHistory();
        fin.points = p.pts.map(pt => [...pt]);
        state.selectedFinPtIdx = 1;
        drawModalFinEditor(); refreshAll(false);
      }
    });
  });
}
