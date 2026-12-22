/**
 * Painel do inspetor de uma peça. Para adicionar uma peça nova, crie um arquivo aqui e registre em ../index.js.
 */
import { state } from '../../../core/state.js';
import { bindInput, sliderHTML } from '../../form-controls.js';

/**
 * Painel do inspetor: payload.
 * @param {{box: HTMLElement, title: HTMLElement, matOpts: {v: string, l: string}[]}} ctx
 */
export function renderPayloadPanel({ box, title, matOpts }) {
  title.innerHTML = '<span class="ms ms-sm text-teal-400">memory</span>Carga Útil Extra';
  box.innerHTML = `
          ${sliderHTML('in-pay-mass', 'Massa Extra', state.config.payload.mass, 0, 300, 1, 'g')}
          ${sliderHTML('in-pay-pos', 'Posição (do Nariz)', state.config.payload.posFromTip, 2, Math.max(25, Math.round(state.aeroMetrics.totalLength - 4)), 0.5, 'cm')}
        `;
  bindInput('in-pay-mass', state.config.payload, 'mass', 'g');
  bindInput('in-pay-pos', state.config.payload, 'posFromTip', 'cm');
}
