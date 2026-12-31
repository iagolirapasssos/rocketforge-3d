/**
 * Top HUD (mass, CG, CP, stability), component analysis table and flight preview.
 */
import { findComponent } from '../core/components.js';
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { componentLabel, escapeHtml } from './component-tree.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';

export function updateTopHUD() {
  computeRocketPhysics();
  const a = state.aeroMetrics;
  // Water and vinegar rockets show the empty rocket: the liquid is propellant, not structure
  const liquid = state.config.propulsionMode === 'pet' || state.config.propulsionMode === 'vinegar';
  document.getElementById('hud-mass').textContent = `${(liquid ? a.totalMassDry : a.totalMassWet).toFixed(0)}g`;
  const massLabel = document.getElementById('hud-mass-label');
  if (massLabel) massLabel.textContent = t(liquid ? 'hud.massEmpty' : 'hud.mass');
  document.getElementById('hud-cg').textContent = `${a.cgRef.toFixed(1)} cm`;
  document.getElementById('hud-cp').textContent = `${a.cp.toFixed(1)} cm`;
  document.getElementById('rocket-len-badge').textContent = `${a.totalLength.toFixed(1)} cm`;

  const stab = Math.round(a.stabilityRef * 100) / 100; // judged as shown, so 1.00 cal is never called unstable
  const stabEl = document.getElementById('hud-stab');
  const stabBox = document.getElementById('hud-stab-box');
  const alertBox = document.getElementById('stability-alert');
  stabEl.textContent = `${stab.toFixed(2)} cal`;

  if (stab < 0) {
    stabBox.className = 'bg-rose-950/80 border border-rose-500/70 rounded-lg px-2 py-1 flex flex-col items-end min-w-[86px]';
    stabEl.className = 'font-bold text-rose-400 leading-none';
    alertBox.className = 'mx-2 mb-2 p-2.5 rounded-lg border text-[11px] bg-rose-950/70 border-rose-500/50 text-rose-200 flex items-start gap-2';
    alertBox.innerHTML = `<span class="ms ms-sm text-rose-400 shrink-0">warning</span><span>${t('hud.unstable')}</span>`;
    alertBox.classList.remove('hidden');
  } else if (stab < 1 || stab > 2.8) {
    stabBox.className = 'bg-amber-950/70 border border-amber-500/60 rounded-lg px-2 py-1 flex flex-col items-end min-w-[86px]';
    stabEl.className = 'font-bold text-amber-400 leading-none';
    alertBox.className = 'mx-2 mb-2 p-2.5 rounded-lg border text-[11px] bg-amber-950/60 border-amber-500/40 text-amber-200 flex items-start gap-2';
    alertBox.innerHTML = `<span class="ms ms-sm text-amber-400 shrink-0">${stab < 1 ? 'warning' : 'info'}</span><span>${t(stab < 1 ? 'hud.marginal' : 'hud.overstable')}</span>`;
    alertBox.classList.remove('hidden');
  } else {
    stabBox.className = 'bg-emerald-950/70 border border-emerald-500/50 rounded-lg px-2 py-1 flex flex-col items-end min-w-[86px]';
    stabEl.className = 'font-bold text-emerald-400 leading-none';
    alertBox.classList.add('hidden');
  }

  // Barrowman analysis table
  const tbody = document.getElementById('analysis-table-body');
  if (tbody) {
    tbody.innerHTML = a.parts.map(p =>
      `<tr><td class="py-1.5 text-slate-200">${escapeHtml(partName(p))}</td><td>${p.mass.toFixed(1)}</td><td>${p.cg.toFixed(1)}</td><td>${p.cn.toFixed(2)}</td><td>${p.cp ? p.cp.toFixed(1) : '-'}</td></tr>`
    ).join('');
  }
}

/** Name shown in the analysis table for a mass/CP contribution. */
function partName(p) {
  if (p.type === 'motor') return t('hud.motorCase', { name: p.name });
  const f = findComponent(state.config, p.id);
  const base = f ? componentLabel(f.comp) : p.name;
  return p.kind === 'ballast' ? `${base} · ${t('hud.ballast')}` : base;
}

export function updateFlightPreview() {
  const res = runFlightSimulation();
  const s = res.simSummary;
  document.getElementById('preview-angle').textContent = `${state.config.env.elevationAngle}°`;
  document.getElementById('preview-range').textContent = `${s.range.toFixed(1)} m`;
  document.getElementById('preview-apogee').textContent = `${s.apogeeAlt.toFixed(1)} m`;
  document.getElementById('preview-vmax').textContent = `${s.maxVel.toFixed(1)} m/s`;
  document.getElementById('preview-vrod').textContent = `${s.rodExitVel.toFixed(1)} m/s`;

  // The same figures next to the propulsion sliders.
  const near = document.getElementById('motor-flight');
  if (near) near.innerHTML = flightLineHTML(s);

  document.getElementById('sim-sum-range').textContent = `${s.range.toFixed(1)} m`;
  document.getElementById('sim-sum-apogee').textContent = `${s.apogeeAlt.toFixed(1)} m`;
  document.getElementById('sim-sum-vmax').textContent = `${s.maxVel.toFixed(1)} m/s`;
  document.getElementById('sim-sum-time').textContent = `${s.flightTime.toFixed(2)} s`;
}

/** Range, apogee and top speed in one line (propulsion panel). */
export function flightLineHTML(s) {
  const item = (key, value) => `<div><span class="text-slate-500 text-[9px] block uppercase">${t(key)}</span><span class="font-bold text-emerald-300">${value}</span></div>`;
  return item('preview.range', `${s.range.toFixed(1)} m`) + item('preview.apogee', `${s.apogeeAlt.toFixed(1)} m`) + item('preview.maxVel', `${s.maxVel.toFixed(1)} m/s`);
}
