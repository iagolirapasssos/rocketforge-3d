/**
 * Inspector panel: launch lug.
 */
import { t } from '../../../i18n/index.js';
import { bindInput, colorHTML, sliderHTML } from '../../form-controls.js';
import { advancedHTML, bindAdvanced, bindName, bindPosition, nameHTML, positionHTML, setTitle } from '../common.js';

export function renderLaunchLugPanel({ box, title, comp }) {
  setTitle(title, 'launchlug', t('comp.launchlug'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${sliderHTML('in-lug-len', t('insp.length'), comp.length, 1, 30, 0.1, 'cm')}
    ${sliderHTML('in-lug-dia', t('insp.outerDiameter'), comp.diameter, 0.2, 3, 0.05, 'cm')}
    ${sliderHTML('in-lug-wall', t('insp.wallThickness'), comp.wallThickness ?? 0.5, 0.1, 5, 0.05, 'mm')}
    ${sliderHTML('in-lug-ang', t('insp.angle'), comp.angleDeg || 0, 0, 360, 5, '°')}
    ${sliderHTML('in-lug-cnt', t('insp.instances'), comp.count || 1, 1, 6, 1, '')}
    ${(comp.count || 1) > 1 ? sliderHTML('in-lug-sep', t('insp.separation'), comp.separation || 0, 0, 150, 0.5, 'cm') : ''}
    ${positionHTML(comp)}
    ${colorHTML('in-col', t('insp.color'), comp.color)}
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-lug-len', comp, 'length', 'cm');
  bindInput('in-lug-dia', comp, 'diameter', 'cm');
  bindInput('in-lug-ang', comp, 'angleDeg', '°');
  bindInput('in-lug-wall', comp, 'wallThickness', 'mm');
  bindInput('in-lug-cnt', comp, 'count', '', { int: true, rerender: true });
  bindInput('in-lug-sep', comp, 'separation', 'cm');
  bindPosition(comp);
  bindInput('in-col', comp, 'color');
  bindAdvanced(comp);
}
