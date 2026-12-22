/**
 * Exportação STL binária do foguete ou de peças para impressão 3D.
 */
import { downloadBlob } from './download.js';
import { gfx } from '../render/context.js';
import { showToast } from '../ui/modals.js';

export function exportSTL(scope) {
  const meshes = [];
  gfx.rocketInnerGroup.traverse(obj => {
    if (!obj.isMesh || obj === gfx.flameMesh || obj === gfx.waterMesh) return;
    if (scope === 'all' || (scope === 'nose' && obj.name === 'part_nose') || (scope === 'body' && obj.name === 'part_body') || (scope === 'fin' && obj.name === 'part_fin_single')) {
      meshes.push(obj);
    }
  });
  let tris = 0;
  const geos = meshes.map(m => {
    m.updateWorldMatrix(true, false);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    if (scope !== 'fin') g.applyMatrix4(m.matrixWorld);
    g.scale(1000, 1000, 1000); // 1:1 mm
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
      off += 12;
      for (let k = 0; k < 3; k++) {
        view.setFloat32(off, pos.getX(i + k), true); off += 4;
        view.setFloat32(off, pos.getZ(i + k), true); off += 4;
        view.setFloat32(off, pos.getY(i + k), true); off += 4;
      }
      off += 2;
    }
  });
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), `rocketforge_${scope}_1to1_mm.stl`);
  showToast(`STL (${scope}) exportado em escala real 1:1 mm.`);
}
