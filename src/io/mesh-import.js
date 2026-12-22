/**
 * Imports 3D parts made in other programs (STL, OBJ, glTF/GLB) so they can be attached
 * to the rocket as "custom" components. Uses the three.js loaders loaded in index.html.
 *
 * Each imported file becomes an asset in state.assets:
 *   { id, name, format, geometry, size: [x, y, z] (file units), volume (file units³), triangles, data (base64), defaultUnits }
 * The geometry is centered on its bounding box. Rocket axis = Y.
 */
import { state } from '../core/state.js';

const FORMATS = { stl: 'stl', obj: 'obj', glb: 'gltf', gltf: 'gltf' };

export function formatOf(fileName) {
  return FORMATS[(fileName.split('.').pop() || '').toLowerCase()] || null;
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function fromBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/** Merges every mesh of a loaded scene into one non-indexed BufferGeometry (positions + normals). */
function mergeObject(root) {
  const positions = [];
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    g.applyMatrix4(o.matrixWorld);
    positions.push(g.attributes.position.array);
  });
  const total = positions.reduce((n, a) => n + a.length, 0);
  const merged = new Float32Array(total);
  let off = 0;
  for (const a of positions) { merged.set(a, off); off += a.length; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  return geo;
}

function parseGeometry(format, buffer) {
  return new Promise((resolve, reject) => {
    try {
      if (format === 'stl') {
        if (!THREE.STLLoader) throw new Error('STLLoader not loaded');
        const g = new THREE.STLLoader().parse(buffer);
        resolve(g.index ? g.toNonIndexed() : g);
      } else if (format === 'obj') {
        if (!THREE.OBJLoader) throw new Error('OBJLoader not loaded');
        const text = new TextDecoder().decode(buffer);
        resolve(mergeObject(new THREE.OBJLoader().parse(text)));
      } else if (format === 'gltf') {
        if (!THREE.GLTFLoader) throw new Error('GLTFLoader not loaded');
        new THREE.GLTFLoader().parse(buffer, '', gltf => resolve(mergeObject(gltf.scene)), reject);
      } else {
        reject(new Error(`Unsupported format: ${format}`));
      }
    } catch (err) {
      reject(err);
    }
  });
}

/** Signed-tetrahedron volume of a closed triangle mesh (file units³). */
export function meshVolume(positions) {
  let v = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray ? positions.subarray(i, i + 9) : positions.slice(i, i + 9);
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(v);
}

/**
 * Loads a 3D file buffer and registers it as an asset. Returns the asset.
 * @param {ArrayBuffer} buffer
 * @param {string} name file name
 * @param {string} [id] reuse an id (when loading a saved project)
 */
export async function registerMeshAsset(buffer, name, id = null) {
  const format = formatOf(name);
  if (!format) throw new Error('format');
  const geometry = await parseGeometry(format, buffer);
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const center = new THREE.Vector3();
  bb.getCenter(center);
  geometry.translate(-center.x, -center.y, -center.z);
  geometry.computeVertexNormals();
  const size = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z];
  const asset = {
    id: id || `asset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name, format, geometry, size,
    volume: meshVolume(geometry.attributes.position.array),
    triangles: geometry.attributes.position.count / 3,
    // glTF files are in meters, most STL/OBJ files in millimeters.
    defaultUnits: format === 'gltf' ? 'm' : 'mm',
    data: toBase64(buffer),
  };
  state.assets[asset.id] = asset;
  return asset;
}

/** Reads a File from an <input type="file"> and registers it. */
export async function importMeshFile(file) {
  return registerMeshAsset(await file.arrayBuffer(), file.name);
}
