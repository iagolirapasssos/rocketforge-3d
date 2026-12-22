/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { refreshAll } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { bindInput, colorHTML, sliderHTML } from '../../form-controls.js';

/**
 * Painel do inspetor: boattail.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderBoattailPanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-cyan-400">filter_alt</span>Boat-Tail / Gargalo';
  box.innerHTML = `
          <label class="flex items-center justify-between bg-space-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
            <span class="font-semibold text-slate-200">Ativar Boat-Tail</span>
            <input id="in-bt-en" type="checkbox" ${state.config.boattail.enabled ? 'checked' : ''} class="w-4 h-4 accent-sky-500" />
          </label>
          ${sliderHTML('in-bt-len', 'Comprimento', state.config.boattail.length, 2.0, 15.0, 0.5, 'cm')}
          ${sliderHTML('in-bt-dia', 'Diâmetro Traseiro', state.config.boattail.rearDia, 2.0, 9.0, 0.1, 'cm')}
          ${colorHTML('in-bt-col', 'Cor', state.config.boattail.color)}
        `;
  document.getElementById('in-bt-en').addEventListener('change', (e) => { state.config.boattail.enabled = e.target.checked; refreshAll(); });
  bindInput('in-bt-len', state.config.boattail, 'length', 'cm');
  bindInput('in-bt-dia', state.config.boattail, 'rearDia', 'cm');
  bindInput('in-bt-col', state.config.boattail, 'color', '');
}
