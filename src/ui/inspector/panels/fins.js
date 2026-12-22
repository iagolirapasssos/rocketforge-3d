/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { refreshAll } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { drawModalFinEditor } from '../../fin-editor.js';
import { bindInput, bindTexture, colorHTML, selectHTML, sliderHTML, textureHTML } from '../../form-controls.js';
import { openModal } from '../../modals.js';

/**
 * Painel do inspetor: fins.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderFinsPanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-amber-400">polyline</span>Aletas Principais';
  const isFree = state.config.fins.mode === 'freeform';
  box.innerHTML = `
          <div class="grid grid-cols-2 gap-1.5">
            <button id="btn-mode-trap" class="btn-ui ${!isFree ? 'active' : ''}">Trapezoidal</button>
            <button id="btn-mode-free" class="btn-ui ${isFree ? 'active' : ''}"><span class="ms ms-sm">edit</span>Desenhar Livre</button>
          </div>
          ${isFree ? `<button id="btn-open-fin-modal" class="btn-ui btn-primary w-full"><span class="ms ms-sm">open_in_full</span>Abrir Editor Centralizado + Arredondar</button>` : ''}
          ${sliderHTML('in-fin-cnt', 'Quantidade', state.config.fins.count, 3, 6, 1, 'un')}
          ${sliderHTML('in-fin-rot', 'Rotação em Torno do Corpo', state.config.fins.rotationDeg, 0, 360, 5, '°')}
          ${!isFree ? `
            ${sliderHTML('in-fin-root', 'Corda Raiz', state.config.fins.rootChord, 2, 25, 0.5, 'cm')}
            ${sliderHTML('in-fin-tip', 'Corda Ponta', state.config.fins.tipChord, 0.5, 20, 0.5, 'cm')}
            ${sliderHTML('in-fin-span', 'Envergadura (Span)', state.config.fins.span, 2, 18, 0.5, 'cm')}
            ${sliderHTML('in-fin-sweep', 'Enflechamento', state.config.fins.sweep, 0, 15, 0.5, 'cm')}
          ` : ''}
          ${sliderHTML('in-fin-thick', 'Espessura', state.config.fins.thickness, 1.0, 6.0, 0.2, 'mm')}
          ${sliderHTML('in-fin-pos', 'Distância da Base', state.config.fins.posFromBase, 0, 10, 0.2, 'cm')}
          ${selectHTML('in-fin-mat', 'Material PBR', state.config.fins.material, matOpts)}
          ${colorHTML('in-fin-col', 'Cor', state.config.fins.color)}
          ${textureHTML('fins', state.config.fins.texture || 'none')}
        `;
  document.getElementById('btn-mode-trap').addEventListener('click', () => { state.config.fins.mode = 'trapezoidal'; refreshAll(); });
  document.getElementById('btn-mode-free').addEventListener('click', () => { state.config.fins.mode = 'freeform'; refreshAll(); openModal('modal-fin-editor'); drawModalFinEditor(); });
  document.getElementById('btn-open-fin-modal')?.addEventListener('click', () => { openModal('modal-fin-editor'); drawModalFinEditor(); });
  bindInput('in-fin-cnt', state.config.fins, 'count', 'un', true);
  bindInput('in-fin-rot', state.config.fins, 'rotationDeg', '°', true);
  if (!isFree) {
    bindInput('in-fin-root', state.config.fins, 'rootChord', 'cm');
    bindInput('in-fin-tip', state.config.fins, 'tipChord', 'cm');
    bindInput('in-fin-span', state.config.fins, 'span', 'cm');
    bindInput('in-fin-sweep', state.config.fins, 'sweep', 'cm');
  }
  bindInput('in-fin-thick', state.config.fins, 'thickness', 'mm');
  bindInput('in-fin-pos', state.config.fins, 'posFromBase', 'cm');
  bindInput('in-fin-mat', state.config.fins, 'material', '');
  bindInput('in-fin-col', state.config.fins, 'color', '');
  bindTexture('fins', state.config.fins);
}
