/**
 * Inspector panel: body tube (or PET bottle) and quick buttons to attach parts to it.
 */
import { t } from '../../../i18n/index.js';
import { addNewComponent } from '../../component-tree.js';
import { bindInput, selectHTML, sliderHTML } from '../../form-controls.js';
import { bindLook, bindName, bindQuickAdd, lookHTML, nameHTML, quickAddHTML, setTitle } from '../common.js';

export function renderBodyTubePanel({ box, title, comp }) {
  setTitle(title, 'bodytube', t('comp.bodytube'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-tube-style', t('insp.tubeStyle'), comp.style || 'tube', [
      { v: 'tube', l: t('insp.styleTube') },
      { v: 'refpet', l: t('insp.styleRefpet') },
    ])}
    ${sliderHTML('in-tube-len', t('insp.length'), comp.length, 2, 200, 0.5, 'cm')}
    ${sliderHTML('in-tube-dia', t('insp.outerDiameter'), comp.diameter, 1, 20, 0.1, 'cm')}
    ${sliderHTML('in-tube-wall', t('insp.wallThickness'), comp.wallThickness, 0.2, 5, 0.1, 'mm')}
    ${lookHTML(comp)}
    ${quickAddHTML(['finset', 'launchlug', 'parachute', 'mass', 'innertube', 'custom-import'])}`;
  bindName(comp);
  bindInput('in-tube-style', comp, 'style', '', { rerender: true });
  bindInput('in-tube-len', comp, 'length', 'cm');
  bindInput('in-tube-dia', comp, 'diameter', 'cm');
  bindInput('in-tube-wall', comp, 'wallThickness', 'mm');
  bindLook(comp);
  bindQuickAdd(type => { addNewComponent(type); });
}
