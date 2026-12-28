/**
 * Global mutable application state.
 * Every module reads and writes here (e.g. state.config, state.simTime).
 */
import { PRESETS } from '../data/presets.js';
import { migrateConfig } from './components.js';
import { registerEmbeddedMotors } from '../data/motors.js';

export const state = {
  // Rocket design and editor
  config: JSON.parse(JSON.stringify(PRESETS.coca_vinegar)),
  selectedComp: 'nosecone-4',   // component id, or 'motor' | 'env' | 'rocket'
  selectedFinPtIdx: 1,
  currentMode: 'editor',        // 'bench' | 'editor' | 'sim' | 'telemetry'
  editorView: '3d',             // '3d' | '2d-side' | '2d-rear'
  xrayMode: false,
  photoMode: false,             // realistic render mode
  showCGCP: true,
  aeroMetrics: {},
  customTextures: {},
  /** Imported 3D meshes: assetId -> { name, format, geometry (THREE.BufferGeometry), size: [x, y, z] cm, volume cm3, data (base64) } */
  assets: {},
  webglAvailable: true,

  // Simulation
  simData: [],
  simSummary: {},
  simEvents: {},
  simPlaying: false,
  simTime: 0,
  simSpeed: 1.0,
  simCamMode: 'follow',         // 'follow' | 'side' | 'tower' | 'onboard'
};

/** Replaces the current rocket design (deep copy) and selects its nose cone. */
export function loadConfig(cfg) {
  state.config = migrateConfig(JSON.parse(JSON.stringify(cfg)));
  // Motors that came inside an OpenRocket file travel with the design.
  if (state.config.ork?.files) registerEmbeddedMotors(state.config.ork.files);
  state.selectedComp = state.config.components[0]?.id || 'motor';
  state.selectedFinPtIdx = 1;
}

/** Name of the rocket for labels: the user's name, or the translated example name. */
export function rocketName(cfg = state.config, translate = (k) => k) {
  return cfg.name || (cfg.nameKey ? translate(cfg.nameKey) : '');
}

/** Safe file name for downloads. */
export function rocketFileName(cfg = state.config, translate = (k) => k) {
  return (rocketName(cfg, translate) || 'rocket').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'rocket';
}

