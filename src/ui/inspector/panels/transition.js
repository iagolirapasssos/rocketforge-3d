/**
 * Inspector panel: transition (shoulder, boattail or bottle neck).
 */
import { t } from '../../../i18n/index.js';
import { bindInput, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { bindLook, bindName, lookHTML, nameHTML, setTitle } from '../common.js';

export function renderTransitionPanel({ box, title, comp }) {
  setTitle(title, 'transition', t('comp.transition'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-tr-shape', t('insp.shape'), comp.shape || 'conical', ['conical', 'ogive', 'parabolic'].map(v => ({ v, l: t(`profile.${v}`) })))}
    ${sliderHTML('in-tr-len', t('insp.length'), comp.length, 0.5, 40, 0.1, 'cm')}
    ${toggleHTML('in-tr-auto', t('insp.autoForeDiameter'), comp.autoForeDiameter)}
    ${comp.autoForeDiameter ? '' : sliderHTML('in-tr-fore', t('insp.foreDiameter'), comp.foreDiameter, 0.5, 20, 0.1, 'cm')}
    ${sliderHTML('in-tr-aft', t('insp.aftDiameter'), comp.aftDiameter, 0.3, 20, 0.1, 'cm')}
    ${sliderHTML('in-tr-wall', t('insp.wallThickness'), comp.wallThickness, 0.2, 5, 0.1, 'mm')}
    ${lookHTML(comp)}`;
  bindName(comp);
  bindInput('in-tr-shape', comp, 'shape');
  bindInput('in-tr-len', comp, 'length', 'cm');
  bindInput('in-tr-auto', comp, 'autoForeDiameter', '', { rerender: true });
  bindInput('in-tr-fore', comp, 'foreDiameter', 'cm');
  bindInput('in-tr-aft', comp, 'aftDiameter', 'cm');
  bindInput('in-tr-wall', comp, 'wallThickness', 'mm');
  bindLook(comp);
}
