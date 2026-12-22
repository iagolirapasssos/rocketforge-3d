/**
 * Inspector panel: nose cone (profile, size, wall, ballast, look).
 */
import { t } from '../../../i18n/index.js';
import { autoStabilize } from '../../optimizer.js';
import { bindInput, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { bindLook, bindName, lookHTML, nameHTML, setTitle } from '../common.js';

export const NOSE_PROFILES = ['vonkarman', 'ogive', 'conical', 'ellipsoid', 'parabolic'];

export function renderNoseConePanel({ box, title, comp }) {
  setTitle(title, 'nosecone', t('comp.nosecone'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${selectHTML('in-nose-prof', t('insp.profile'), comp.profile, NOSE_PROFILES.map(v => ({ v, l: t(`profile.${v}`) })))}
    ${sliderHTML('in-nose-len', t('insp.length'), comp.length, 2, 60, 0.5, 'cm')}
    ${toggleHTML('in-nose-auto', t('insp.autoDiameter'), comp.autoDiameter)}
    ${comp.autoDiameter ? '' : sliderHTML('in-nose-dia', t('insp.baseDiameter'), comp.diameter, 1, 20, 0.1, 'cm')}
    ${sliderHTML('in-nose-wall', t('insp.wallThickness'), comp.wallThickness, 0.2, 5, 0.1, 'mm')}
    <div class="bg-space-950 border border-sky-500/35 rounded-xl p-2.5 space-y-1.5">
      ${sliderHTML('in-nose-ballast', t('insp.ballast'), comp.ballast || 0, 0, 500, 1, 'g')}
      <button id="btn-insp-autostab" class="btn-ui btn-primary w-full h-7 text-[11px]"><span class="ms ms-sm">auto_fix_high</span>${t('insp.autoStabilize')}</button>
    </div>
    ${lookHTML(comp)}`;
  bindName(comp);
  bindInput('in-nose-prof', comp, 'profile');
  bindInput('in-nose-len', comp, 'length', 'cm');
  bindInput('in-nose-auto', comp, 'autoDiameter', '', { rerender: true });
  bindInput('in-nose-dia', comp, 'diameter', 'cm');
  bindInput('in-nose-wall', comp, 'wallThickness', 'mm');
  bindInput('in-nose-ballast', comp, 'ballast', 'g');
  bindLook(comp);
  document.getElementById('btn-insp-autostab').addEventListener('click', autoStabilize);
}
