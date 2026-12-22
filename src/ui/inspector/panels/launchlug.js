/**
 * Inspector panel: launch lug.
 */
import { t } from '../../../i18n/index.js';
import { bindInput, colorHTML, sliderHTML } from '../../form-controls.js';
import { bindName, bindPosition, nameHTML, positionHTML, setTitle } from '../common.js';

export function renderLaunchLugPanel({ box, title, comp }) {
  setTitle(title, 'launchlug', t('comp.launchlug'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${sliderHTML('in-lug-len', t('insp.length'), comp.length, 1, 30, 0.1, 'cm')}
    ${sliderHTML('in-lug-dia', t('insp.outerDiameter'), comp.diameter, 0.2, 3, 0.05, 'cm')}
    ${sliderHTML('in-lug-ang', t('insp.angle'), comp.angleDeg || 0, 0, 360, 5, '°')}
    ${positionHTML(comp)}
    ${colorHTML('in-col', t('insp.color'), comp.color)}`;
  bindName(comp);
  bindInput('in-lug-len', comp, 'length', 'cm');
  bindInput('in-lug-dia', comp, 'diameter', 'cm');
  bindInput('in-lug-ang', comp, 'angleDeg', '°');
  bindPosition(comp);
  bindInput('in-col', comp, 'color');
}
