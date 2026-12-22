/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { refreshAll } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { bindInput, colorHTML, sliderHTML } from '../../form-controls.js';

/**
 * Painel do inspetor: upperfins.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderUpperfinsPanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-violet-400">air</span>Aletas Superiores (Canards)';
  box.innerHTML = `
          <label class="flex items-center justify-between bg-space-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
            <span class="font-semibold text-slate-200">Ativar Aletas Superiores</span>
            <input id="in-uf-en" type="checkbox" ${state.config.upperfins.enabled ? 'checked' : ''} class="w-4 h-4 accent-violet-500" />
          </label>
          ${sliderHTML('in-uf-cnt', 'Quantidade', state.config.upperfins.count, 2, 6, 1, 'un')}
          ${sliderHTML('in-uf-pos', 'Posição (do Nariz)', state.config.upperfins.posFromTip, 10, Math.max(25, Math.round(state.aeroMetrics.totalLength - 12)), 0.5, 'cm')}
          ${sliderHTML('in-uf-rot', 'Rotação em Torno do Corpo', state.config.upperfins.rotationDeg, 0, 360, 5, '°')}
          ${sliderHTML('in-uf-root', 'Corda Raiz', state.config.upperfins.rootChord, 2, 15, 0.5, 'cm')}
          ${sliderHTML('in-uf-span', 'Envergadura', state.config.upperfins.span, 1.5, 10, 0.5, 'cm')}
          ${sliderHTML('in-uf-sweep', 'Enflechamento', state.config.upperfins.sweep, 0, 10, 0.5, 'cm')}
          ${colorHTML('in-uf-col', 'Cor', state.config.upperfins.color)}
        `;
  document.getElementById('in-uf-en').addEventListener('change', (e) => { state.config.upperfins.enabled = e.target.checked; refreshAll(); });
  bindInput('in-uf-cnt', state.config.upperfins, 'count', 'un', true);
  bindInput('in-uf-pos', state.config.upperfins, 'posFromTip', 'cm');
  bindInput('in-uf-rot', state.config.upperfins, 'rotationDeg', '°', true);
  bindInput('in-uf-root', state.config.upperfins, 'rootChord', 'cm');
  bindInput('in-uf-span', state.config.upperfins, 'span', 'cm');
  bindInput('in-uf-sweep', state.config.upperfins, 'sweep', 'cm');
  bindInput('in-uf-col', state.config.upperfins, 'color', '');
}
