/**
 * Controls shared by several inspector panels: name, position on the parent, material block.
 */
import { refreshAll } from '../../app/controller.js';
import { findComponent, layoutRocket, stageSettings } from '../../core/components.js';
import { pushHistory } from '../../core/history.js';
import { state } from '../../core/state.js';
import { MATERIALS } from '../../data/materials.js';
import { t } from '../../i18n/index.js';
import { COMPONENT_META } from '../../core/components.js';
import { escapeHtml } from '../component-tree.js';
import { bindInput, bindTexture, colorHTML, selectHTML, sliderHTML, textHTML, textureHTML, toggleHTML } from '../form-controls.js';

export function materialOptions() {
  return Object.keys(MATERIALS).map(k => ({ v: k, l: t(`material.${k}`) }));
}

/** Sets the inspector title with the component icon and translated type. */
export function setTitle(title, type, text) {
  const fixed = { stage: { icon: 'layers', color: 'text-violet-300' }, rocket: { icon: 'rocket', color: 'text-sky-300' }, motor: { icon: 'local_fire_department', color: 'text-orange-400' }, env: { icon: 'airwave', color: 'text-indigo-400' } };
  const meta = COMPONENT_META[type] || fixed[type] || { icon: 'tune', color: 'text-sky-400' };
  title.innerHTML = `<span class="ms ms-sm ${meta.color}">${meta.icon}</span>${escapeHtml(text)}`;
}

export function nameHTML(comp) {
  return textHTML('in-name', t('insp.name'), comp.name || '', comp.nameKey ? t(comp.nameKey) : t(`comp.${comp.type}`));
}

export function bindName(comp) {
  bindInput('in-name', comp, 'name', '');
}

/** Position of a child component on its parent: reference (as in OpenRocket) + offset. */
export function positionHTML(comp) {
  const f = findComponent(state.config, comp.id);
  const parentLen = f?.parent?.length || 30;
  const ref = comp.positionRef || 'top';
  const range = ref === 'absolute' ? [0, Math.round(rocketLength())] : [-Math.round(parentLen), Math.round(parentLen)];
  return `
    <div class="space-y-1.5">
      ${selectHTML('in-pos-ref', t('insp.positionFrom'), ref, ['top', 'middle', 'bottom', 'absolute'].map(v => ({ v, l: t(`pos.${v}`) })))}
      <div class="text-[10px] text-slate-500">${t(`pos.hint.${ref}`)}</div>
    </div>
    ${sliderHTML('in-pos-off', t('insp.offset'), comp.offset || 0, range[0], range[1], 0.1, 'cm')}`;
}

export function bindPosition(comp) {
  bindInput('in-pos-ref', comp, 'positionRef', '', { rerender: true });
  bindInput('in-pos-off', comp, 'offset', 'cm');
}

/** Surfaces OpenRocket lets you set per part (roughness used by the drag model). */
const PART_FINISHES = ['rough', 'unfinished', 'normal', 'smooth', 'polished'];
const EXTERNAL = ['nosecone', 'bodytube', 'transition', 'finset', 'tubefinset', 'launchlug', 'railbutton'];

/**
 * OpenRocket options shared by every part: surface finish (outside parts) and overrides of
 * mass, center of gravity and drag coefficient.
 */
export function advancedHTML(comp) {
  const a = state.aeroMetrics;
  const part = a?.parts?.find(p => p.id === comp.id && p.kind == null);
  const massNow = part ? +part.mass.toFixed(1) : 10;
  const container = (comp.children?.length || comp.components?.length) > 0;
  const external = EXTERNAL.includes(comp.type);
  return `
    <details class="pt-2 border-t border-slate-800 group" ${comp.overrideMass != null || comp.overrideCG != null || comp.overrideCd != null || comp.finish ? 'open' : ''}>
      <summary class="cursor-pointer text-[11px] font-semibold text-slate-400 flex items-center gap-1"><span class="ms ms-sm">tune</span>${t('insp.openrocketOptions')}</summary>
      <div class="space-y-2 pt-2">
        ${external ? selectHTML('in-adv-finish', t('insp.partFinish'), comp.finish || '', [{ v: '', l: t('insp.finishDefault') }, ...PART_FINISHES.map(v => ({ v, l: t(`partfinish.${v}`) }))]) : ''}
        ${toggleHTML('in-adv-om', t('insp.overrideMass'), comp.overrideMass != null)}
        ${comp.overrideMass != null ? sliderHTML('in-adv-mass', t('insp.mass'), comp.overrideMass, 0, Math.max(100, comp.overrideMass * 3), 0.1, 'g') : ''}
        ${toggleHTML('in-adv-ocg', t('insp.overrideCG'), comp.overrideCG != null)}
        ${comp.overrideCG != null ? sliderHTML('in-adv-cg', t('insp.cgFromTop'), comp.overrideCG, 0, Math.max(10, comp.length || 10), 0.1, 'cm') : ''}
        ${external ? toggleHTML('in-adv-ocd', t('insp.overrideCd'), comp.overrideCd != null) : ''}
        ${external && comp.overrideCd != null ? sliderHTML('in-adv-cd', t('insp.dragCoefficient'), comp.overrideCd, 0, 2, 0.01, '') : ''}
        ${container && (comp.overrideMass != null || comp.overrideCG != null) ? toggleHTML('in-adv-sub', t('insp.overrideSub'), !!comp.overrideSubcomponents) : ''}
        <p class="text-[10px] text-slate-500">${t('insp.overrideHint', { g: massNow })}</p>
      </div>
    </details>`;
}

export function bindAdvanced(comp) {
  const part = () => state.aeroMetrics?.parts?.find(p => p.id === comp.id && p.kind == null);
  bindInput('in-adv-finish', comp, 'finish', '', { rerender: true });
  const flip = (id, key, initial) => document.getElementById(id)?.addEventListener('change', (e) => change(() => {
    if (e.target.checked) comp[key] = +initial().toFixed(3);
    else delete comp[key];
  }));
  flip('in-adv-om', 'overrideMass', () => part()?.mass ?? 10);
  flip('in-adv-ocg', 'overrideCG', () => (comp.length || 0) / 2);
  flip('in-adv-ocd', 'overrideCd', () => 0.5);
  bindInput('in-adv-mass', comp, 'overrideMass', 'g');
  bindInput('in-adv-cg', comp, 'overrideCG', 'cm');
  bindInput('in-adv-cd', comp, 'overrideCd');
  bindInput('in-adv-sub', comp, 'overrideSubcomponents', '', { rerender: true });
}

/** Drag coefficient of a whole stage (or of the rocket, when it has one stage), for a measured or assumed value. */
export function stageCdHTML(st) {
  return `
    ${toggleHTML('in-stage-ocd', t('insp.overrideCdAll'), st?.overrideCd != null)}
    ${st?.overrideCd != null ? sliderHTML('in-stage-cd', t('insp.dragCoefficient'), st.overrideCd, 0.02, 2, 0.01, '') : ''}`;
}

export function bindStageCd(index) {
  document.getElementById('in-stage-ocd')?.addEventListener('change', (e) => change(() => {
    const st = stageSettings(state.config, index);
    if (e.target.checked) Object.assign(st, { overrideCd: +(state.aeroMetrics?.cdBase || 0.4).toFixed(2), overrideSubcomponentsCd: true });
    else { delete st.overrideCd; delete st.overrideSubcomponentsCd; }
  }));
  if (document.getElementById('in-stage-cd')) bindInput('in-stage-cd', stageSettings(state.config, index), 'overrideCd', '', { rerender: true });
}

/** Material, color and texture block. */
export function lookHTML(comp, { texture = true } = {}) {
  return `
    ${selectHTML('in-mat', t('insp.material'), comp.material, materialOptions())}
    ${colorHTML('in-col', t('insp.color'), comp.color)}
    ${texture ? textureHTML(comp.id, comp.texture || 'none') : ''}`;
}

export function bindLook(comp, { texture = true } = {}) {
  // A part may carry the density of its real sheet or of an OpenRocket material: the new material replaces it.
  bindInput('in-mat', comp, 'material', '', { rerender: !!comp.kit, onChange: () => { for (const k of ['density', 'materialType', 'materialName', 'materialGroup', 'materialShear']) delete comp[k]; } });
  bindInput('in-col', comp, 'color', '');
  if (texture) bindTexture(comp.id, comp);
}

/** Buttons that add an attached component to this body tube. */
export function quickAddHTML(types) {
  return `
    <div class="pt-2 border-t border-slate-800 space-y-1.5">
      <span class="text-[11px] font-semibold text-slate-400 block">${t('insp.addToTube')}</span>
      <div class="grid grid-cols-2 gap-1.5">
        ${types.map(type => `<button data-quickadd="${type}" class="btn-ui h-7 text-[11px] justify-start"><span class="ms ms-sm ${COMPONENT_META[type === 'custom-import' ? 'custom' : type].color}">${COMPONENT_META[type === 'custom-import' ? 'custom' : type].icon}</span>${t(type === 'custom-import' ? 'tree.import3d' : `comp.${type}`)}</button>`).join('')}
      </div>
    </div>`;
}

export function bindQuickAdd(addFn) {
  document.querySelectorAll('[data-quickadd]').forEach(btn => btn.addEventListener('click', () => {
    if (btn.dataset.quickadd === 'custom-import') document.getElementById('input-import-3d').click();
    else addFn(btn.dataset.quickadd);
  }));
}

/** Runs a change with undo support and refreshes everything (inspector included). */
export function change(fn, rerender = true) {
  pushHistory();
  fn();
  refreshAll(rerender);
}

/** Length of the rocket in cm (for slider ranges). */
export function rocketLength() {
  return layoutRocket(state.config, state.assets).totalLength;
}
