/**
 * Pictures of the shelf items: each one is a small render of the same 3D model used on the bench.
 */
import { buildShelfModel, disposeModel } from '../render/kit-models.js';

const SIZE = 168;
const cache = new Map();
let r = null, scene, camera, failed = false;
const queue = [];
let running = false;

function init() {
  if (r || failed) return !!r;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { failed = true; return false; }
  r.setSize(SIZE, SIZE, false); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.68;
  scene = new THREE.Scene();
  const env = new THREE.Scene(); env.background = new THREE.Color(0x3a4252);
  const box = (w, h, c, k, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
  box(8, 8, 0xffffff, 3, [0, 9, 2]); box(3, 10, 0xfff4e6, 3, [-7, 3, 3]); box(3, 10, 0xe6f0ff, 2.5, [7, 3, -2]);
  scene.environment = new THREE.PMREMGenerator(r).fromScene(env).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 6, 5);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x445066, 0.45));
  camera = new THREE.PerspectiveCamera(24, 1, 0.1, 500);
  return true;
}

function render(item) {
  const m = buildShelfModel(item);
  scene.add(m);
  const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), R = b.getSize(new THREE.Vector3()).length() / 2;
  camera.position.set(c.x + R * 1.2, c.y + R * 1.05, c.z + R * 4.5); camera.lookAt(c);
  r.render(scene, camera);
  const url = r.domElement.toDataURL('image/png');
  scene.remove(m); disposeModel(m);
  return url;
}

function pump() {
  const job = queue.shift();
  if (!job) { running = false; return; }
  if (job.img.isConnected) {
    if (!cache.has(job.item.id)) { try { cache.set(job.item.id, render(job.item)); } catch (err) { console.warn('Thumbnail failed', job.item.id, err); cache.set(job.item.id, ''); } }
    if (cache.get(job.item.id)) job.img.src = cache.get(job.item.id);
  }
  setTimeout(pump, 0);
}

/** Fills an <img> with the picture of an item, now or as soon as it is drawn. */
export function thumbnail(img, item) {
  if (cache.get(item.id)) { img.src = cache.get(item.id); return; }
  if (!init()) return;
  queue.push({ img, item });
  if (!running) { running = true; setTimeout(pump, 0); }
}
export function clearThumbnailQueue() { queue.length = 0; }
