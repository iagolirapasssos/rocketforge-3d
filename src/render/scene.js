/**
 * Builds the Three.js scene: renderer, lights, editor and simulation environments,
 * launch pad and smoke. Without WebGL the scene graph is still created (so every
 * module keeps working) and only the 3D drawing is skipped.
 */
import { animate, onWindowResize } from '../app/loop.js';
import { state } from '../core/state.js';
import { SMOKE_COUNT, gfx } from './context.js';
import { createLabelSprite } from './materials.js';

let grassTexture;

export function initThree() {
  const c3 = document.createElement('canvas');
  c3.width = 256; c3.height = 256;
  const ctx3 = c3.getContext('2d');
  ctx3.fillStyle = '#182b1c'; ctx3.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    ctx3.fillStyle = Math.random() > 0.5 ? 'rgba(45,78,45,0.35)' : 'rgba(18,34,20,0.35)';
    ctx3.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  grassTexture = new THREE.CanvasTexture(c3);
  grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping;
  grassTexture.repeat.set(100, 100);

  const container = document.getElementById('viewport-container');
  gfx.scene = new THREE.Scene();
  gfx.scene.background = new THREE.Color(0x070b14);

  gfx.camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.01, 6000);
  gfx.camera.position.set(0.55, 0.35, 0.85);

  try {
    gfx.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    gfx.renderer = null;
    state.webglAvailable = false;
    console.warn('WebGL is not available, 3D view disabled:', err?.message || err);
  }
  let controlsElement;
  if (gfx.renderer) {
    gfx.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    gfx.renderer.setSize(container.clientWidth, container.clientHeight);
    gfx.renderer.shadowMap.enabled = true;
    gfx.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    gfx.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    gfx.renderer.toneMappingExposure = 1.18;
    container.appendChild(gfx.renderer.domElement);
    controlsElement = gfx.renderer.domElement;
  } else {
    document.getElementById('webgl-warning')?.classList.remove('hidden');
    controlsElement = document.createElement('div');
  }

  // Studio environment map (PMREM) for realistic reflections
  const pmrem = gfx.renderer ? new THREE.PMREMGenerator(gfx.renderer) : null;
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1e293b);
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  p1.position.set(6, 6, 6); p1.lookAt(0, 0, 0); envScene.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
  p2.position.set(-6, 3, -5); p2.lookAt(0, 0, 0); envScene.add(p2);
  if (pmrem) {
    gfx.envDefault = pmrem.fromScene(envScene).texture;
    gfx.envStudio = pmrem.fromScene(buildStudioEnvironment()).texture;
    gfx.scene.environment = gfx.envDefault;
  }

  gfx.controls = new THREE.OrbitControls(gfx.camera, controlsElement);
  gfx.controls.enableDamping = true;
  gfx.controls.dampingFactor = 0.07;

  gfx.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
  dirLight.position.set(8, 15, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.bias = -0.0004;
  gfx.scene.add(dirLight);
  gfx.keyLight = dirLight;
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
  rimLight.position.set(-8, 4, -8);
  gfx.scene.add(rimLight);

  // Editor environment
  gfx.editorEnvGroup = new THREE.Group();
  const gridHelper = new THREE.GridHelper(3.0, 30, 0x38bdf8, 0x1e293b);
  gridHelper.position.y = -0.002;
  gfx.editorEnvGroup.add(gridHelper);
  gfx.gridHelper = gridHelper;
  // Ground that only shows shadows, used by the realistic render mode
  gfx.photoGround = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.35 }));
  gfx.photoGround.rotation.x = -Math.PI / 2;
  gfx.photoGround.position.y = -0.0025;
  gfx.photoGround.receiveShadow = true;
  gfx.photoGround.visible = false;
  gfx.editorEnvGroup.add(gfx.photoGround);
  const studioBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.48, 0.012, 48),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.3 })
  );
  studioBase.position.y = -0.008;
  studioBase.receiveShadow = true;
  gfx.editorEnvGroup.add(studioBase);
  gfx.studioBase = studioBase;
  gfx.scene.add(gfx.editorEnvGroup);

  // Simulation environment (distance rings up to 700 m)
  gfx.simEnvGroup = new THREE.Group();
  gfx.simEnvGroup.visible = false;
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4500, 4500),
    new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.95, metalness: 0.02 })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  gfx.simEnvGroup.add(groundMesh);

  [50, 100, 150, 200, 250, 300, 400, 500, 600, 700].forEach(rad => {
    const isRecord = rad === 400 || rad === 600;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rad - 0.4, rad + 0.4, 96),
      new THREE.MeshBasicMaterial({ color: isRecord ? 0xf97316 : 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: isRecord ? 0.6 : 0.32 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    gfx.simEnvGroup.add(ring);

    const c = document.createElement('canvas');
    c.width = 128; c.height = 48;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(11,16,29,0.88)'; ctx.fillRect(0, 0, 128, 48);
    ctx.strokeStyle = isRecord ? '#f97316' : '#38bdf8'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, 124, 44);
    ctx.fillStyle = isRecord ? '#fed7aa' : '#e0f2fe';
    ctx.font = 'bold 24px JetBrains Mono'; ctx.textAlign = 'center';
    ctx.fillText(`${rad}m`, 64, 32);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    spr.position.set(rad, 2.5, 0);
    spr.scale.set(7, 2.6, 1);
    gfx.simEnvGroup.add(spr);
  });

  const padGroup = new THREE.Group();
  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }));
  padBase.position.y = 0.06;
  padGroup.add(padBase);
  gfx.padRodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.0, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 }));
  padGroup.add(gfx.padRodMesh);
  gfx.simEnvGroup.add(padGroup);

  // Smoke
  gfx.smokeGeo = new THREE.BufferGeometry();
  gfx.smokePositions = new Float32Array(SMOKE_COUNT * 3);
  for (let i = 0; i < SMOKE_COUNT; i++) gfx.smokePositions[i * 3 + 1] = -100;
  gfx.smokeGeo.setAttribute('position', new THREE.BufferAttribute(gfx.smokePositions, 3));
  gfx.smokeMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 1.5, transparent: true, opacity: 0.55, depthWrite: false });
  gfx.smokeParticles = new THREE.Points(gfx.smokeGeo, gfx.smokeMat);
  gfx.simEnvGroup.add(gfx.smokeParticles);
  gfx.scene.add(gfx.simEnvGroup);

  gfx.rocketGroup = new THREE.Group();
  gfx.rocketInnerGroup = new THREE.Group();
  gfx.rocketGroup.add(gfx.rocketInnerGroup);
  gfx.scene.add(gfx.rocketGroup);

  gfx.cgMarker = createLabelSprite('CG', '#0ea5e9');
  gfx.cpMarker = createLabelSprite('CP', '#f43f5e');
  gfx.rocketGroup.add(gfx.cgMarker, gfx.cpMarker);

  window.addEventListener('resize', onWindowResize);
  animate();
}

/**
 * Photo studio used for reflections in the realistic render mode:
 * a large soft box above, two strip lights on the sides and a dim floor.
 */
function buildStudioEnvironment() {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x0b0f17);
  const box = (w, h, color, intensity, pos) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 1, 0);
    env.add(mesh);
  };
  box(8, 8, 0xffffff, 1.6, [0, 9, 2]);       // top soft box
  box(2, 10, 0xfff4e6, 2.2, [-7, 3, 3]);     // warm strip left
  box(2, 10, 0xe6f0ff, 2.0, [7, 3, -2]);     // cool strip right
  box(20, 20, 0x1e293b, 0.6, [0, -4, 0]);    // floor bounce
  return env;
}
