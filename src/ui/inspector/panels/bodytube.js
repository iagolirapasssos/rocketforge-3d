/**
 * Inspector panel: body tube (or PET bottle) and quick buttons to attach parts to it.
 */
import { t } from '../../../i18n/index.js';
import { addNewComponent } from '../../component-tree.js';
import { bindInput, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { advancedHTML, bindAdvanced, bindLook, bindName, bindQuickAdd, lookHTML, nameHTML, quickAddHTML, setTitle } from '../common.js';

export function renderBodyTubePanel({ box, title, comp }) {
  setTitle(title, 'bodytube', t('comp.bodytube'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-tube-style', t('insp.tubeStyle'), comp.style || 'tube', [
      { v: 'tube', l: t('insp.styleTube') },
      { v: 'refpet', l: t('insp.styleRefpet') },
    ])}
    ${sliderHTML('in-tube-len', t('insp.length'), comp.length, 2, 200, 0.5, 'cm')}
    ${toggleHTML('in-tube-auto', t('insp.autoDiameterTube'), !!comp.autoDiameter)}
    ${comp.autoDiameter ? '' : sliderHTML('in-tube-dia', t('insp.outerDiameter'), comp.diameter, 0.3, 30, 0.1, 'cm')}
    ${sliderHTML('in-tube-wall', t('insp.wallThickness'), comp.wallThickness, 0.1, 10, 0.1, 'mm')}
    ${toggleHTML('in-tube-mount', t('insp.motorMount'), !!comp.motorMount)}
    ${lookHTML(comp)}
    ${quickAddHTML(['finset', 'tubefinset', 'launchlug', 'railbutton', 'innertube', 'centeringring', 'tubecoupler', 'bulkhead', 'parachute', 'streamer', 'shockcord', 'mass', 'podset', 'custom-import'])}
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-tube-style', comp, 'style', '', { rerender: true });
  bindInput('in-tube-len', comp, 'length', 'cm');
  bindInput('in-tube-dia', comp, 'diameter', 'cm');
  bindInput('in-tube-wall', comp, 'wallThickness', 'mm');
  bindInput('in-tube-auto', comp, 'autoDiameter', '', { rerender: true });
  bindInput('in-tube-mount', comp, 'motorMount', '', { rerender: true });
  bindLook(comp);
  bindQuickAdd(type => { addNewComponent(type); });
  bindAdvanced(comp);
}
