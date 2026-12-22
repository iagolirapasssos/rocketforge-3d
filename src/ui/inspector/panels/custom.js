/**
 * Inspector panel: imported 3D part (STL / OBJ / glTF) attached to a body tube.
 */
import { customExtent, customScaleCm, UNIT_TO_CM } from '../../../core/components.js';
import { state } from '../../../core/state.js';
import { MATERIALS } from '../../../data/materials.js';
import { t } from '../../../i18n/index.js';
import { escapeHtml } from '../../component-tree.js';
import { bindInput, colorHTML, sectionHTML, selectHTML, sliderHTML } from '../../form-controls.js';
import { bindName, bindPosition, change, materialOptions, nameHTML, positionHTML, setTitle } from '../common.js';

/** Mass in g estimated from the mesh volume, material density and fill percentage. */
export function estimateCustomMass(comp, asset) {
  if (!asset) return 0;
  const s = customScaleCm(comp, asset);
  const volCm3 = asset.volume * s * s * s;
  const dens = (MATERIALS[comp.material] || MATERIALS.pla).density;
  return volCm3 * dens * ((comp.fillPct ?? 100) / 100);
}

export function renderCustomPanel({ box, title, comp }) {
  setTitle(title, 'custom', t('comp.custom'));
  const asset = state.assets[comp.assetId];
  const ext = asset ? customExtent(comp, asset) : null;
  const est = estimateCustomMass(comp, asset);
  box.innerHTML = `
    ${nameHTML(comp)}
    <div class="bg-space-950 border border-fuchsia-500/30 rounded-xl p-2.5 space-y-1.5 text-[11px]">
      ${asset ? `
        <div class="flex items-center gap-1.5 text-slate-200 font-semibold"><span class="ms ms-sm text-fuchsia-400">deployed_code</span><span class="truncate">${escapeHtml(asset.name)}</span></div>
        <div class="font-mono text-slate-400">${asset.triangles.toLocaleString()} ${t('insp.triangles')} · ${ext.map(v => v.toFixed(1)).join(' × ')} cm</div>
      ` : `<div class="text-amber-300">${t('insp.fileMissing')}</div>`}
      <label class="btn-ui w-full h-7 cursor-pointer"><span class="ms ms-sm">upload_file</span>${t(asset ? 'insp.replaceFile' : 'insp.chooseFile')}<input id="in-custom-file" type="file" accept=".stl,.obj,.glb,.gltf" class="hidden" /></label>
    </div>
    ${selectHTML('in-custom-units', t('insp.fileUnits'), comp.units || asset?.defaultUnits || 'mm', Object.keys(UNIT_TO_CM).map(v => ({ v, l: t(`units.${v}`) })))}
    ${sliderHTML('in-custom-scale', t('insp.scale'), comp.scale ?? 1, 0.05, 5, 0.01, '×')}
    ${sectionHTML(t('insp.placement'))}
    ${selectHTML('in-custom-radial', t('insp.mounting'), comp.radial || 'surface', [
      { v: 'surface', l: t('insp.mountSurface') },
      { v: 'axis', l: t('insp.mountAxis') },
    ])}
    ${sliderHTML('in-custom-roff', t('insp.radialOffset'), comp.radialOffset || 0, -10, 10, 0.1, 'cm')}
    ${sliderHTML('in-custom-ang', t('insp.angle'), comp.angleDeg || 0, 0, 360, 1, '°')}
    ${positionHTML(comp)}
    ${sliderHTML('in-custom-rx', t('insp.rotateX'), comp.rotX || 0, -180, 180, 1, '°')}
    ${sliderHTML('in-custom-ry', t('insp.rotateY'), comp.rotY || 0, -180, 180, 1, '°')}
    ${sliderHTML('in-custom-rz', t('insp.rotateZ'), comp.rotZ || 0, -180, 180, 1, '°')}
    ${sectionHTML(t('insp.physics'))}
    ${sliderHTML('in-custom-mass', t('insp.mass'), comp.mass, 0, 2000, 0.5, 'g')}
    <div class="grid grid-cols-2 gap-2">
      ${selectHTML('in-custom-mat', t('insp.material'), comp.material || 'pla', materialOptions())}
      ${sliderHTML('in-custom-fill', t('insp.fill'), comp.fillPct ?? 100, 5, 100, 5, '%')}
    </div>
    <button id="btn-custom-est" class="btn-ui w-full h-7 text-[11px]" ${asset ? '' : 'disabled'}><span class="ms ms-sm">calculate</span>${t('insp.useEstimatedMass', { g: est.toFixed(1) })}</button>
    ${sliderHTML('in-custom-cd', t('insp.extraDrag'), comp.cdAdd || 0, 0, 0.5, 0.005, 'Cd')}
    ${colorHTML('in-col', t('insp.color'), comp.color)}`;
  bindName(comp);
  bindInput('in-custom-units', comp, 'units', '', { rerender: true });
  bindInput('in-custom-scale', comp, 'scale', '×');
  bindInput('in-custom-radial', comp, 'radial', '', { rerender: true });
  bindInput('in-custom-roff', comp, 'radialOffset', 'cm');
  bindInput('in-custom-ang', comp, 'angleDeg', '°');
  bindPosition(comp);
  bindInput('in-custom-rx', comp, 'rotX', '°');
  bindInput('in-custom-ry', comp, 'rotY', '°');
  bindInput('in-custom-rz', comp, 'rotZ', '°');
  bindInput('in-custom-mass', comp, 'mass', 'g');
  bindInput('in-custom-mat', comp, 'material', '', { rerender: true });
  bindInput('in-custom-fill', comp, 'fillPct', '%', { int: true });
  bindInput('in-custom-cd', comp, 'cdAdd', 'Cd');
  bindInput('in-col', comp, 'color');
  document.getElementById('btn-custom-est')?.addEventListener('click', () => {
    change(() => { comp.mass = +estimateCustomMass(comp, state.assets[comp.assetId]).toFixed(1); });
  });
  document.getElementById('in-custom-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const { importMeshFile } = await import('../../../io/mesh-import.js');
    try {
      const asset = await importMeshFile(f);
      change(() => { comp.assetId = asset.id; comp.units = asset.defaultUnits; if (!comp.name) comp.name = asset.name.replace(/\.[^.]+$/, ''); });
    } catch {
      const { showToast } = await import('../../modals.js');
      showToast(t('toast.meshFailed'));
    }
  });
}
