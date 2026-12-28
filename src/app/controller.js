/**
 * Application controller: global refresh, tab switching (Workbench, Editor, Simulation, Telemetry)
 * and launch.
 */
import { onWindowResize } from './loop.js';
import { componentsOfType, getRecovery } from '../core/components.js';
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { draw2DView } from '../render/blueprint-2d.js';
import { setEditorCamera, setEditorView } from '../render/camera.js';
import { SMOKE_COUNT, gfx } from '../render/context.js';
import { rebuildTrajectoryLine, updateSimVisuals } from '../render/flight-visuals.js';
import { rebuildRocketMesh } from '../render/rocket-model.js';
import { renderComponentTree } from '../ui/component-tree.js';
import { updateFlightPreview, updateTopHUD } from '../ui/hud.js';
import { renderInspector } from '../ui/inspector/index.js';
import { renderTelemetryView } from '../ui/telemetry.js';
import { enterWorkbench, leaveWorkbench } from '../workshop/ui.js';

export function syncSimControls() {
  document.getElementById('sim-ctl-elev').value = state.config.env.elevationAngle;
  document.getElementById('sim-ctl-elev-val').textContent = `${state.config.env.elevationAngle}°`;
  document.getElementById('sim-ctl-rod').value = state.config.env.rodLength;
  document.getElementById('sim-ctl-rod-val').textContent = `${state.config.env.rodLength.toFixed(1)} m`;
  document.getElementById('sim-ctl-wind').value = state.config.env.windSpeed;
  document.getElementById('sim-ctl-wind-val').textContent = `${state.config.env.windSpeed.toFixed(1)} m/s`;
  const chute = getRecovery(state.config) || null;
  const anyChute = componentsOfType(state.config, 'parachute').length + componentsOfType(state.config, 'streamer').length > 0;
  const chuteBox = document.getElementById('sim-ctl-chute');
  chuteBox.checked = !!chute;
  chuteBox.disabled = !anyChute;
  document.getElementById('sim-ctl-vacuum').checked = state.config.env.vacuum;
}

/** Recomputes physics and redraws every view. Pass false to keep the inspector DOM (while dragging a slider). */
export function refreshAll(rerenderInsp = true) {
  updateTopHUD();
  renderComponentTree();
  if (rerenderInsp) renderInspector();
  rebuildRocketMesh();
  updateFlightPreview();
  if (state.currentMode === 'editor' && state.editorView !== '3d') draw2DView();
  if (state.currentMode === 'sim') { rebuildTrajectoryLine(); updateSimVisuals(state.simTime); }
  if (state.currentMode === 'telemetry') renderTelemetryView();
}

export function switchMode(mode) {
  if (mode !== 'bench') leaveWorkbench();
  state.currentMode = mode;
  ['bench', 'editor', 'sim', 'telemetry'].forEach(m => document.getElementById(`tab-${m}`).classList.toggle('tab-active', m === mode));

  const leftEditor = document.getElementById('left-panel');
  const leftSim = document.getElementById('sim-left-panel');
  const rightPanel = document.getElementById('right-panel');

  document.getElementById('telemetry-section').classList.toggle('hidden', mode !== 'telemetry');
  document.getElementById('editor-toolbar').classList.toggle('hidden', mode !== 'editor');
  document.getElementById('editor-legend').classList.toggle('hidden', mode !== 'editor');
  document.getElementById('sim-hud').classList.toggle('hidden', mode !== 'sim');
  document.getElementById('sim-controls').classList.toggle('hidden', mode !== 'sim');

  if (mode === 'editor') {
    state.simPlaying = false;
    leftEditor.classList.remove('!hidden');
    leftSim.classList.add('hidden'); leftSim.classList.remove('flex');
    rightPanel.classList.remove('!hidden');
    gfx.editorEnvGroup.visible = true; gfx.simEnvGroup.visible = false;
    gfx.scene.background = new THREE.Color(0x070b14);
    setEditorView(state.editorView);
    // The workbench makes a new design each time: the tree and the inspector must point to it.
    refreshAll();
    setEditorCamera('iso');
  } else if (mode === 'sim') {
    leftEditor.classList.add('!hidden');
    leftSim.classList.remove('hidden'); leftSim.classList.add('flex');
    rightPanel.classList.add('!hidden');
    document.getElementById('viewport-container').classList.remove('hidden');
    document.getElementById('canvas-2d').classList.add('hidden');
    gfx.editorEnvGroup.visible = false; gfx.simEnvGroup.visible = true;
    syncSimControls();
    rebuildRocketMesh();
    updateFlightPreview();
    rebuildTrajectoryLine();
    state.simTime = 0; state.simPlaying = false;
    setPlayBtnUI(false);
    gfx.camera.position.set(3.5, 1.8, 5.5);
    updateSimVisuals(0);
  } else if (mode === 'bench') {
    state.simPlaying = false;
    leftEditor.classList.add('!hidden');
    leftSim.classList.add('hidden'); leftSim.classList.remove('flex');
    rightPanel.classList.add('!hidden');
    document.getElementById('viewport-container').classList.remove('hidden');
    document.getElementById('canvas-2d').classList.add('hidden');
    enterWorkbench();
    onWindowResize();
  } else {
    state.simPlaying = false;
    runFlightSimulation();
    renderTelemetryView();
  }
  setTimeout(onWindowResize, 40);
}

export function setPlayBtnUI(playing) {
  document.getElementById('playpause-icon').textContent = playing ? 'pause' : 'play_arrow';
  const txt = document.getElementById('playpause-txt');
  txt.dataset.i18n = playing ? 'sim.pause' : 'sim.play';
  txt.textContent = t(txt.dataset.i18n);
}

export function launchRocketNow() {
  if (state.currentMode !== 'sim') switchMode('sim');
  else { rebuildRocketMesh(); updateFlightPreview(); rebuildTrajectoryLine(); }
  for (let i = 0; i < SMOKE_COUNT; i++) gfx.smokePositions[i * 3 + 1] = -100;
  gfx.smokeGeo.attributes.position.needsUpdate = true;
  state.simTime = 0; state.simPlaying = true;
  setPlayBtnUI(true);
}
