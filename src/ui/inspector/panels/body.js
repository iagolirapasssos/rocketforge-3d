/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { refreshAll } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { SURFACE_FINISH } from '../../../data/materials.js';
import { bindInput, bindTexture, colorHTML, selectHTML, sliderHTML, textureHTML } from '../../form-controls.js';

/**
 * Painel do inspetor: body.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderBodyPanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-emerald-400">view_column</span>Fuselagem / Garrafa';
  box.innerHTML = `
          <label class="flex items-center justify-between bg-space-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
            <span class="font-semibold text-slate-200">Perfil Coca-Cola 2L Retornável</span>
            <input id="in-body-refpet" type="checkbox" ${state.config.body.isRefPET ? 'checked' : ''} class="w-4 h-4 accent-sky-500" />
          </label>
          ${sliderHTML('in-body-len', 'Comprimento', state.config.body.length, 15, 140, 1, 'cm')}
          ${sliderHTML('in-body-dia', 'Diâmetro Externo', state.config.body.diameter, 2.0, 12.0, 0.1, 'cm')}
          ${selectHTML('in-finish', 'Acabamento Superficial (Arrasto)', state.config.finish, Object.entries(SURFACE_FINISH).map(([k, v]) => ({ v: k, l: v.name })))}
          ${selectHTML('in-body-mat', 'Material PBR', state.config.body.material, matOpts)}
          ${colorHTML('in-body-col', 'Cor', state.config.body.color)}
          ${textureHTML('body', state.config.body.texture || 'none')}
        `;
  document.getElementById('in-body-refpet').addEventListener('change', (e) => { state.config.body.isRefPET = e.target.checked; refreshAll(); });
  bindInput('in-body-len', state.config.body, 'length', 'cm');
  bindInput('in-body-dia', state.config.body, 'diameter', 'cm', false, true);
  document.getElementById('in-finish').addEventListener('change', (e) => { state.config.finish = e.target.value; refreshAll(false); });
  bindInput('in-body-mat', state.config.body, 'material', '');
  bindInput('in-body-col', state.config.body, 'color', '');
  bindTexture('body', state.config.body);
}
