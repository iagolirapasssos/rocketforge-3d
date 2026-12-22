/**
 * Inspector panel: nose cone (profile, size, wall, ballast, look).
 */
import { t } from '../../../i18n/index.js';
import { autoStabilize } from '../../optimizer.js';
import { defaultShapeParameter } from '../../../core/shapes.js';
import { addNewComponent } from '../../component-tree.js';
import { bindInput, sectionHTML, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { advancedHTML, bindAdvanced, bindLook, bindName, bindQuickAdd, lookHTML, nameHTML, quickAddHTML, setTitle } from '../common.js';

export const NOSE_PROFILES = ['vonkarman', 'ogive', 'conical', 'ellipsoid', 'parabolic', 'power', 'haack'];

/** Shapes that take a shape parameter (OpenRocket), with its range. */
export const SHAPE_PARAMS = { ogive: [0, 1], power: [0, 1], parabolic: [0, 1], haack: [0, 0.333] };

export function renderNoseConePanel({ box, title, comp }) {
  setTitle(title, 'nosecone', t('comp.nosecone'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-nose-prof', t('insp.profile'), comp.profile, NOSE_PROFILES.map(v => ({ v, l: t(`profile.${v}`) })))}
    ${SHAPE_PARAMS[comp.profile] ? sliderHTML('in-nose-param', t('insp.shapeParameter'), comp.shapeParameter ?? defaultShapeParameter(comp.profile), SHAPE_PARAMS[comp.profile][0], SHAPE_PARAMS[comp.profile][1], 0.01, '') : ''}
    ${sliderHTML('in-nose-len', t('insp.length'), comp.length, 0.5, 150, 0.5, 'cm')}
    ${toggleHTML('in-nose-flip', t('insp.flipped'), !!comp.flipped)}
    ${toggleHTML('in-nose-auto', t('insp.autoDiameter'), comp.autoDiameter)}
    ${comp.autoDiameter ? '' : sliderHTML('in-nose-dia', t('insp.baseDiameter'), comp.diameter, 1, 20, 0.1, 'cm')}
    ${toggleHTML('in-nose-filled', t('insp.filled'), !!comp.filled)}
    ${comp.filled ? '' : sliderHTML('in-nose-wall', t('insp.wallThickness'), comp.wallThickness, 0.2, 10, 0.1, 'mm')}
    ${sectionHTML(t('insp.shoulder'))}
    ${sliderHTML('in-nose-shl', t('insp.length'), comp.shoulderLength || 0, 0, 30, 0.1, 'cm')}
    ${comp.shoulderLength > 0 ? sliderHTML('in-nose-shd', t('insp.outerDiameter'), comp.shoulderDiameter || 0, 0, 20, 0.05, 'cm') + sliderHTML('in-nose-sht', t('insp.wallThickness'), comp.shoulderThickness || 0, 0, 10, 0.1, 'mm') + toggleHTML('in-nose-shc', t('insp.capped'), !!comp.shoulderCapped) : ''}
    <div class="bg-space-950 border border-sky-500/35 rounded-xl p-2.5 space-y-1.5">
      ${sliderHTML('in-nose-ballast', t('insp.ballast'), comp.ballast || 0, 0, 500, 1, 'g')}
      <button id="btn-insp-autostab" class="btn-ui btn-primary w-full h-7 text-[11px]"><span class="ms ms-sm">auto_fix_high</span>${t('insp.autoStabilize')}</button>
    </div>
    ${lookHTML(comp)}
    ${quickAddHTML(['tubecoupler', 'bulkhead', 'mass', 'parachute'])}
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-nose-prof', comp, 'profile', '', { rerender: true, onChange: (v) => { comp.shapeParameter = defaultShapeParameter(v); } });
  bindInput('in-nose-param', comp, 'shapeParameter');
  bindInput('in-nose-flip', comp, 'flipped', '', { rerender: true });
  bindInput('in-nose-filled', comp, 'filled', '', { rerender: true });
  bindInput('in-nose-shl', comp, 'shoulderLength', 'cm', { rerender: true });
  bindInput('in-nose-shd', comp, 'shoulderDiameter', 'cm');
  bindInput('in-nose-sht', comp, 'shoulderThickness', 'mm');
  bindInput('in-nose-shc', comp, 'shoulderCapped');
  bindInput('in-nose-len', comp, 'length', 'cm');
  bindInput('in-nose-auto', comp, 'autoDiameter', '', { rerender: true });
  bindInput('in-nose-dia', comp, 'diameter', 'cm');
  bindInput('in-nose-wall', comp, 'wallThickness', 'mm');
  bindInput('in-nose-ballast', comp, 'ballast', 'g');
  bindLook(comp);
  bindQuickAdd(type => { addNewComponent(type); });
  bindAdvanced(comp);
  document.getElementById('btn-insp-autostab').addEventListener('click', autoStabilize);
}
