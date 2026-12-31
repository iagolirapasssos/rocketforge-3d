/**
 * Inspector panel: the rocket as a whole (name, surface finish, project files).
 */
import { stageCount } from '../../../core/components.js';
import { rocketName, state } from '../../../core/state.js';
import { SURFACE_FINISH } from '../../../data/materials.js';
import { t } from '../../../i18n/index.js';
import { bindInput, selectHTML, textHTML } from '../../form-controls.js';
import { bindStageCd, setTitle, stageCdHTML } from '../common.js';

export function renderRocketPanel({ box, title }) {
  const cfg = state.config;
  setTitle(title, 'rocket', t('comp.rocket'));
  const a = state.aeroMetrics;
  const single = stageCount(cfg) === 1;
  box.innerHTML = `
    ${textHTML('in-rocket-name', t('insp.rocketName'), cfg.name || '', rocketName(cfg, t))}
    ${selectHTML('in-finish', t('insp.finish'), cfg.finish, Object.keys(SURFACE_FINISH).map(v => ({ v, l: t(`finish.${v}`) })))}
    ${single ? stageCdHTML(cfg.stages?.[0]) : ''}
    <div class="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
      <div class="bg-space-950 border border-slate-800 rounded-lg px-2 py-1.5"><div class="text-[9px] text-slate-500 uppercase">${t('hud.length')}</div>${a.totalLength?.toFixed(1)} cm</div>
      <div class="bg-space-950 border border-slate-800 rounded-lg px-2 py-1.5"><div class="text-[9px] text-slate-500 uppercase">${t('hud.diameter')}</div>${a.D?.toFixed(1)} cm</div>
      <div class="bg-space-950 border border-slate-800 rounded-lg px-2 py-1.5"><div class="text-[9px] text-slate-500 uppercase">${t('hud.massDry')}</div>${a.totalMassDry?.toFixed(0)} g</div>
      <div class="bg-space-950 border border-slate-800 rounded-lg px-2 py-1.5"><div class="text-[9px] text-slate-500 uppercase">${t('hud.cd')}</div>${a.cdBase?.toFixed(3)}</div>
    </div>
    <div class="pt-2 border-t border-slate-800 space-y-1.5">
      <span class="text-[11px] font-semibold text-slate-400 block">${t('insp.projectFile')}</span>
      <div class="grid grid-cols-2 gap-1.5">
        <button id="btn-insp-save" class="btn-ui h-8"><span class="ms ms-sm">save</span>${t('menu.save')}</button>
        <button id="btn-insp-open" class="btn-ui h-8"><span class="ms ms-sm">folder_open</span>${t('menu.open')}</button>
      </div>
    </div>`;
  bindInput('in-rocket-name', cfg, 'name');
  bindInput('in-finish', cfg, 'finish');
  if (single) bindStageCd(0);
  document.getElementById('btn-insp-save').addEventListener('click', () => document.getElementById('btn-save-project').click());
  document.getElementById('btn-insp-open').addEventListener('click', () => document.getElementById('input-open-project').click());
}
