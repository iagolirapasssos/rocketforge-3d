/**
 * Inspector panel: mass object (payload, ballast, electronics, battery...).
 */
import { t } from '../../../i18n/index.js';
import { bindInput, colorHTML, selectHTML, sliderHTML } from '../../form-controls.js';
import { advancedHTML, bindAdvanced, bindName, bindPosition, nameHTML, positionHTML, setTitle } from '../common.js';

export const MASS_KINDS = ['payload', 'ballast', 'electronics', 'battery', 'altimeter', 'other'];

export function renderMassPanel({ box, title, comp }) {
  setTitle(title, 'mass', t('comp.mass'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-mass-kind', t('insp.kind'), comp.kind || 'payload', MASS_KINDS.map(v => ({ v, l: t(`masskind.${v}`) })))}
    ${sliderHTML('in-mass-m', t('insp.mass'), comp.mass, 0, 5000, 0.1, 'g')}
    ${sliderHTML('in-mass-len', t('insp.packedLength'), comp.length, 0, 40, 0.1, 'cm')}
    ${sliderHTML('in-mass-pd', t('insp.packedDiameter'), comp.packedDiameter || 0, 0, 20, 0.1, 'cm')}
    ${positionHTML(comp)}
    ${colorHTML('in-col', t('insp.color'), comp.color)}
    <p class="text-[10px] text-slate-500">${t('insp.xrayHint')}</p>
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-mass-kind', comp, 'kind');
  bindInput('in-mass-m', comp, 'mass', 'g');
  bindInput('in-mass-len', comp, 'length', 'cm');
  bindInput('in-mass-pd', comp, 'packedDiameter', 'cm');
  bindPosition(comp);
  bindInput('in-col', comp, 'color');
  bindAdvanced(comp);
}
