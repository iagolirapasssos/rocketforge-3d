/**
 * Binary STL export (1:1, millimeters) for 3D printing: the whole rocket, the selected
 * component, or one fin lying flat.
 */
import { componentsOfType, findComponent } from '../core/components.js';
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { gfx } from '../render/context.js';
import { showToast } from '../ui/modals.js';
import { componentLabel } from '../ui/component-tree.js';
import { downloadBlob } from './download.js';

/** @param {'all'|'selected'|'fin'} scope */
export function exportSTL(scope) {
  const sel = findComponent(state.config, state.selectedComp)?.comp;
  if (scope === 'selected' && !sel) { showToast(t('toast.selectComponent')); return; }
  if (scope === 'fin' && sel?.type !== 'finset' && !componentsOfType(state.config, 'finset').length) {
    showToast(t('toast.noFins')); return;
  }
  const finSetId = sel?.type === 'finset' ? sel.id : null;
  const meshes = [];
  let finTaken = false;
  gfx.rocketInnerGroup.traverse(obj => {
    if (!obj.isMesh || obj.userData?.noExport || obj.userData?.internal) return;
    const id = obj.userData?.compId;
    if (!id) return;
    if (scope === 'all') meshes.push(obj);
    else if (scope === 'selected' && id === sel.id && !obj.userData.decoration) meshes.push(obj);
    else if (scope === 'fin' && !finTaken && obj.userData.finIndex === 0 && (!finSetId || id === finSetId)) { meshes.push(obj); finTaken = true; }
  });
  if (!meshes.length) { showToast(t('toast.nothingToExport')); return; }

  let tris = 0;
  const geos = meshes.map(m => {
    m.updateWorldMatrix(true, false);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    if (scope !== 'fin') g.applyMatrix4(m.matrixWorld);
    else { const k = m.getWorldScale(new THREE.Vector3()).x; g.scale(k, k, k); }
    g.scale(1000, 1000, 1000); // meters -> millimeters (1:1)
    tris += g.attributes.position.count / 3;
    return g;
  });
  const buf = new ArrayBuffer(84 + tris * 50);
  const view = new DataView(buf);
  view.setUint32(80, tris, true);
  let off = 84;
  geos.forEach(g => {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      off += 12; // normal (left as zero; slicers recompute it)
      for (let k = 0; k < 3; k++) {
        // Swap Y/Z so the rocket axis becomes Z (up) in CAD programs.
        view.setFloat32(off, pos.getX(i + k), true); off += 4;
        view.setFloat32(off, pos.getZ(i + k), true); off += 4;
        view.setFloat32(off, pos.getY(i + k), true); off += 4;
      }
      off += 2;
    }
  });
  const name = scope === 'selected' ? componentLabel(sel).replace(/[^\w\-]+/g, '_') : scope;
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), `rocketforge_${name}_1to1_mm.stl`);
  showToast(t('toast.stlExported', { n: tris.toLocaleString() }));
}
