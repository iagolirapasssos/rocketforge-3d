/**
 * Inspector panel: transition (shoulder, boattail or bottle neck).
 */
import { t } from '../../../i18n/index.js';
import { bindInput, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { defaultShapeParameter } from '../../../core/shapes.js';
import { advancedHTML, bindAdvanced, bindLook, bindName, lookHTML, nameHTML, setTitle } from '../common.js';
import { SHAPE_PARAMS } from './nosecone.js';

export function renderTransitionPanel({ box, title, comp }) {
  setTitle(title, 'transition', t('comp.transition'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-tr-shape', t('insp.shape'), comp.shape || 'conical', ['conical', 'ogive', 'ellipsoid', 'power', 'parabolic', 'haack'].map(v => ({ v, l: t(`profile.${v}`) })))}
    ${SHAPE_PARAMS[comp.shape] ? sliderHTML('in-tr-param', t('insp.shapeParameter'), comp.shapeParameter ?? defaultShapeParameter(comp.shape), SHAPE_PARAMS[comp.shape][0], SHAPE_PARAMS[comp.shape][1], 0.01, '') : ''}
    ${sliderHTML('in-tr-len', t('insp.length'), comp.length, 0.5, 40, 0.1, 'cm')}
    ${toggleHTML('in-tr-auto', t('insp.autoForeDiameter'), comp.autoForeDiameter)}
    ${comp.autoForeDiameter ? '' : sliderHTML('in-tr-fore', t('insp.foreDiameter'), comp.foreDiameter, 0.5, 20, 0.1, 'cm')}
    ${toggleHTML('in-tr-autoaft', t('insp.autoAftDiameter'), !!comp.autoAftDiameter)}
    ${comp.autoAftDiameter ? '' : sliderHTML('in-tr-aft', t('insp.aftDiameter'), comp.aftDiameter, 0, 20, 0.1, 'cm')}
    ${toggleHTML('in-tr-filled', t('insp.filled'), !!comp.filled)}
    ${comp.filled ? '' : sliderHTML('in-tr-wall', t('insp.wallThickness'), comp.wallThickness, 0.2, 10, 0.1, 'mm')}
    ${lookHTML(comp)}
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-tr-shape', comp, 'shape', '', { rerender: true, onChange: (v) => { comp.shapeParameter = defaultShapeParameter(v); } });
  bindInput('in-tr-param', comp, 'shapeParameter');
  bindInput('in-tr-autoaft', comp, 'autoAftDiameter', '', { rerender: true });
  bindInput('in-tr-filled', comp, 'filled', '', { rerender: true });
  bindInput('in-tr-len', comp, 'length', 'cm');
  bindInput('in-tr-auto', comp, 'autoForeDiameter', '', { rerender: true });
  bindInput('in-tr-fore', comp, 'foreDiameter', 'cm');
  bindInput('in-tr-aft', comp, 'aftDiameter', 'cm');
  bindInput('in-tr-wall', comp, 'wallThickness', 'mm');
  bindLook(comp);
  bindAdvanced(comp);
}
