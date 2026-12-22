/**
 * Objetos Three.js compartilhados (cena, câmera, malhas do foguete, fumaça...).
 * Criados em render/scene.js e render/rocket-model.js.
 */
export const gfx = {
  scene: null,
  camera: null,
  renderer: null,
  controls: null,
  editorEnvGroup: null,
  simEnvGroup: null,
  rocketGroup: null,
  rocketInnerGroup: null,
  cgMarker: null,
  cpMarker: null,
  flameMesh: null,
  waterMesh: null,
  parachuteMesh: null,
  trajectoryLine: null,
  padRodMesh: null,
  smokeParticles: null,
  smokeGeo: null,
  smokePositions: null,
  smokeMat: null,
  smokeIndex: 0,
};

export const SMOKE_COUNT = 180;
