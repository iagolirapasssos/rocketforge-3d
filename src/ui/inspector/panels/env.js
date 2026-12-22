/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { refreshAll, syncSimControls } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { bindInput, sliderHTML } from '../../form-controls.js';

/**
 * Painel do inspetor: env.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderEnvPanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-indigo-400">airwave</span>Ambiente & Base';
  box.innerHTML = `
          ${sliderHTML('in-env-elev', 'Ângulo de Elevação', state.config.env.elevationAngle, 15, 90, 1, '°')}
          ${sliderHTML('in-env-wind', 'Vento Horizontal', state.config.env.windSpeed, -15, 15, 0.5, 'm/s')}
          ${sliderHTML('in-env-rod', 'Comprimento da Haste', state.config.env.rodLength, 0.5, 3.0, 0.1, 'm')}
          <label class="flex items-center justify-between bg-space-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
            <span class="font-semibold text-slate-200">Modo Vácuo (Sem Ar)</span>
            <input id="in-env-vac" type="checkbox" ${state.config.env.vacuum ? 'checked' : ''} class="w-4 h-4 accent-indigo-500" />
          </label>
        `;
  bindInput('in-env-elev', state.config.env, 'elevationAngle', '°', true);
  bindInput('in-env-wind', state.config.env, 'windSpeed', 'm/s');
  bindInput('in-env-rod', state.config.env, 'rodLength', 'm');
  document.getElementById('in-env-vac').addEventListener('change', (e) => { state.config.env.vacuum = e.target.checked; syncSimControls(); refreshAll(false); });
}
