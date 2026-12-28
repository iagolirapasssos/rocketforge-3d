/**
 * Inspector panel: body tube (or PET bottle) and quick buttons to attach parts to it.
 */
import { isPetBottle } from '../../../core/components.js';
import { state } from '../../../core/state.js';
import { t } from '../../../i18n/index.js';
import { addNewComponent } from '../../component-tree.js';
import { bindInput, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { advancedHTML, bindAdvanced, bindLook, bindName, bindQuickAdd, lookHTML, nameHTML, quickAddHTML, setTitle } from '../common.js';

export function renderBodyTubePanel({ box, title, comp }) {
  setTitle(title, 'bodytube', t('comp.bodytube'));
  // A PET bottle used as the pressure vessel weighs what the user set, not what its wall gives
  const bottleMass = (isPetBottle(comp) || comp.kit?.vessel) && state.config.propulsionMode !== 'solid' && state.config.pet;
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-tube-style', t('insp.tubeStyle'), comp.style || 'tube', [
      { v: 'tube', l: t('insp.styleTube') },
      { v: 'petbottle', l: t('insp.stylePetBottle') },
      { v: 'refpet', l: t('insp.styleRefpet') },
    ])}
    ${sliderHTML('in-tube-len', t('insp.length'), comp.length, 2, 200, 0.1, 'cm')}
    ${toggleHTML('in-tube-auto', t('insp.autoDiameterTube'), !!comp.autoDiameter)}
    ${comp.autoDiameter ? '' : sliderHTML('in-tube-dia', t('insp.outerDiameter'), comp.diameter, 0.3, 30, 0.1, 'cm')}
    ${sliderHTML('in-tube-wall', t('insp.wallThickness'), comp.wallThickness, 0.05, 10, 0.05, 'mm')}
    ${bottleMass ? sliderHTML('in-tube-bottle-mass', t('pet.dryMass'), state.config.pet.dryMassG, 5, 1000, 1, 'g') : ''}
    ${bottleMass ? `<p class="text-[10px] text-slate-400 -mt-1">${t('insp.bottleMassHint')}</p>` : ''}
    ${toggleHTML('in-tube-mount', t('insp.motorMount'), !!comp.motorMount)}
    ${lookHTML(comp)}
    ${quickAddHTML(['finset', 'tubefinset', 'launchlug', 'railbutton', 'innertube', 'centeringring', 'tubecoupler', 'bulkhead', 'parachute', 'streamer', 'shockcord', 'mass', 'podset', 'custom-import'])}
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-tube-style', comp, 'style', '', { rerender: true });
  bindInput('in-tube-len', comp, 'length', 'cm', { rerender: !!bottleMass });
  bindInput('in-tube-dia', comp, 'diameter', 'cm', { rerender: !!bottleMass });
  bindInput('in-tube-wall', comp, 'wallThickness', 'mm', { rerender: !!bottleMass });
  if (bottleMass) bindInput('in-tube-bottle-mass', state.config.pet, 'dryMassG', 'g');
  bindInput('in-tube-auto', comp, 'autoDiameter', '', { rerender: true });
  bindInput('in-tube-mount', comp, 'motorMount', '', { rerender: true });
  bindLook(comp);
  bindQuickAdd(type => { addNewComponent(type); });
  bindAdvanced(comp);
}
