/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { refreshAll } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { MOTORS } from '../../../data/motors.js';
import { calculateIdealVinegarFor200PSI } from '../../../physics/propellant-chemistry.js';
import { bindInput, selectHTML, sliderHTML } from '../../form-controls.js';

/**
 * Painel do inspetor: motor.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderMotorPanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-orange-400">local_fire_department</span>Propulsão / Motor';
  const mode = state.config.propulsionMode;
  const highPsiWarn = state.config.pet.pressurePSI > 120 ? `<div class="p-2 rounded-lg bg-amber-950/70 border border-amber-500/40 text-amber-200 text-[11px] flex items-start gap-1.5"><span class="ms ms-sm text-amber-400 shrink-0">warning</span><span>Acima de 120 PSI use garrafa RefPET sem riscos, teste hidrostático prévio e gatilho à distância.</span></div>` : '';
  box.innerHTML = `
          ${selectHTML('in-prop-mode', 'Tipo de Propulsão', mode, [
            { v: 'vinegar', l: 'Químico: Vinagre + Bicarbonato (CO₂)' },
            { v: 'pet',     l: 'Garrafa PET: Água + Ar Comprimido' },
            { v: 'solid',   l: 'Motor Sólido (Estes / Aerotech)' }
          ])}
          ${mode === 'solid' ? `
            ${selectHTML('in-motor-id', 'Modelo do Motor', state.config.motor.id, Object.entries(MOTORS).map(([k, v]) => ({ v: k, l: v.name })))}
          ` : mode === 'pet' ? `
            ${sliderHTML('in-pet-vol', 'Volume do Tanque', state.config.pet.volumeL, 0.6, 10.0, 0.06, 'L')}
            ${sliderHTML('in-pet-water', 'Fração de Água', state.config.pet.waterPct, 10, 70, 1, '%')}
            ${sliderHTML('in-pet-psi', 'Pressão Interna (até 200 PSI)', state.config.pet.pressurePSI, 20, 200, 5, 'PSI')}
            ${sliderHTML('in-pet-noz', 'Diâmetro do Bocal', state.config.pet.nozzleMm, 9, 28, 0.5, 'mm')}
            ${highPsiWarn}
          ` : `
            <div class="bg-space-950 border border-amber-500/35 rounded-xl p-3 space-y-2.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-amber-300">Pressão Gerada (CO₂)</span>
                <span id="chem-psi-out" class="font-mono font-bold text-white">${state.config.pet.pressurePSI} PSI (${(state.config.pet.pressurePSI/14.504).toFixed(1)} bar)</span>
              </div>
              ${selectHTML('in-vin-acid', 'Acidez do Vinagre', String(state.config.pet.vinegarAcidity), [
                { v: '4', l: '4% (Vinagre Comum)' },
                { v: '6', l: '6% (Vinagre Forte / Limpeza)' },
                { v: '8', l: '8% (Vinagre Concentrado)' }
              ])}
              ${sliderHTML('in-vin-ml', 'Volume de Vinagre', state.config.pet.vinegarML, 200, 1600, 10, 'mL')}
              ${sliderHTML('in-vin-bic', 'Bicarbonato de Sódio', state.config.pet.bakingSodaG, 10, 200, 1, 'g')}
              <button id="btn-calc-200psi" class="btn-ui btn-primary w-full"><span class="ms ms-sm">calculate</span>Calcular Proporção Ideal p/ 200 PSI</button>
            </div>
            ${sliderHTML('in-pet-vol', 'Volume da Garrafa', state.config.pet.volumeL, 1.0, 10.0, 0.06, 'L')}
            ${sliderHTML('in-pet-noz', 'Diâmetro do Bocal', state.config.pet.nozzleMm, 9, 28, 0.5, 'mm')}
            ${highPsiWarn}
          `}
        `;
  document.getElementById('in-prop-mode').addEventListener('change', (e) => {
    state.config.propulsionMode = e.target.value;
    if (state.config.propulsionMode === 'solid') state.config.body.isRefPET = false;
    refreshAll();
  });
  if (mode === 'solid') {
    document.getElementById('in-motor-id').addEventListener('change', (e) => { state.config.motor.id = e.target.value; refreshAll(); });
  } else if (mode === 'pet') {
    bindInput('in-pet-vol', state.config.pet, 'volumeL', 'L');
    bindInput('in-pet-water', state.config.pet, 'waterPct', '%', true);
    bindInput('in-pet-psi', state.config.pet, 'pressurePSI', 'PSI', true);
    bindInput('in-pet-noz', state.config.pet, 'nozzleMm', 'mm');
  } else {
    document.getElementById('in-vin-acid').addEventListener('change', (e) => { state.config.pet.vinegarAcidity = parseFloat(e.target.value); refreshAll(); });
    bindInput('in-vin-ml', state.config.pet, 'vinegarML', 'mL', true);
    bindInput('in-vin-bic', state.config.pet, 'bakingSodaG', 'g', true);
    bindInput('in-pet-vol', state.config.pet, 'volumeL', 'L');
    bindInput('in-pet-noz', state.config.pet, 'nozzleMm', 'mm');
    document.getElementById('btn-calc-200psi').addEventListener('click', calculateIdealVinegarFor200PSI);
  }
}
