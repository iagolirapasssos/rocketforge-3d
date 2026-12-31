/**
 * Inspector panel: propulsion. Solid motors come from the catalogue (motor picker);
 * water and vinegar + baking soda rockets use the PET bottle settings.
 */
import { findMotorMount, walkComponents } from '../../../core/components.js';
import { state } from '../../../core/state.js';
import { getMotor, motorDelays } from '../../../data/motors.js';
import { t } from '../../../i18n/index.js';
import { DEFAULT_LIQUID_C } from '../../../physics/bottle-gas.js';
import { MAX_LIQUID_C, bottleLimitPSI, keepWithinLimit, overLimit } from '../../../physics/bottle-limits.js';
import { bakingSodaForVinegar, calculateMixture } from '../../../physics/propellant-chemistry.js';
import { bindInput, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { openMotorPicker, drawThrustCurve } from '../../motor-picker.js';
import { flightLineHTML } from '../../hud.js';
import { showToast } from '../../modals.js';
import { runOptimizer } from '../../optimizer.js';
import { change, setTitle } from '../common.js';

/** What the sliders do to the flight, and the button that looks for the longest one. */
function flightHTML() {
  return `
    <div class="bg-space-950 border border-emerald-500/35 rounded-xl p-2.5 space-y-2">
      <div id="motor-flight" class="grid grid-cols-3 gap-1 font-mono text-[11px]">${state.simSummary.range != null ? flightLineHTML(state.simSummary) : ''}</div>
      <button id="btn-best-flight" class="btn-ui btn-emerald w-full"><span class="ms ms-sm">auto_awesome</span>${t('pet.bestFlight')}</button>
      <p class="text-[10px] text-slate-400">${t('pet.bestFlightHint')}</p>
    </div>`;
}

export function renderMotorPanel({ box, title }) {
  const cfg = state.config;
  setTitle(title, 'motor', t('comp.motor'));
  const mode = cfg.propulsionMode;
  const pet = cfg.pet;
  const limit = bottleLimitPSI(pet);
  // The bottle decides how much pressure there may be; the liquid can be warmed up, as the contest rules allow.
  const bottleHTML = `
      ${toggleHTML('in-pet-returnable', t('pet.returnable'), !!pet.returnable)}
      <p class="text-[10px] text-slate-400">${t('pet.returnableHint')}</p>`;
  const tempHTML = sliderHTML('in-pet-temp', t(mode === 'vinegar' ? 'pet.vinegarTemp' : 'pet.waterTemp'), pet.liquidTempC ?? DEFAULT_LIQUID_C, 5, MAX_LIQUID_C, 1, '°C');
  const highPsiWarn = overLimit(pet) ? `<div class="p-2 rounded-lg bg-amber-950/70 border border-amber-500/40 text-amber-200 text-[11px] flex items-start gap-1.5"><span class="ms ms-sm text-amber-400 shrink-0">warning</span><span>${t('insp.overLimit', { psi: limit })}</span></div>` : '';
  let body = '';
  if (mode === 'solid') {
    const m = getMotor(cfg.motor.id);
    const delays = motorDelays(m);
    const mount = state.aeroMetrics.layout ? findMotorMount(state.aeroMetrics.layout) : null;
    const tooBig = mount && m.diameter > mount.diameter + 0.05;
    body = `
      <div class="bg-space-950 border border-orange-500/35 rounded-xl p-2.5 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-sm font-bold text-white truncate">${m.mfr} ${m.name}</div>
            <div class="text-[10px] text-slate-400 truncate">${m.manufacturer} · ${t('motor.class')} ${m.impulseClass} · ${m.propellant || m.type}</div>
          </div>
          <span class="text-lg font-black text-orange-400 font-mono">${m.impulseClass}</span>
        </div>
        <canvas id="motor-curve-mini" class="w-full h-20 rounded-lg bg-space-900"></canvas>
        <div class="grid grid-cols-3 gap-1 font-mono text-[10px]">
          <div><span class="text-slate-500 block">${t('motor.impulse')}</span>${m.totalImpulse.toFixed(1)} N·s</div>
          <div><span class="text-slate-500 block">${t('motor.avgThrust')}</span>${m.avgThrust.toFixed(1)} N</div>
          <div><span class="text-slate-500 block">${t('motor.burnTime')}</span>${m.burnTime.toFixed(2)} s</div>
          <div><span class="text-slate-500 block">${t('motor.diameter')}</span>${(m.diameter * 10).toFixed(0)} mm</div>
          <div><span class="text-slate-500 block">${t('motor.length')}</span>${(m.length * 10).toFixed(0)} mm</div>
          <div><span class="text-slate-500 block">${t('motor.mass')}</span>${m.totalMass.toFixed(0)} g</div>
        </div>
        ${tooBig ? `<div class="text-[11px] text-rose-300 flex items-center gap-1"><span class="ms ms-sm">error</span>${t('motor.tooBig', { d: (mount.diameter * 10).toFixed(0) })}</div>` : ''}
        <button id="btn-pick-motor" class="btn-ui btn-primary w-full"><span class="ms ms-sm">manage_search</span>${t('motor.choose')}</button>
      </div>
      ${selectHTML('in-motor-delay', t('motor.delay'), String(cfg.motor.delay ?? delays[0] ?? 'P'), [...delays.filter(d => d !== 'P'), 'P'].map(d => ({ v: String(d), l: d === 'P' ? t('motor.plugged') : `${d} s` })))}
      ${sliderHTML('in-motor-overhang', t('motor.overhang'), cfg.motor.overhang || 0, -5, 10, 0.1, 'cm')}
      <label class="btn-ui w-full h-8 cursor-pointer"><span class="ms ms-sm">upload_file</span>${t('motor.importEng')}<input id="in-motor-eng" type="file" accept=".eng,.txt" class="hidden" /></label>
      ${otherMountsHTML(cfg, mount)}`;
  } else if (mode === 'pet') {
    body = `
      ${bottleHTML}
      ${sliderHTML('in-pet-vol', t('pet.volume'), pet.volumeL, 0.3, 20.0, 0.01, 'L')}
      ${sliderHTML('in-pet-water', t('pet.water'), pet.waterPct, 5, 80, 1, '%')}
      ${sliderHTML('in-pet-psi', t('pet.pressure'), pet.pressurePSI, 10, limit, 1, 'PSI')}
      ${tempHTML}
      ${sliderHTML('in-pet-noz', t('pet.nozzle'), pet.nozzleMm, 4, 40, 0.5, 'mm')}
      ${sliderHTML('in-pet-tube', t('pet.launchTube'), pet.launchTubeCm || 0, 0, 60, 1, 'cm')}
      ${sliderHTML('in-pet-dry', t('pet.dryMass'), pet.dryMassG, 5, 1000, 1, 'g')}
      ${highPsiWarn}`;
  } else {
    body = `
      <div class="bg-space-950 border border-amber-500/35 rounded-xl p-3 space-y-2.5">
        <div class="flex items-center justify-between text-xs">
          <span class="font-bold text-amber-300">${t('pet.co2Pressure')}</span>
          <span class="font-mono font-bold text-white">${pet.pressurePSI} PSI (${(pet.pressurePSI / 14.504).toFixed(1)} bar)</span>
        </div>
        ${selectHTML('in-vin-acid', t('pet.acidity'), String(pet.vinegarAcidity), [
          { v: '4', l: t('pet.acid4') },
          { v: '6', l: t('pet.acid6') },
          { v: '8', l: t('pet.acid8') },
        ])}
        ${sliderHTML('in-vin-ml', t('pet.vinegar'), pet.vinegarML, 100, 12000, 10, 'mL')}
        ${sliderHTML('in-vin-bic', t('pet.bakingSoda'), pet.bakingSodaG, 5, 1500, 0.5, 'g')}
        ${tempHTML}
        ${pet.bakingSodaG > bakingSodaForVinegar(pet) + 1 ? `<p class="text-[11px] text-amber-200">${t('pet.sodaLeftOver', { g: bakingSodaForVinegar(pet).toFixed(0) })}</p>` : ''}
        <button id="btn-calc-mix" class="btn-ui btn-primary w-full"><span class="ms ms-sm">calculate</span>${t('pet.calcMix', { psi: limit })}</button>
      </div>
      ${bottleHTML}
      ${sliderHTML('in-pet-vol', t('pet.bottleVolume'), pet.volumeL, 0.5, 20.0, 0.01, 'L')}
      ${sliderHTML('in-pet-noz', t('pet.nozzle'), pet.nozzleMm, 4, 40, 0.5, 'mm')}
      ${sliderHTML('in-pet-tube', t('pet.launchTube'), pet.launchTubeCm || 0, 0, 60, 1, 'cm')}
      ${sliderHTML('in-pet-dry', t('pet.dryMass'), pet.dryMassG, 5, 1000, 1, 'g')}
      ${highPsiWarn}`;
  }
  box.innerHTML = `
    ${selectHTML('in-prop-mode', t('insp.propulsion'), mode, [
      { v: 'solid', l: t('propulsion.solid') },
      { v: 'pet', l: t('propulsion.pet') },
      { v: 'vinegar', l: t('propulsion.vinegar') },
    ])}
    ${body}
    ${mode === 'solid' ? '' : flightHTML()}`;

  bindInput('in-prop-mode', cfg, 'propulsionMode', '', { rerender: true });
  if (mode === 'solid') {
    drawThrustCurve(document.getElementById('motor-curve-mini'), getMotor(cfg.motor.id));
    document.getElementById('btn-pick-motor').addEventListener('click', () => openMotorPicker());
    document.getElementById('in-motor-delay').addEventListener('change', (e) => {
      change(() => { cfg.motor.delay = e.target.value === 'P' ? 'P' : parseFloat(e.target.value); }, false);
    });
    bindInput('in-motor-overhang', cfg.motor, 'overhang', 'cm');
    bindOtherMounts(cfg);
    document.getElementById('in-motor-eng').addEventListener('change', async (e) => {
      const { importEngFile } = await import('../../motor-picker.js');
      importEngFile(e);
    });
  } else {
    document.getElementById('btn-best-flight').addEventListener('click', runOptimizer);
    // No control can take the bottle past its pressure.
    const guard = () => { if (keepWithinLimit(pet, mode)) showToast(t('toast.bottleLimit', { psi: bottleLimitPSI(pet) })); };
    bindInput('in-pet-returnable', pet, 'returnable', '', { rerender: true, guard });
    bindInput('in-pet-temp', pet, 'liquidTempC', '°C', { int: true, guard, rerender: mode === 'vinegar' });
    bindInput('in-pet-vol', pet, 'volumeL', 'L', { guard });
    bindInput('in-pet-noz', pet, 'nozzleMm', 'mm');
    bindInput('in-pet-tube', pet, 'launchTubeCm', 'cm', { int: true });
    bindInput('in-pet-dry', pet, 'dryMassG', 'g');
    if (mode === 'pet') {
      bindInput('in-pet-water', pet, 'waterPct', '%', { int: true });
      bindInput('in-pet-psi', pet, 'pressurePSI', 'PSI', { int: true, guard });
    } else {
      bindInput('in-vin-acid', pet, 'vinegarAcidity', '', { numeric: true, rerender: true, guard });
      bindInput('in-vin-ml', pet, 'vinegarML', 'mL', { int: true, rerender: true, guard });
      bindInput('in-vin-bic', pet, 'bakingSodaG', 'g', { rerender: true, guard });
      document.getElementById('btn-calc-mix').addEventListener('click', () => {
        let r;
        change(() => { r = calculateMixture(limit); });
        showToast(t('toast.idealMix', { psi: r.psi, ml: r.vinegarML, acid: r.acidity, g: r.bakingSodaG }));
      });
    }
  }
}

const IGNITION = ['automatic', 'launch', 'ejection', 'burnout', 'never'];

/** Every other motor mount (inner tubes, clusters, upper stages, boosters and pods). */
function otherMounts(cfg, primary) {
  const out = [];
  walkComponents(cfg, (c) => {
    if ((c.type === 'innertube' || c.type === 'bodytube') && (c.motorMount || c.motor) && c !== primary?.comp) out.push(c);
  });
  return out;
}

function otherMountsHTML(cfg, primary) {
  const list = otherMounts(cfg, primary);
  if (!list.length) return '';
  const label = (c) => c.name || (c.nameKey ? t(c.nameKey) : t(`comp.${c.type}`));
  return `
    <div class="pt-2 border-t border-slate-800 space-y-2">
      <span class="text-[11px] font-semibold text-slate-400 block">${t('motor.otherMounts')}</span>
      ${list.map((c, i) => {
        const m = c.motor?.id ? getMotor(c.motor.id) : null;
        const delays = m ? motorDelays(m) : [];
        return `
        <div class="bg-space-950 border border-slate-800 rounded-lg p-2 space-y-1.5">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="truncate text-slate-200">${label(c)}</span>
            <span class="font-mono text-orange-300">${m ? `${m.mfr} ${m.name}` : t('motor.none')}</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button data-om-pick="${i}" class="btn-ui h-7 text-[11px]"><span class="ms ms-sm">manage_search</span>${t('motor.choose')}</button>
            <button data-om-clear="${i}" class="btn-ui h-7 text-[11px]" ${m ? '' : 'disabled'}><span class="ms ms-sm">close</span>${t('motor.removeMotor')}</button>
          </div>
          ${m ? `
          <div class="grid grid-cols-2 gap-1.5">
            ${selectHTML(`om-ign-${i}`, t('motor.ignition'), c.motor.ignitionEvent || 'automatic', IGNITION.map(v => ({ v, l: t(`ignition.${v}`) })))}
            ${selectHTML(`om-delay-${i}`, t('motor.delay'), String(c.motor.delay ?? 'P'), [...delays.filter(d => d !== 'P'), 'P'].map(d => ({ v: String(d), l: d === 'P' ? t('motor.plugged') : `${d} s` })))}
          </div>
          ${sliderHTML(`om-igd-${i}`, t('motor.ignitionDelay'), c.motor.ignitionDelay || 0, 0, 20, 0.1, 's')}` : ''}
        </div>`;
      }).join('')}
    </div>`;
}

function bindOtherMounts(cfg) {
  const primary = state.aeroMetrics.layout ? findMotorMount(state.aeroMetrics.layout) : null;
  const list = otherMounts(cfg, primary);
  list.forEach((c, i) => {
    document.querySelector(`[data-om-pick="${i}"]`)?.addEventListener('click', () => openMotorPicker(c));
    document.querySelector(`[data-om-clear="${i}"]`)?.addEventListener('click', () => change(() => { delete c.motor; }));
    if (!c.motor) return;
    bindInput(`om-ign-${i}`, c.motor, 'ignitionEvent', '', { rerender: true });
    document.getElementById(`om-delay-${i}`)?.addEventListener('change', (e) => change(() => { c.motor.delay = e.target.value === 'P' ? 'P' : parseFloat(e.target.value); }, false));
    bindInput(`om-igd-${i}`, c.motor, 'ignitionDelay', 's');
  });
}
