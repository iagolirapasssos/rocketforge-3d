import { PRESETS } from '../data/presets.js';

/**
 * Estado global mutável da aplicação.
 * Todos os módulos leem e escrevem aqui (ex.: state.config, state.simTime).
 */
export const state = {
  // Projeto e editor
  config: JSON.parse(JSON.stringify(PRESETS.coca_vinegar)),
  selectedComp: 'nose',
  selectedFinPtIdx: 1,
  currentMode: 'editor',  // 'editor' | 'sim' | 'telemetry'
  editorView: '3d',  // '3d' | '2d-side' | '2d-rear'
  xrayMode: false,
  showCGCP: true,
  aeroMetrics: {},
  customTextures: {},

  // Simulação
  simData: [],
  simSummary: {},
  simEvents: {},
  simPlaying: false,
  simTime: 0,
  simSpeed: 1.0,
  simCamMode: 'follow',  // 'follow' | 'side' | 'tower' | 'onboard'
};
