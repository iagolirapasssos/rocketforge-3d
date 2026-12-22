/**
 * Inspector panel: inner tube / motor mount.
 */
import { t } from '../../../i18n/index.js';
import { CLUSTER_POINTS } from '../../../core/components.js';
import { addNewComponent } from '../../component-tree.js';
import { bindInput, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { advancedHTML, bindAdvanced, bindLook, bindName, bindPosition, bindQuickAdd, lookHTML, nameHTML, positionHTML, quickAddHTML, setTitle } from '../common.js';

export function renderInnerTubePanel({ box, title, comp }) {
  setTitle(title, 'innertube', t('comp.innertube'));
  box.innerHTML = `
    ${nameHTML(comp)}
    ${toggleHTML('in-it-mount', t('insp.motorMount'), comp.motorMount)}
    ${sliderHTML('in-it-len', t('insp.length'), comp.length, 1, 100, 0.1, 'cm')}
    ${sliderHTML('in-it-dia', t('insp.outerDiameter'), comp.diameter, 0.5, 15, 0.1, 'cm')}
    ${sliderHTML('in-it-wall', t('insp.wallThickness'), comp.wallThickness, 0.1, 5, 0.05, 'mm')}
    ${selectHTML('in-it-cluster', t('insp.cluster'), comp.cluster || 'single', Object.keys(CLUSTER_POINTS).map(v => ({ v, l: t('insp.clusterOption', { name: v, n: CLUSTER_POINTS[v].length }) })))}
    ${(comp.cluster || 'single') !== 'single' ? sliderHTML('in-it-cscale', t('insp.clusterScale'), comp.clusterScale ?? 1, 1, 3, 0.01, '') + sliderHTML('in-it-crot', t('insp.clusterRotation'), comp.clusterRotation || 0, 0, 360, 5, '°') : ''}
    ${positionHTML(comp)}
    ${lookHTML(comp, { texture: false })}
    ${quickAddHTML(['engineblock', 'centeringring', 'innertube'])}
    <p class="text-[10px] text-slate-500">${t('insp.xrayHint')}</p>
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-it-mount', comp, 'motorMount', '', { rerender: true });
  bindInput('in-it-len', comp, 'length', 'cm');
  bindInput('in-it-dia', comp, 'diameter', 'cm');
  bindInput('in-it-wall', comp, 'wallThickness', 'mm');
  bindInput('in-it-cluster', comp, 'cluster', '', { rerender: true });
  bindInput('in-it-cscale', comp, 'clusterScale');
  bindInput('in-it-crot', comp, 'clusterRotation', '°');
  bindPosition(comp);
  bindLook(comp, { texture: false });
  bindQuickAdd(type => { addNewComponent(type); });
  bindAdvanced(comp);
}
