/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { refreshAll, syncSimControls } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { bindInput, colorHTML, sliderHTML } from '../../form-controls.js';

/**
 * Painel do inspetor: chute.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderChutePanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-pink-400">paragliding</span>Recuperação & Guia';
  box.innerHTML = `
          <label class="flex items-center justify-between bg-space-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
            <span class="font-semibold text-slate-200">Ativar Paraquedas</span>
            <input id="in-chute-en" type="checkbox" ${state.config.chute.enabled ? 'checked' : ''} class="w-4 h-4 accent-sky-500" />
          </label>
          ${state.config.chute.enabled ? `
            ${sliderHTML('in-chute-dia', 'Diâmetro do Velame', state.config.chute.diameter, 15, 120, 1, 'cm')}
            ${sliderHTML('in-chute-cd', 'Coef. Arrasto (Cd)', state.config.chute.cd, 0.75, 1.50, 0.05, '')}
            ${colorHTML('in-chute-col', 'Cor', state.config.chute.color)}
          ` : ''}
          <label class="flex items-center justify-between bg-space-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
            <span class="font-semibold text-slate-200">Guia de Lançamento (Launch Lug)</span>
            <input id="in-lug-en" type="checkbox" ${state.config.chute.launchLug ? 'checked' : ''} class="w-4 h-4 accent-sky-500" />
          </label>
        `;
  document.getElementById('in-chute-en').addEventListener('change', (e) => { state.config.chute.enabled = e.target.checked; syncSimControls(); refreshAll(); });
  document.getElementById('in-lug-en').addEventListener('change', (e) => { state.config.chute.launchLug = e.target.checked; refreshAll(false); });
  if (state.config.chute.enabled) {
    bindInput('in-chute-dia', state.config.chute, 'diameter', 'cm');
    bindInput('in-chute-cd', state.config.chute, 'cd', '');
    bindInput('in-chute-col', state.config.chute, 'color', '');
  }
}
