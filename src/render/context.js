/**
 * Shared Three.js objects (scene, camera, rocket meshes, smoke...).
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
  keyLight: null,
  gridHelper: null,
  studioBase: null,
  photoGround: null,
  envDefault: null,
  envStudio: null,
};

export const SMOKE_COUNT = 180;
