/**
 * Inspector panel: a stage (OpenRocket's stages). Upper stages separate from the stage below
 * when its motor burns out or fires its ejection charge, or when the upper motor ignites.
 */
import { refreshAll } from '../../../app/controller.js';
import { stageCount, stageSettings } from '../../../core/components.js';
import { pushHistory } from '../../../core/history.js';
import { state } from '../../../core/state.js';
import { t } from '../../../i18n/index.js';
import { bindInput, selectHTML, sliderHTML, textHTML, toggleHTML } from '../../form-controls.js';
import { bindStageCd, setTitle, stageCdHTML } from '../common.js';

export function stageLabel(cfg, i) {
  const s = cfg.stages?.[i];
  return s?.name || (i === 0 ? t('stage.sustainer') : t('stage.booster', { n: i }));
}

export function renderStagePanel({ box, title, index }) {
  const cfg = state.config;
  const st = stageSettings(cfg, index);
  setTitle(title, 'stage', stageLabel(cfg, index));
  const bottom = index === stageCount(cfg) - 1;
  box.innerHTML = `
    ${textHTML('in-stage-name', t('insp.name'), st.name || '', stageLabel(cfg, index))}
    ${index > 0 ? `
      ${selectHTML('in-stage-sep', t('insp.separationEvent'), st.separationEvent || 'ejection', [
        ['ejection', 'sep.ejection'], ['burnout', 'sep.burnout'], ['upperignition', 'sep.upperignition'], ['launch', 'sep.launch'], ['never', 'sep.never'],
      ].map(([v, l]) => ({ v, l: t(l) })))}
      ${sliderHTML('in-stage-delay', t('insp.separationDelay'), st.separationDelay || 0, 0, 10, 0.1, 's')}` : `<p class="text-[11px] text-slate-400">${t('stage.topHint')}</p>`}
    ${toggleHTML('in-stage-om', t('insp.overrideMass'), st.overrideMass != null)}
    ${st.overrideMass != null ? sliderHTML('in-stage-mass', t('insp.mass'), st.overrideMass, 0, Math.max(500, st.overrideMass * 3), 0.1, 'g') : ''}
    ${stageCdHTML(st)}
    <p class="text-[10px] text-slate-500">${t(bottom && index > 0 ? 'stage.bottomHint' : 'stage.hint')}</p>
    ${index > 0 ? `<button id="btn-stage-del" class="btn-ui w-full h-8 text-[11px]"><span class="ms ms-sm">delete</span>${t('stage.remove')}</button>` : ''}`;
  bindInput('in-stage-name', st, 'name', '');
  bindInput('in-stage-sep', st, 'separationEvent', '', { rerender: true });
  bindInput('in-stage-delay', st, 'separationDelay', 's');
  bindInput('in-stage-mass', st, 'overrideMass', 'g');
  bindStageCd(index);
  document.getElementById('in-stage-om')?.addEventListener('change', (e) => {
    pushHistory();
    if (e.target.checked) st.overrideMass = 100; else delete st.overrideMass;
    refreshAll();
  });
  document.getElementById('btn-stage-del')?.addEventListener('click', () => {
    pushHistory();
    // Remove the stage's parts and renumber the stages below it.
    cfg.components = cfg.components.filter(c => (c.stage || 0) !== index);
    cfg.components.forEach(c => { if ((c.stage || 0) > index) c.stage -= 1; });
    cfg.stages.splice(index, 1);
    state.selectedComp = 'rocket';
    refreshAll();
  });
}
