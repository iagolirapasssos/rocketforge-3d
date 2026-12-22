/**
 * Editor cameras and switching between the 3D view and the 2D views.
 */
import { onWindowResize } from '../app/loop.js';
import { state } from '../core/state.js';
import { draw2DView } from './blueprint-2d.js';
import { gfx } from './context.js';

export function setEditorCamera(preset) {
  const L = state.aeroMetrics.totalLength / 100;
  const dist = Math.max(0.55, L * 1.65);
  gfx.controls.target.set(0, L * 0.5, 0);
  if (preset === 'iso') gfx.camera.position.set(dist * 0.75, L * 0.65, dist * 0.85);
  else if (preset === 'side') gfx.camera.position.set(0, L * 0.5, dist * 1.15);
  else if (preset === 'rear') gfx.camera.position.set(dist * 0.45, -L * 0.15, dist * 0.45);
  gfx.controls.update();
}

export function setEditorView(v) {
  state.editorView = v;
  document.querySelectorAll('.eview-btn').forEach(b => b.classList.toggle('active', b.dataset.eview === v));
  document.getElementById('viewport-container').classList.toggle('hidden', v !== '3d');
  document.getElementById('canvas-2d').classList.toggle('hidden', v === '3d');
  document.getElementById('cam-3d-group').classList.toggle('hidden', v !== '3d');
  if (v !== '3d') draw2DView(); else onWindowResize();
}
