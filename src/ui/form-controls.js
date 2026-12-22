/**
 * Geradores de controles do inspetor (slider, select, cor, textura) e suas ligações com state.config.
 */
import { refreshAll } from '../app/controller.js';
import { state } from '../core/state.js';
import { TEXTURE_PRESETS } from '../data/materials.js';
import { showToast } from './modals.js';

export function sliderHTML(id, label, val, min, max, step, unit) {
  return `
        <div class="space-y-1">
          <div class="flex justify-between items-center">
            <label for="${id}" class="text-slate-300 font-medium">${label}</label>
            <span id="${id}-val" class="font-mono text-sky-400 font-semibold">${val} ${unit}</span>
          </div>
          <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}" />
        </div>`;
}

export function selectHTML(id, label, val, options) {
  return `
        <div class="space-y-1">
          <label for="${id}" class="text-slate-300 font-medium block">${label}</label>
          <select id="${id}" class="w-full h-8 bg-space-800 border border-slate-700 rounded-lg px-2 text-xs text-slate-100 focus:outline-none focus:border-sky-500">
            ${options.map(o => `<option value="${o.v}" ${o.v === val ? 'selected' : ''}>${o.l}</option>`).join('')}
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

export function textureHTML(partKey, curVal) {
  return `
        <div class="pt-2 border-t border-slate-800 space-y-1.5">
          <span class="text-[11px] font-semibold text-slate-400 block">Textura PBR / Imagem</span>
          <div class="flex gap-1.5">
            <select id="in-tex-${partKey}" class="flex-1 h-8 bg-space-800 border border-slate-700 rounded-lg px-2 text-xs text-slate-100">
              ${TEXTURE_PRESETS.map(t => `<option value="${t.v}" ${t.v === curVal ? 'selected' : ''}>${t.l}</option>`).join('')}
            </select>
            <label class="btn-ui h-8 px-2.5 cursor-pointer" title="Carregar imagem própria">
              <span class="ms ms-sm">upload</span>
              <input id="in-tex-file-${partKey}" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
        </div>`;
}

export function bindTexture(partKey, obj) {
  document.getElementById(`in-tex-${partKey}`)?.addEventListener('change', (e) => {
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
      showToast('Textura personalizada aplicada.');
    });
  });
}

export function bindInput(id, obj, key, unit, isInt = false, syncDia = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', () => {
    const v = (el.type === 'color' || el.tagName === 'SELECT') ? el.value : (isInt ? parseInt(el.value, 10) : parseFloat(el.value));
    obj[key] = v;
    if (syncDia) { state.config.nose.diameter = v; state.config.body.diameter = v; }
    const sp = document.getElementById(`${id}-val`);
    if (sp) sp.textContent = `${v} ${unit}`;
    refreshAll(false);
  });
}
