/**
 * Animation loop and window resize handling.
 */
import { setPlayBtnUI } from './controller.js';
import { state } from '../core/state.js';
import { draw2DView } from '../render/blueprint-2d.js';
import { gfx } from '../render/context.js';
import { updateSimVisuals } from '../render/flight-visuals.js';
import { renderAllCharts } from '../ui/telemetry.js';
import { benchScene, updateBench } from '../workshop/bench-scene.js';

let lastFrameTime = performance.now();

export function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dtReal = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  if (state.currentMode === 'sim' && state.simData.length > 0) {
    if (state.simPlaying) {
      state.simTime += dtReal * state.simSpeed;
      const maxT = state.simData[state.simData.length - 1].t;
      if (state.simTime >= maxT) { state.simTime = maxT; state.simPlaying = false; setPlayBtnUI(false); }
    }
    updateSimVisuals(state.simTime);
  }
  const bench = benchScene();
  if (bench) updateBench(dtReal);
  gfx.controls.update();
  if (gfx.renderer) gfx.renderer.render(bench || gfx.scene, gfx.camera);
}

export function onWindowResize() {
  const c = document.getElementById('viewport-container');
  if (!c) return;
  if (gfx.renderer && c.clientWidth > 0 && c.clientHeight > 0) {
    gfx.camera.aspect = c.clientWidth / c.clientHeight;
    gfx.camera.updateProjectionMatrix();
    gfx.renderer.setSize(c.clientWidth, c.clientHeight);
  }
  if (state.currentMode === 'editor' && state.editorView !== '3d') draw2DView();
  if (state.currentMode === 'telemetry') renderAllCharts();
}
