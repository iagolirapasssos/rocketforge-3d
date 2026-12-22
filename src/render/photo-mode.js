/**
 * Realistic render mode: studio lighting and reflections, soft shadows on the floor,
 * no grid. Also saves a high resolution PNG of the current 3D view.
 */
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { downloadBlob } from '../io/download.js';
import { showToast } from '../ui/modals.js';
import { gfx } from './context.js';

let gradientBg = null;
function studioBackground() {
  if (gradientBg) return gradientBg;
  const c = document.createElement('canvas');
  c.width = 4; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#1e293b');
  g.addColorStop(0.65, '#0b1220');
  g.addColorStop(1, '#05070c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 512);
  gradientBg = new THREE.CanvasTexture(c);
  if (THREE.sRGBEncoding) gradientBg.encoding = THREE.sRGBEncoding;
  return gradientBg;
}

/** Applies the look of the current mode to the scene (call after rebuilding the rocket too). */
export function applyRenderLook() {
  if (!gfx.scene) return;
  const on = state.photoMode && state.currentMode === 'editor';
  if (gfx.gridHelper) gfx.gridHelper.visible = !on;
  if (gfx.studioBase) gfx.studioBase.visible = !on;
  if (gfx.photoGround) gfx.photoGround.visible = on;
  if (state.currentMode === 'editor') gfx.scene.background = on ? studioBackground() : new THREE.Color(0x070b14);
  if (gfx.envStudio) gfx.scene.environment = on ? gfx.envStudio : gfx.envDefault;
  if (gfx.renderer) {
    gfx.renderer.shadowMap.enabled = true;
    gfx.renderer.toneMappingExposure = on ? 1.0 : 1.18;
    if (THREE.sRGBEncoding) gfx.renderer.outputEncoding = on ? THREE.sRGBEncoding : THREE.LinearEncoding;
  }
  // Shadows from the rocket onto the floor
  gfx.rocketInnerGroup?.traverse(o => { if (o.isMesh) { o.castShadow = on; o.receiveShadow = on; } });
  if (gfx.keyLight && on) {
    const L = (state.aeroMetrics.totalLength || 50) / 100;
    const cam = gfx.keyLight.shadow.camera;
    const r = Math.max(0.4, L * 0.9);
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 1; cam.far = 40;
    cam.updateProjectionMatrix();
    gfx.keyLight.position.set(3, 8, 4);
    gfx.keyLight.target.position.set(0, L / 2, 0);
    gfx.keyLight.target.updateMatrixWorld();
  } else if (gfx.keyLight) {
    gfx.keyLight.position.set(8, 15, 10);
  }
  if (gfx.cgMarker) gfx.cgMarker.visible = state.showCGCP && state.currentMode === 'editor' && !on;
  if (gfx.cpMarker) gfx.cpMarker.visible = state.showCGCP && state.currentMode === 'editor' && !on;
}

export function setPhotoMode(on) {
  state.photoMode = on;
  applyRenderLook();
  if (gfx.renderer) gfx.renderer.shadowMap.needsUpdate = true;
}

/** Renders the current 3D view at `scale` times the screen resolution and downloads a PNG. */
export function saveRenderImage(scale = 3) {
  if (!gfx.renderer) { showToast(t('toast.noWebgl')); return; }
  const r = gfx.renderer;
  const oldRatio = r.getPixelRatio();
  const markers = [gfx.cgMarker?.visible, gfx.cpMarker?.visible];
  if (gfx.cgMarker) gfx.cgMarker.visible = false;
  if (gfx.cpMarker) gfx.cpMarker.visible = false;
  r.setPixelRatio(Math.min(4, (window.devicePixelRatio || 1) * scale));
  r.render(gfx.scene, gfx.camera);
  const url = r.domElement.toDataURL('image/png');
  r.setPixelRatio(oldRatio);
  if (gfx.cgMarker) gfx.cgMarker.visible = markers[0];
  if (gfx.cpMarker) gfx.cpMarker.visible = markers[1];
  r.render(gfx.scene, gfx.camera);
  fetch(url).then(res => res.blob()).then(blob => {
    const safe = (state.config.name || 'rocket').replace(/[^\w\-]+/g, '_').slice(0, 60);
    downloadBlob(blob, `${safe}_render.png`);
    showToast(t('toast.renderSaved'));
  });
}
