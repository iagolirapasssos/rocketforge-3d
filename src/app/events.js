/**
 * Connects the fixed buttons and controls of index.html to their actions.
 */
import { launchRocketNow, refreshAll, setPlayBtnUI, switchMode, syncSimControls } from './controller.js';
import { addComponent, componentsOfType, findComponent } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { loadConfig, state } from '../core/state.js';
import { getLanguage, setLanguage, t } from '../i18n/index.js';
import { importMeshFile } from '../io/mesh-import.js';
import { openProjectFile, saveProject } from '../io/project.js';
import { PRESETS } from '../data/presets.js';
import { exportCSV } from '../io/csv.js';
import { exportORK, importORK } from '../io/openrocket.js';
import { exportSTL } from '../io/stl.js';
import { exportFinsSVG } from '../io/svg.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { setEditorCamera, setEditorView } from '../render/camera.js';
import { gfx } from '../render/context.js';
import { updateSimVisuals } from '../render/flight-visuals.js';
import { rebuildRocketMesh } from '../render/rocket-model.js';
import { saveRenderImage, setPhotoMode } from '../render/photo-mode.js';
import { highlightSelection } from '../render/rocket-model.js';
import { openMotorPicker } from '../ui/motor-picker.js';
import { openModal, showToast } from '../ui/modals.js';
import { autoStabilize, runOptimizer } from '../ui/optimizer.js';
import { renderTelemetryView } from '../ui/telemetry.js';

export function bindGlobalEvents() {
  document.getElementById('tab-editor').addEventListener('click', () => switchMode('editor'));
  document.getElementById('tab-sim').addEventListener('click', () => switchMode('sim'));
  document.getElementById('tab-telemetry').addEventListener('click', () => switchMode('telemetry'));
  document.getElementById('btn-quick-launch').addEventListener('click', launchRocketNow);
  document.getElementById('btn-launch').addEventListener('click', launchRocketNow);
  document.getElementById('btn-autostab').addEventListener('click', autoStabilize);
  document.getElementById('btn-open-analysis').addEventListener('click', () => openModal('modal-analysis'));
  document.getElementById('btn-open-export').addEventListener('click', () => openModal('modal-export'));
  document.getElementById('btn-run-optimizer').addEventListener('click', runOptimizer);
  document.getElementById('btn-export-ork').addEventListener('click', exportORK);
  document.getElementById('input-import-ork').addEventListener('change', importORK);
  document.getElementById('btn-export-svg').addEventListener('click', exportFinsSVG);
  document.querySelectorAll('.btn-stl').forEach(b => b.addEventListener('click', () => exportSTL(b.dataset.stl)));

  document.getElementById('btn-playpause').addEventListener('click', () => {
    if (!state.simData.length) return;
    state.simPlaying = !state.simPlaying; setPlayBtnUI(state.simPlaying);
  });
  document.getElementById('btn-reset-sim').addEventListener('click', () => {
    state.simTime = 0; state.simPlaying = false; setPlayBtnUI(false); updateSimVisuals(0);
  });
  document.getElementById('sim-timeline').addEventListener('input', (e) => {
    if (!state.simData.length) return;
    state.simPlaying = false; setPlayBtnUI(false);
    state.simTime = (parseInt(e.target.value, 10) / 1000) * state.simData[state.simData.length - 1].t;
    updateSimVisuals(state.simTime);
  });

  document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.simSpeed = parseFloat(btn.dataset.speed);
      document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.querySelectorAll('.sim-cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.simCamMode = btn.dataset.simcam;
      document.querySelectorAll('.sim-cam-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Flight controls in the Simulation tab
  document.getElementById('sim-ctl-elev').addEventListener('input', (e) => {
    state.config.env.elevationAngle = parseInt(e.target.value, 10);
    syncSimControls(); state.simTime = 0; state.simPlaying = false; setPlayBtnUI(false); refreshAll(false);
  });
  document.querySelectorAll('.sim-ang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.config.env.elevationAngle = parseInt(btn.dataset.setang, 10);
      syncSimControls(); state.simTime = 0; state.simPlaying = false; setPlayBtnUI(false); refreshAll(false);
    });
  });
  document.getElementById('sim-ctl-rod').addEventListener('input', (e) => {
    state.config.env.rodLength = parseFloat(e.target.value);
    syncSimControls(); state.simTime = 0; refreshAll(false);
  });
  document.getElementById('sim-ctl-wind').addEventListener('input', (e) => {
    state.config.env.windSpeed = parseFloat(e.target.value);
    syncSimControls(); state.simTime = 0; refreshAll(false);
  });
  document.getElementById('sim-ctl-chute').addEventListener('change', (e) => {
    const chutes = componentsOfType(state.config, 'parachute');
    if (chutes[0]) chutes[0].enabled = e.target.checked;
    state.simTime = 0; refreshAll(false);
  });
  document.getElementById('sim-ctl-vacuum').addEventListener('change', (e) => {
    state.config.env.vacuum = e.target.checked;
    state.simTime = 0; refreshAll(false);
    showToast(t(state.config.env.vacuum ? 'toast.vacuumOn' : 'toast.vacuumOff'));
  });

  document.getElementById('preset-select').addEventListener('change', (e) => {
    const p = PRESETS[e.target.value];
    if (!p) return;
    pushHistory();
    loadConfig(p);
    syncSimControls();
    state.simTime = 0; state.simPlaying = false; setPlayBtnUI(false);
    refreshAll();
    if (state.currentMode === 'editor') setEditorCamera('iso');
  });

  document.querySelectorAll('.eview-btn').forEach(b => b.addEventListener('click', () => setEditorView(b.dataset.eview)));
  document.getElementById('btn-xray').addEventListener('click', (e) => {
    state.xrayMode = !state.xrayMode;
    e.currentTarget.classList.toggle('border-sky-500/60', state.xrayMode);
    e.currentTarget.classList.toggle('text-sky-300', state.xrayMode);
    rebuildRocketMesh();
  });
  document.getElementById('btn-cgcp').addEventListener('click', (e) => {
    state.showCGCP = !state.showCGCP;
    e.currentTarget.classList.toggle('border-sky-500/50', state.showCGCP);
    e.currentTarget.classList.toggle('text-sky-300', state.showCGCP);
    if (gfx.cgMarker) gfx.cgMarker.visible = state.showCGCP && state.currentMode === 'editor';
    if (gfx.cpMarker) gfx.cpMarker.visible = state.showCGCP && state.currentMode === 'editor';
  });
  document.querySelectorAll('.cam-preset-btn').forEach(b => b.addEventListener('click', () => setEditorCamera(b.dataset.cam)));

  document.getElementById('btn-mobile-tree').addEventListener('click', () => {
    const lp = document.getElementById('left-panel');
    lp.classList.toggle('hidden'); lp.classList.toggle('absolute'); lp.classList.toggle('inset-y-0'); lp.classList.toggle('left-0');
  });
  document.getElementById('btn-mobile-inspector').addEventListener('click', () => {
    const rp = document.getElementById('right-panel');
    rp.classList.toggle('hidden'); rp.classList.toggle('absolute'); rp.classList.toggle('inset-y-0'); rp.classList.toggle('right-0');
  });
  document.getElementById('btn-close-inspector').addEventListener('click', () => document.getElementById('right-panel').classList.add('hidden'));
  document.getElementById('btn-recalc-telemetry').addEventListener('click', () => { runFlightSimulation(); renderTelemetryView(); });
  document.getElementById('btn-export-csv').addEventListener('click', exportCSV);

  // Realistic render mode and image export
  document.getElementById('btn-render').addEventListener('click', (e) => {
    setPhotoMode(!state.photoMode);
    e.currentTarget.classList.toggle('active', state.photoMode);
    highlightSelection();
  });
  document.getElementById('btn-save-render').addEventListener('click', () => saveRenderImage(3));

  // Project files, imports and language
  document.getElementById('btn-save-project').addEventListener('click', saveProject);
  document.getElementById('input-open-project').addEventListener('change', openProjectFile);
  document.getElementById('btn-open-motors').addEventListener('click', () => { state.selectedComp = 'motor'; refreshAll(); openMotorPicker(); });
  document.getElementById('input-import-3d').addEventListener('change', onImport3D);
  const langSel = document.getElementById('lang-select');
  langSel.value = getLanguage();
  langSel.addEventListener('change', () => setLanguage(langSel.value));
}

/** Imports a 3D file and attaches it as a custom part to the selected (or last) body tube. */
async function onImport3D(ev) {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try {
    const asset = await importMeshFile(f);
    pushHistory();
    const sel = findComponent(state.config, state.selectedComp);
    const parentId = sel ? (sel.comp.type === 'bodytube' ? sel.comp.id : sel.parent?.id) : null;
    const comp = addComponent(state.config, 'custom', {
      parentId,
      overrides: { assetId: asset.id, units: asset.defaultUnits, name: asset.name.replace(/\.[^.]+$/, '') },
    });
    if (!comp) { showToast(t('toast.needBodyTube')); return; }
    state.selectedComp = comp.id;
    refreshAll();
    showToast(t('toast.meshImported', { name: asset.name, n: asset.triangles.toLocaleString() }));
  } catch (err) {
    console.warn(err);
    showToast(t('toast.meshFailed'));
  }
}
