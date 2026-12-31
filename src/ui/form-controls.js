/**
 * Builders for the inspector controls (slider + number, select, color, toggle, text, texture)
 * and helpers that bind them to a property of a component object.
 */
import { refreshAll } from '../app/controller.js';
import { layoutRocket } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { state } from '../core/state.js';
import { TEXTURE_PRESETS } from '../data/materials.js';
import { t } from '../i18n/index.js';
import { benchBottle } from '../physics/rocket-physics.js';
import { escapeHtml } from './component-tree.js';
import { showToast } from './modals.js';

/** Slider with a number box for exact values. The slider range does not limit the number box. */
export function sliderHTML(id, label, val, min, max, step, unit) {
  if (typeof val === 'number') val = +val.toFixed(3);
  return `
        <div class="space-y-1">
          <div class="flex justify-between items-center gap-2">
            <label for="${id}" class="text-slate-300 font-medium">${label}</label>
            <span class="flex items-center gap-1">
              <input id="${id}-num" type="number" step="${step}" value="${val}" class="num-input w-16 h-6 bg-space-800 border border-slate-700 rounded px-1.5 text-right font-mono text-sky-300" />
              <span class="font-mono text-slate-500 text-[10px] w-6">${unit}</span>
            </span>
          </div>
          <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}" />
        </div>`;
}

export function selectHTML(id, label, val, options) {
  return `
        <div class="space-y-1">
          <label for="${id}" class="text-slate-300 font-medium block">${label}</label>
          <select id="${id}" class="w-full h-8 bg-space-800 border border-slate-700 rounded-lg px-2 text-xs text-slate-100 focus:outline-none focus:border-sky-500">
            ${options.map(o => `<option value="${escapeHtml(o.v)}" ${String(o.v) === String(val) ? 'selected' : ''}>${escapeHtml(o.l)}</option>`).join('')}
          </select>
        </div>`;
}

export function colorHTML(id, label, val) {
  return `
        <div class="flex items-center justify-between bg-space-800/60 border border-slate-700/70 rounded-lg px-2.5 py-1.5">
          <label for="${id}" class="text-slate-300 font-medium">${label}</label>
          <div class="flex items-center gap-2">
            <span class="font-mono text-[11px] text-slate-400">${val}</span>
            <input id="${id}" type="color" value="${val}" class="w-7 h-6 rounded cursor-pointer bg-transparent border-0" />
          </div>
        </div>`;
}

export function toggleHTML(id, label, checked) {
  return `
        <label class="flex items-center justify-between bg-space-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
          <span class="font-semibold text-slate-200">${label}</span>
          <input id="${id}" type="checkbox" ${checked ? 'checked' : ''} class="w-4 h-4 accent-sky-500" />
        </label>`;
}

export function textHTML(id, label, val, placeholder = '') {
  return `
        <div class="space-y-1">
          <label for="${id}" class="text-slate-300 font-medium block">${label}</label>
          <input id="${id}" type="text" value="${escapeHtml(val)}" placeholder="${escapeHtml(placeholder)}" class="w-full h-8 bg-space-800 border border-slate-700 rounded-lg px-2 text-xs text-slate-100 focus:outline-none focus:border-sky-500" />
        </div>`;
}

export function sectionHTML(label) {
  return `<div class="pt-2 border-t border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">${label}</div>`;
}

export function textureHTML(partKey, curVal) {
  return `
        <div class="pt-2 border-t border-slate-800 space-y-1.5">
          <span class="text-[11px] font-semibold text-slate-400 block">${t('insp.texture')}</span>
          <div class="flex gap-1.5">
            <select id="in-tex-${partKey}" class="flex-1 h-8 bg-space-800 border border-slate-700 rounded-lg px-2 text-xs text-slate-100">
              ${TEXTURE_PRESETS.map(v => `<option value="${v}" ${v === curVal ? 'selected' : ''}>${t(`texture.${v}`)}</option>`).join('')}
            </select>
            <label class="btn-ui h-8 px-2.5 cursor-pointer" title="${t('insp.uploadTexture')}">
              <span class="ms ms-sm">upload</span>
              <input id="in-tex-file-${partKey}" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
        </div>`;
}

export function bindTexture(partKey, obj) {
  document.getElementById(`in-tex-${partKey}`)?.addEventListener('change', (e) => {
    pushHistory();
    obj.texture = e.target.value;
    refreshAll(false);
  });
  document.getElementById(`in-tex-file-${partKey}`)?.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const tex = new THREE.TextureLoader().load(URL.createObjectURL(f), () => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      state.customTextures[partKey] = tex;
      obj.texture = 'custom';
      refreshAll();
      showToast(t('toast.textureApplied'));
    });
  });
}

/**
 * A workbench bottle that is made longer, wider or of another material also changes the empty
 * bottle mass and the volume that the propulsion uses.
 */
function bottleBefore(comp) {
  if (comp?.kit?.mass == null) return null;
  const now = benchBottle(state.config, layoutRocket(state.config, state.assets));
  return now?.pid === comp.kit.pid ? now : null;
}
function bottleAfter(before) {
  if (!before) return;
  const now = benchBottle(state.config, layoutRocket(state.config, state.assets));
  if (now?.pid !== before.pid) return;
  const { pet } = state.config;
  if (before.raw > 0) pet.dryMassG *= now.raw / before.raw;
  pet.volumeL = Math.max(0.05, pet.volumeL + (now.volume - before.volume) / 1000);
}

/**
 * Binds a control to obj[key]. Works with sliders (and their number box), selects,
 * color pickers, text boxes and checkboxes.
 * @param {object} [opts] { int: boolean, rerender: boolean (rebuild the inspector after change), onChange: fn, guard: fn that may correct the design }
 */
export function bindInput(id, obj, key, unit = '', opts = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  if (typeof opts === 'boolean') opts = { int: opts };
  const num = document.getElementById(`${id}-num`);
  let pending = false;
  const parse = (raw) => (opts.int ? parseInt(raw, 10) : parseFloat(raw));
  const apply = (v, final) => {
    if (!pending) { pushHistory(); pending = true; }
    const bottle = bottleBefore(obj);
    obj[key] = v;
    opts.onChange?.(v);
    bottleAfter(bottle);
    opts.guard?.();
    // A guard may have brought the value back within its limit.
    if (typeof v === 'number' && obj[key] !== v) { el.value = obj[key]; if (num) num.value = obj[key]; }
    refreshAll(!!(final && opts.rerender));
    if (final) pending = false;
  };
  if (el.type === 'checkbox') {
    el.addEventListener('change', () => apply(el.checked, true));
  } else if (el.type === 'color' || el.tagName === 'SELECT' || el.type === 'text') {
    const isNumeric = opts.numeric;
    el.addEventListener(el.type === 'text' ? 'change' : 'input', () => apply(isNumeric ? parse(el.value) : el.value, true));
  } else {
    el.addEventListener('input', () => {
      const v = parse(el.value);
      if (num) num.value = v;
      apply(v, false);
    });
    el.addEventListener('change', () => { pending = false; if (opts.rerender) refreshAll(true); });
  }
  num?.addEventListener('change', () => {
    const v = parse(num.value);
    if (!Number.isFinite(v)) { num.value = obj[key]; return; }
    el.value = v;
    apply(v, true);
  });
}
