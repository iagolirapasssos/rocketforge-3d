/**
 * HUD superior (massa, CG, CP, estabilidade) e prévia de voo.
 */
import { state } from '../core/state.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';

export function updateTopHUD() {
  computeRocketPhysics();
  const a = state.aeroMetrics;
  document.getElementById('hud-mass').textContent = `${a.totalMassWet.toFixed(0)}g`;
  document.getElementById('hud-cg').textContent = `${a.cgRef.toFixed(1)} cm`;
  document.getElementById('hud-cp').textContent = `${a.cp.toFixed(1)} cm`;
  document.getElementById('rocket-len-badge').textContent = `${a.totalLength.toFixed(1)} cm`;

  const stab = a.stabilityRef;
  const stabEl = document.getElementById('hud-stab');
  const stabBox = document.getElementById('hud-stab-box');
  const alertBox = document.getElementById('stability-alert');
  stabEl.textContent = `${stab.toFixed(2)} cal`;

  if (stab < 1.0) {
    stabBox.className = 'bg-rose-950/80 border border-rose-500/70 rounded-lg px-2 py-1 flex flex-col items-end min-w-[86px]';
    stabEl.className = 'font-bold text-rose-400 leading-none';
    alertBox.className = 'mx-2 mb-2 p-2.5 rounded-lg border text-[11px] bg-rose-950/70 border-rose-500/50 text-rose-200 flex items-start gap-2';
    alertBox.innerHTML = '<span class="ms ms-sm text-rose-400 shrink-0">warning</span><span><b>Instável (&lt;1.0 cal):</b> Clique em <b>1.5</b> acima para auto-estabilizar com lastro no nariz.</span>';
    alertBox.classList.remove('hidden');
  } else if (stab > 2.8) {
    stabBox.className = 'bg-amber-950/70 border border-amber-500/60 rounded-lg px-2 py-1 flex flex-col items-end min-w-[86px]';
    stabEl.className = 'font-bold text-amber-400 leading-none';
    alertBox.className = 'mx-2 mb-2 p-2.5 rounded-lg border text-[11px] bg-amber-950/60 border-amber-500/40 text-amber-200 flex items-start gap-2';
    alertBox.innerHTML = '<span class="ms ms-sm text-amber-400 shrink-0">info</span><span><b>Superestável (&gt;2.8 cal):</b> Mais sensível a vento lateral.</span>';
    alertBox.classList.remove('hidden');
  } else {
    stabBox.className = 'bg-emerald-950/70 border border-emerald-500/50 rounded-lg px-2 py-1 flex flex-col items-end min-w-[86px]';
    stabEl.className = 'font-bold text-emerald-400 leading-none';
    alertBox.classList.add('hidden');
  }

  // Tabela de análise Barrowman
  const tbody = document.getElementById('analysis-table-body');
  if (tbody) {
    tbody.innerHTML = a.parts.map(p =>
      `<tr><td class="py-1.5 text-slate-200">${p.name}</td><td>${p.mass.toFixed(1)}</td><td>${p.cg.toFixed(1)}</td><td>${p.cn.toFixed(2)}</td><td>${p.cp ? p.cp.toFixed(1) : '-'}</td></tr>`
    ).join('');
  }
}

export function updateFlightPreview() {
  const res = runFlightSimulation();
  const s = res.simSummary;
  document.getElementById('preview-angle').textContent = `${state.config.env.elevationAngle}°`;
  document.getElementById('preview-range').textContent = `${s.range.toFixed(1)} m`;
  document.getElementById('preview-apogee').textContent = `${s.apogeeAlt.toFixed(1)} m`;
  document.getElementById('preview-vmax').textContent = `${s.maxVel.toFixed(1)} m/s`;
  document.getElementById('preview-vrod').textContent = `${s.rodExitVel.toFixed(1)} m/s`;

  document.getElementById('sim-sum-range').textContent = `${s.range.toFixed(1)} m`;
  document.getElementById('sim-sum-apogee').textContent = `${s.apogeeAlt.toFixed(1)} m`;
  document.getElementById('sim-sum-vmax').textContent = `${s.maxVel.toFixed(1)} m/s`;
  document.getElementById('sim-sum-time').textContent = `${s.flightTime.toFixed(2)} s`;
}
