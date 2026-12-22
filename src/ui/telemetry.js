/**
 * Telemetry tab: summary cards and interactive charts with flight event markers
 * (ROD = rod exit, BO = burnout, APO = apogee, REC = recovery).
 */
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';

export function renderTelemetryView() {
  if (!state.simData.length) runFlightSimulation();
  const cards = [
    { label: t('tele.range'), val: `${state.simSummary.range.toFixed(1)} m`, color: 'text-purple-400' },
    { label: t('tele.apogee'), val: `${state.simSummary.apogeeAlt.toFixed(1)} m`, color: 'text-sky-400' },
    { label: t('tele.maxVel'), val: `${state.simSummary.maxVel.toFixed(1)} m/s`, sub: `Mach ${state.simSummary.maxMach.toFixed(2)}`, color: 'text-emerald-400' },
    { label: t('tele.maxAcc'), val: `${state.simSummary.maxAccG.toFixed(1)} G`, color: 'text-amber-400' },
    { label: t('tele.rodExit'), val: `${state.simSummary.rodExitVel.toFixed(1)} m/s`, color: 'text-indigo-300' },
    { label: t('tele.flightTime'), val: `${state.simSummary.flightTime.toFixed(2)} s`, color: 'text-white' },
    { label: t('tele.landingVel'), val: `${state.simSummary.landingVel.toFixed(1)} m/s`, color: 'text-rose-400' }
  ];
  document.getElementById('telemetry-cards').innerHTML = cards.map(c => `
        <div class="glass-panel rounded-xl p-3 flex flex-col justify-between">
          <span class="text-[10px] text-slate-400 uppercase">${c.label}</span>
          <span class="text-base font-bold ${c.color} mt-1">${c.val}</span>
          ${c.sub ? `<span class="text-[10px] text-slate-400">${c.sub}</span>` : ''}
        </div>`).join('');
  renderAllCharts();
}

function drawInteractiveChart(canvasId, hoverId, field, unit, color, maxTimeOverride = null) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !state.simData.length) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const w = rect.width, h = rect.height;
  const padL = 46, padR = 14, padT = 16, padB = 26;
  const plotW = w - padL - padR, plotH = h - padT - padB;

  const filtered = maxTimeOverride ? state.simData.filter(d => d.t <= maxTimeOverride) : state.simData;
  const maxT = Math.max(0.1, filtered[filtered.length - 1]?.t || 1);
  const maxVal = Math.max(1, ...filtered.map(d => d[field])) * 1.1;

  function drawBase(hoverIdx = -1) {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.fillStyle = '#94a3b8'; ctx.font = '10px JetBrains Mono'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      const v = maxVal * (1 - i / 4);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(v.toFixed(v >= 100 ? 0 : 1), 4, y + 3);
    }
    for (let i = 0; i <= 5; i++) {
      const x = padL + (plotW * i) / 5;
      ctx.fillText(`${((maxT * i) / 5).toFixed(1)}s`, x - 12, h - 6);
    }

    // OpenRocket-style event markers (ROD, BO, APO, REC)
    const evList = [
      ['ROD', state.simEvents.rodExit, '#38bdf8'],
      ['BO', state.simEvents.burnout, '#f97316'],
      ['APO', state.simEvents.apogee, '#10b981'],
      ['REC', state.simEvents.chute, '#f43f5e']
    ];
    evList.forEach(([lbl, tEv, col]) => {
      if (tEv == null || tEv > maxT) return;
      const px = padL + (tEv / maxT) * plotW;
      ctx.setLineDash([4, 3]); ctx.strokeStyle = col;
      ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + plotH); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = col; ctx.font = '9px JetBrains Mono';
      ctx.fillText(lbl, px + 2, padT + 9);
    });

    ctx.beginPath();
    filtered.forEach((d, idx) => {
      const x = padL + (d.t / maxT) * plotW;
      const y = padT + plotH - (d[field] / maxVal) * plotH;
      if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.lineTo(padL + plotW, padT + plotH); ctx.lineTo(padL, padT + plotH); ctx.closePath();
    ctx.fillStyle = color + '24'; ctx.fill();

    if (hoverIdx >= 0 && filtered[hoverIdx]) {
      const d = filtered[hoverIdx];
      const x = padL + (d.t / maxT) * plotW, y = padT + plotH - (d[field] / maxVal) * plotH;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  drawBase();
  canvas.onmousemove = (e) => {
    const r = canvas.getBoundingClientRect();
    const targetT = Math.max(0, Math.min(1, (e.clientX - r.left - padL) / plotW)) * maxT;
    let best = 0, bestDiff = Infinity;
    for (let i = 0; i < filtered.length; i++) {
      const diff = Math.abs(filtered[i].t - targetT);
      if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    drawBase(best);
    const d = filtered[best];
    document.getElementById(hoverId).textContent = `t = ${d.t.toFixed(2)}s | ${d[field].toFixed(2)} ${unit}`;
  };
  canvas.onmouseleave = () => { drawBase(-1); document.getElementById(hoverId).textContent = t('tele.hover'); };
}

function drawTrajectoryChart() {
  const canvas = document.getElementById('chart-trajectory');
  if (!canvas || !state.simData.length) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const w = rect.width, h = rect.height;
  const padL = 48, padR = 18, padT = 14, padB = 26;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const maxX = Math.max(10, ...state.simData.map(d => Math.abs(d.x))) * 1.08;
  const maxY = Math.max(10, ...state.simData.map(d => d.y)) * 1.12;

  function draw(hoverIdx = -1) {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148,163,184,0.14)'; ctx.fillStyle = '#94a3b8'; ctx.font = '10px JetBrains Mono';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(`${(maxY * (1 - i / 4)).toFixed(0)}m`, 4, y + 3);
    }
    for (let i = 0; i <= 5; i++) {
      const x = padL + (plotW * i) / 5;
      ctx.fillText(`${((maxX * i) / 5).toFixed(0)}m`, x - 12, h - 6);
    }
    ctx.beginPath();
    state.simData.forEach((d, idx) => {
      const x = padL + (Math.abs(d.x) / maxX) * plotW, y = padT + plotH - (d.y / maxY) * plotH;
      if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.4; ctx.stroke();
    if (hoverIdx >= 0 && state.simData[hoverIdx]) {
      const d = state.simData[hoverIdx];
      const x = padL + (Math.abs(d.x) / maxX) * plotW, y = padT + plotH - (d.y / maxY) * plotH;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  draw();
  canvas.onmousemove = (e) => {
    const r = canvas.getBoundingClientRect();
    const targetX = Math.max(0, Math.min(1, (e.clientX - r.left - padL) / plotW)) * maxX;
    let best = 0, bestDiff = Infinity;
    for (let i = 0; i < state.simData.length; i++) {
      const diff = Math.abs(Math.abs(state.simData[i].x) - targetX);
      if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    draw(best);
    const d = state.simData[best];
    document.getElementById('hover-traj').textContent = t('tele.hoverTraj', { x: Math.abs(d.x).toFixed(1), y: d.y.toFixed(1) });
  };
  canvas.onmouseleave = () => { draw(-1); document.getElementById('hover-traj').textContent = t('tele.hover'); };
}

export function renderAllCharts() {
  drawTrajectoryChart();
  drawInteractiveChart('chart-altitude', 'hover-alt', 'y', 'm', '#38bdf8');
  drawInteractiveChart('chart-velocity', 'hover-vel', 'speed', 'm/s', '#34d399');
  drawInteractiveChart('chart-accel', 'hover-acc', 'accG', 'G', '#fbbf24');
  drawInteractiveChart('chart-thrust', 'hover-thrust', 'thrust', 'N', '#fb7185', (state.simSummary.burnTime || 1.5) * 1.4);
}
