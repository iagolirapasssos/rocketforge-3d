/**
 * Controls shared by several inspector panels: name, position on the parent, material block.
 */
import { refreshAll } from '../../app/controller.js';
import { findComponent, layoutRocket } from '../../core/components.js';
import { pushHistory } from '../../core/history.js';
import { state } from '../../core/state.js';
import { MATERIALS } from '../../data/materials.js';
import { t } from '../../i18n/index.js';
import { COMPONENT_META } from '../../core/components.js';
import { escapeHtml } from '../component-tree.js';
import { bindInput, bindTexture, colorHTML, selectHTML, sliderHTML, textHTML, textureHTML } from '../form-controls.js';

export function materialOptions() {
  return Object.keys(MATERIALS).map(k => ({ v: k, l: t(`material.${k}`) }));
}

/** Sets the inspector title with the component icon and translated type. */
export function setTitle(title, type, text) {
  const fixed = { rocket: { icon: 'rocket', color: 'text-sky-300' }, motor: { icon: 'local_fire_department', color: 'text-orange-400' }, env: { icon: 'airwave', color: 'text-indigo-400' } };
  const meta = COMPONENT_META[type] || fixed[type] || { icon: 'tune', color: 'text-sky-400' };
  title.innerHTML = `<span class="ms ms-sm ${meta.color}">${meta.icon}</span>${escapeHtml(text)}`;
}

export function nameHTML(comp) {
  return textHTML('in-name', t('insp.name'), comp.name || '', comp.nameKey ? t(comp.nameKey) : t(`comp.${comp.type}`));
}

export function bindName(comp) {
  bindInput('in-name', comp, 'name', '');
}

/** Position of a child component on its parent body tube: reference end + offset. */
export function positionHTML(comp) {
  const f = findComponent(state.config, comp.id);
  const parentLen = f?.parent?.length || 30;
  return `
    <div class="grid grid-cols-2 gap-2">
      ${selectHTML('in-pos-ref', t('insp.positionFrom'), comp.positionRef || 'top', [
        { v: 'top', l: t('insp.posTop') },
        { v: 'bottom', l: t('insp.posBottom') },
      ])}
      <div class="flex items-end text-[10px] text-slate-500 pb-1">${t('insp.positionHint')}</div>
    </div>
    ${sliderHTML('in-pos-off', t('insp.offset'), comp.offset || 0, -Math.round(parentLen * 0.5), Math.round(parentLen), 0.1, 'cm')}`;
}

export function bindPosition(comp) {
  bindInput('in-pos-ref', comp, 'positionRef', '', { rerender: true });
  bindInput('in-pos-off', comp, 'offset', 'cm');
}

/** Material, color and texture block. */
export function lookHTML(comp, { texture = true } = {}) {
  return `
    ${selectHTML('in-mat', t('insp.material'), comp.material, materialOptions())}
    ${colorHTML('in-col', t('insp.color'), comp.color)}
    ${texture ? textureHTML(comp.id, comp.texture || 'none') : ''}`;
}

export function bindLook(comp, { texture = true } = {}) {
  bindInput('in-mat', comp, 'material', '');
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
