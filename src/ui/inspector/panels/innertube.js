/**
 * Inspector panel: inner tube / motor mount.
 */
import { t } from '../../../i18n/index.js';
import { bindInput, sliderHTML, toggleHTML } from '../../form-controls.js';
import { bindLook, bindName, bindPosition, lookHTML, nameHTML, positionHTML, setTitle } from '../common.js';

export function renderInnerTubePanel({ box, title, comp }) {
  setTitle(title, 'innertube', t('comp.innertube'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${toggleHTML('in-it-mount', t('insp.motorMount'), comp.motorMount)}
    ${sliderHTML('in-it-len', t('insp.length'), comp.length, 1, 100, 0.1, 'cm')}
    ${sliderHTML('in-it-dia', t('insp.outerDiameter'), comp.diameter, 0.5, 15, 0.1, 'cm')}
    ${sliderHTML('in-it-wall', t('insp.wallThickness'), comp.wallThickness, 0.2, 5, 0.1, 'mm')}
    ${positionHTML(comp)}
    ${lookHTML(comp, { texture: false })}
    <p class="text-[10px] text-slate-500">${t('insp.xrayHint')}</p>`;
  bindName(comp);
  bindInput('in-it-mount', comp, 'motorMount', '', { rerender: true });
  bindInput('in-it-len', comp, 'length', 'cm');
  bindInput('in-it-dia', comp, 'diameter', 'cm');
  bindInput('in-it-wall', comp, 'wallThickness', 'mm');
  bindPosition(comp);
  bindLook(comp, { texture: false });
}
