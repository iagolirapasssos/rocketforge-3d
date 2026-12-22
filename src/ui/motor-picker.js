/**
 * Motor picker: search and filter the motor catalogue (ThrustCurve.org + imported .eng files),
 * preview the thrust curve and the predicted flight, and pick the motor.
 */
import { refreshAll } from '../app/controller.js';
import { findMotorMount } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { state } from '../core/state.js';
import { IMPULSE_CLASSES, addCustomMotors, allMotors, getMotor, motorDelays, parseEngFile } from '../data/motors.js';
import { t } from '../i18n/index.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';
import { escapeHtml } from './component-tree.js';
import { closeModal, openModal, showToast } from './modals.js';

const MAX_ROWS = 400;
let selectedId = null;
let initialized = false;
/** The mount being edited: null = the main motor (config.motor), or another motor mount component. */
let target = null;

/** Draws a thrust curve (N vs s) on a canvas. */
export function drawThrustCurve(canvas, motor) {
  if (!canvas || !motor) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(10, rect.width || 280), h = Math.max(10, rect.height || 80);
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  const pad = { l: 34, r: 8, t: 8, b: 16 };
  const maxT = Math.max(0.1, motor.burnTime);
  const maxF = Math.max(1, ...motor.curve.map(c => c[1])) * 1.1;
  const X = (s) => pad.l + (s / maxT) * (w - pad.l - pad.r);
  const Y = (f) => h - pad.b - (f / maxF) * (h - pad.t - pad.b);
  ctx.strokeStyle = 'rgba(148,163,184,0.15)'; ctx.fillStyle = '#64748b'; ctx.font = '9px JetBrains Mono'; ctx.lineWidth = 1;
  for (let i = 0; i <= 2; i++) {
    const f = (maxF / 1.1) * (i / 2);
    ctx.beginPath(); ctx.moveTo(pad.l, Y(f)); ctx.lineTo(w - pad.r, Y(f)); ctx.stroke();
    ctx.fillText(`${f.toFixed(0)}N`, 2, Y(f) + 3);
  }
  ctx.fillText(`${maxT.toFixed(2)}s`, w - pad.r - 30, h - 3);
  ctx.beginPath();
  motor.curve.forEach(([s, f], i) => (i === 0 ? ctx.moveTo(X(s), Y(f)) : ctx.lineTo(X(s), Y(f))));
  ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.lineTo(X(motor.curve[motor.curve.length - 1][0]), Y(0)); ctx.lineTo(X(0), Y(0)); ctx.closePath();
  ctx.fillStyle = 'rgba(251,146,60,0.15)'; ctx.fill();
}

function mountDiameter() {
  if (target) return target.type === 'innertube' ? target.diameter : null;
  const layout = state.aeroMetrics.layout;
  return layout ? findMotorMount(layout).diameter : null;
}

function filtered() {
  const q = document.getElementById('mp-search').value.trim().toLowerCase();
  const cls = document.getElementById('mp-class').value;
  const mfr = document.getElementById('mp-mfr').value;
  const dia = document.getElementById('mp-dia').value;
  const fits = document.getElementById('mp-fit').checked;
  const mount = mountDiameter();
  return allMotors().filter(m =>
    (!q || `${m.mfr} ${m.name} ${m.designation} ${m.manufacturer} ${m.propellant}`.toLowerCase().includes(q)) &&
    (!cls || m.impulseClass === cls) &&
    (!mfr || m.mfr === mfr) &&
    (!dia || Math.round(m.diameter * 10) === +dia) &&
    (!fits || !mount || m.diameter <= mount + 0.05));
}

function renderList() {
  const list = filtered();
  const tbody = document.getElementById('mp-rows');
  document.getElementById('mp-count').textContent = t('motor.found', { n: list.length });
  tbody.innerHTML = list.slice(0, MAX_ROWS).map(m => `
    <tr data-motor="${escapeHtml(m.id)}" class="cursor-pointer hover:bg-space-800 ${m.id === selectedId ? 'bg-sky-900/40' : ''}">
      <td class="py-1 px-2 font-semibold text-slate-100">${escapeHtml(m.name)}</td>
      <td class="px-2 text-slate-400">${escapeHtml(m.mfr)}</td>
      <td class="px-2 text-orange-300 font-bold">${m.impulseClass}</td>
      <td class="px-2">${Math.round(m.diameter * 10)}</td>
      <td class="px-2">${m.totalImpulse.toFixed(1)}</td>
      <td class="px-2">${m.avgThrust.toFixed(1)}</td>
      <td class="px-2">${m.burnTime.toFixed(2)}</td>
    </tr>`).join('') + (list.length > MAX_ROWS ? `<tr><td colspan="7" class="py-2 px-2 text-slate-500">${t('motor.refine', { n: MAX_ROWS })}</td></tr>` : '');
  tbody.querySelectorAll('tr[data-motor]').forEach(tr => tr.addEventListener('click', () => { selectedId = tr.dataset.motor; renderList(); renderPreview(); }));
}

/** Predicted flight with a motor, without changing the current design. */
function predict(motorId) {
  const cfg = state.config;
  const ds = motorDelays(getMotor(motorId)).filter(d => d !== 'P');
  const delay = ds[Math.floor(ds.length / 2)] ?? 'P';
  if (target) {
    const saved = target.motor;
    try {
      target.motor = { ...(saved || {}), id: motorId, delay };
      return runFlightSimulation(cfg.env).simSummary;
    } finally {
      target.motor = saved;
      if (saved === undefined) delete target.motor;
      computeRocketPhysics();
    }
  }
  const saved = { id: cfg.motor.id, delay: cfg.motor.delay, mode: cfg.propulsionMode };
  try {
    cfg.motor.id = motorId;
    cfg.propulsionMode = 'solid';
    cfg.motor.delay = delay;
    return runFlightSimulation(cfg.env).simSummary;
  } finally {
    cfg.motor.id = saved.id; cfg.motor.delay = saved.delay; cfg.propulsionMode = saved.mode;
    computeRocketPhysics();
  }
}

function renderPreview() {
  const box = document.getElementById('mp-preview');
  const m = selectedId ? getMotor(selectedId) : null;
  if (!m || m.id !== selectedId) { box.innerHTML = `<p class="text-slate-500 text-xs">${t('motor.selectHint')}</p>`; return; }
  const s = predict(m.id);
  const thrustToWeight = m.avgThrust / (((state.aeroMetrics.totalMassDry || 0) + m.totalMass) / 1000 * 9.81);
  box.innerHTML = `
    <div class="flex items-center justify-between">
      <div><div class="text-sm font-bold text-white">${escapeHtml(m.mfr)} ${escapeHtml(m.name)}</div>
      <div class="text-[10px] text-slate-400">${escapeHtml(m.manufacturer)} · ${escapeHtml(m.propellant || m.type)}</div></div>
      <span class="text-2xl font-black text-orange-400 font-mono">${m.impulseClass}</span>
    </div>
    <canvas id="mp-curve" class="w-full h-28 rounded-lg bg-space-950"></canvas>
    <div class="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
      <div><span class="text-slate-500 block">${t('motor.impulse')}</span>${m.totalImpulse.toFixed(1)} N·s</div>
      <div><span class="text-slate-500 block">${t('motor.maxThrust')}</span>${m.maxThrust.toFixed(1)} N</div>
      <div><span class="text-slate-500 block">${t('motor.burnTime')}</span>${m.burnTime.toFixed(2)} s</div>
      <div><span class="text-slate-500 block">${t('motor.mass')}</span>${m.totalMass.toFixed(0)} g</div>
      <div><span class="text-slate-500 block">${t('motor.delays')}</span>${escapeHtml(m.delays || '-')}</div>
      <div><span class="text-slate-500 block">${t('motor.thrustWeight')}</span>${thrustToWeight.toFixed(1)}:1</div>
    </div>
    <div class="bg-space-950 border border-slate-800 rounded-lg p-2 grid grid-cols-3 gap-1.5 font-mono text-[10px]">
      <div><span class="text-slate-500 block">${t('preview.apogee')}</span><b class="text-white">${s.apogeeAlt.toFixed(0)} m</b></div>
      <div><span class="text-slate-500 block">${t('preview.maxVel')}</span>${s.maxVel.toFixed(0)} m/s</div>
      <div><span class="text-slate-500 block">${t('preview.rodExit')}</span><span class="${s.rodExitVel < 12 ? 'text-rose-400' : ''}">${s.rodExitVel.toFixed(1)} m/s</span></div>
    </div>
    ${s.rodExitVel < 12 ? `<p class="text-[10px] text-rose-300">${t('motor.slowRod')}</p>` : ''}
    <button id="mp-use" class="btn-ui btn-primary w-full"><span class="ms ms-sm">check</span>${t('motor.use')}</button>`;
  drawThrustCurve(document.getElementById('mp-curve'), m);
  document.getElementById('mp-use').addEventListener('click', () => useMotor(m.id));
}

function useMotor(id) {
  const m = getMotor(id);
  pushHistory();
  const ds = motorDelays(m).filter(d => d !== 'P');
  const delay = ds[Math.floor(ds.length / 2)] ?? 'P';
  if (target) {
    target.motorMount = true;
    const prev = { ...(target.motor || {}) };
    delete prev.designation; delete prev.manufacturer; delete prev.digest;
    target.motor = { ignitionEvent: 'automatic', ignitionDelay: 0, overhang: 0, ...prev, id: m.id, delay };
  } else {
    state.config.propulsionMode = 'solid';
    state.config.motor.id = m.id;
    state.config.motor.delay = delay;
    // Names read from an OpenRocket file belonged to the previous motor.
    delete state.config.motor.designation; delete state.config.motor.manufacturer; delete state.config.motor.digest;
  }
  closeModal('modal-motor-picker');
  refreshAll();
  showToast(t('toast.motorSelected', { name: `${m.mfr} ${m.name}` }));
}

function initFilters() {
  const motors = allMotors();
  const mfrs = [...new Set(motors.map(m => m.mfr))].sort();
  const dias = [...new Set(motors.map(m => Math.round(m.diameter * 10)))].sort((a, b) => a - b);
  document.getElementById('mp-class').innerHTML = `<option value="">${t('motor.allClasses')}</option>` + IMPULSE_CLASSES.map(c => `<option value="${c}">${c}</option>`).join('');
  document.getElementById('mp-mfr').innerHTML = `<option value="">${t('motor.allMakers')}</option>` + mfrs.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
  document.getElementById('mp-dia').innerHTML = `<option value="">${t('motor.allDiameters')}</option>` + dias.map(d => `<option value="${d}">${d} mm</option>`).join('');
  if (!initialized) {
    ['mp-search', 'mp-class', 'mp-mfr', 'mp-dia', 'mp-fit'].forEach(id => {
      document.getElementById(id).addEventListener(id === 'mp-search' ? 'input' : 'change', renderList);
    });
    document.getElementById('mp-import-eng').addEventListener('change', importEngFile);
    initialized = true;
  }
}

/** Opens the picker for the main motor, or for another motor mount (`mountComp`). */
export function openMotorPicker(mountComp = null) {
  target = mountComp && mountComp.id ? mountComp : null;
  initFilters();
  selectedId = target ? (target.motor?.id || state.config.motor.id) : state.config.motor.id;
  const current = getMotor(selectedId);
  selectedId = current.id;
  document.getElementById('mp-class').value = current.impulseClass;
  openModal('modal-motor-picker');
  renderList();
  renderPreview();
}

/** Imports a RASP .eng file from a file input change event. */
export async function importEngFile(ev) {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  const motors = parseEngFile(await f.text(), f.name);
  if (!motors.length) { showToast(t('toast.engInvalid')); return; }
  addCustomMotors(motors);
  showToast(t('toast.engImported', { n: motors.length }));
  const modalOpen = !document.getElementById('modal-motor-picker').classList.contains('hidden');
  if (modalOpen) {
    initFilters();
    selectedId = motors[0].id;
    document.getElementById('mp-class').value = '';
    renderList(); renderPreview();
  } else {
    useMotor(motors[0].id);
  }
}
