/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { state } from '../../../core/state.js';
import { bindInput, bindTexture, colorHTML, selectHTML, sliderHTML, textureHTML } from '../../form-controls.js';
import { autoStabilize } from '../../optimizer.js';

/**
 * Painel do inspetor: nose.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderNosePanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-sky-400">change_history</span>Nariz & Lastro';
  box.innerHTML = `
          ${selectHTML('in-nose-prof', 'Perfil Aerodinâmico', state.config.nose.profile, [
            { v: 'vonkarman', l: 'Von Kármán (Série Haack)' },
            { v: 'ogive', l: 'Ogiva Tangente' },
            { v: 'conical', l: 'Cônico' },
            { v: 'ellipsoid', l: 'Elipsoidal' },
            { v: 'parabolic', l: 'Parabólico' }
          ])}
          ${sliderHTML('in-nose-len', 'Comprimento', state.config.nose.length, 6, 40, 0.5, 'cm')}
          ${sliderHTML('in-nose-dia', 'Diâmetro da Base', state.config.body.diameter, 2.0, 12.0, 0.1, 'cm')}
          <div class="bg-space-950 border border-sky-500/35 rounded-xl p-2.5 space-y-1.5">
            ${sliderHTML('in-nose-ballast', 'Lastro no Nariz (Ajuste CG)', state.config.nose.ballast, 0, 500, 5, 'g')}
            <button id="btn-insp-autostab" class="btn-ui btn-primary w-full h-7 text-[11px]"><span class="ms ms-sm">auto_fix_high</span>Auto-Estabilizar (1.5 cal)</button>
          </div>
          ${selectHTML('in-nose-mat', 'Material PBR', state.config.nose.material, matOpts)}
          ${colorHTML('in-nose-col', 'Cor', state.config.nose.color)}
          ${textureHTML('nose', state.config.nose.texture || 'none')}
        `;
  bindInput('in-nose-prof', state.config.nose, 'profile', '');
  bindInput('in-nose-len', state.config.nose, 'length', 'cm');
  bindInput('in-nose-dia', state.config.nose, 'diameter', 'cm', false, true);
  bindInput('in-nose-ballast', state.config.nose, 'ballast', 'g');
  bindInput('in-nose-mat', state.config.nose, 'material', '');
  bindInput('in-nose-col', state.config.nose, 'color', '');
  bindTexture('nose', state.config.nose);
  document.getElementById('btn-insp-autostab').addEventListener('click', autoStabilize);
}
