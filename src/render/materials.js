/**
 * Materials for the 3D view: realistic PBR materials (see textures.js), decorative
 * paint schemes and the CG / CP label sprites.
 */
import { state } from '../core/state.js';
import { MATERIALS, SURFACE_FINISH } from '../data/materials.js';
import { getMaterialTextures, sizedTexture } from './textures.js';

/** Decorative paint schemes (NASA stripes, V-2 checkers, riveted panels). */
function createProceduralTexture(type, hexColor) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hexColor || '#334155';
  ctx.fillRect(0, 0, 256, 256);

  if (type === 'carbon') {
    ctx.fillStyle = '#0f141e';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#242c3c' : '#131926';
        ctx.fillRect(x, y, 7, 7);
      }
    }
  } else if (type === 'brushed') {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.09)';
      ctx.fillRect(0, Math.random() * 256, 256, 1);
    }
  } else if (type === 'nasa') {
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 36, 256, 30);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(0, 72, 256, 12);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 184, 256, 34);
  } else if (type === 'checkered') {
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = ((x + y) / 32) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(x, y, 32, 32);
      }
    }
  } else if (type === 'rivets') {
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 252, 252);
    for (let x = 16; x < 256; x += 24) {
      for (let y = 16; y < 256; y += 64) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Physically based material for a rocket part.
 * @param {string} partKey component id (for user-uploaded textures)
 * @param {string} matKey key of MATERIALS
 * @param {string} hexColor component color
 * @param {string} texType 'auto' (realistic material) | 'none' (painted) | decorative preset | 'custom'
 * @param {boolean} isCutaway semi-transparent X-ray look
 * @param {{u: number, v: number}|{perMeter: true}} [size] part size in cm (u around, v along) or
 *        perMeter for geometries whose UVs are in meters (fins), so textures keep their real scale.
 */
export function makePBRMaterial(partKey, matKey, hexColor, texType = 'none', isCutaway = false, size = null) {
  const m = MATERIALS[matKey] || MATERIALS.matte;
  const fin = SURFACE_FINISH[state.config.finish] || SURFACE_FINISH.regular;
  const repeatFor = (tileCm) => size?.perMeter ? [100 / tileCm, 100 / tileCm] : size ? [size.u / tileCm, size.v / tileCm] : [2, 2];

  // Which realistic recipe applies: the material itself, a painted surface, or a legacy preset mapped to a material.
  let recipeMat = null;
  if (texType === 'plain') recipeMat = null; // geometry without UVs (imported parts)
  else if (texType === 'auto') recipeMat = matKey;
  else if (texType === 'none') recipeMat = m.transparent ? null : (matKey === 'matte' ? 'matte' : 'glossy');
  else if (texType === 'carbon') recipeMat = 'carbon';
  else if (texType === 'brushed') recipeMat = 'aluminum';

  const opts = {
    color: new THREE.Color(hexColor),
    roughness: Math.min(0.95, (m.roughness + fin.rough) * 0.5),
    metalness: m.metalness,
    clearcoat: fin.clearcoat,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
  };

  if (texType === 'custom' && state.customTextures[partKey]) {
    opts.map = state.customTextures[partKey];
    opts.color = new THREE.Color(0xffffff);
  } else if (['nasa', 'checkered', 'rivets'].includes(texType)) {
    opts.map = createProceduralTexture(texType, hexColor);
    opts.color = new THREE.Color(0xffffff);
    const paint = getMaterialTextures('glossy');
    if (paint) { opts.bumpMap = sizedTexture(paint.bumpMap, ...repeatFor(paint.tileCm)); opts.bumpScale = 0.0006; }
  } else if (recipeMat) {
    const tx = getMaterialTextures(recipeMat);
    if (tx) {
      const [ru, rv] = repeatFor(tx.tileCm);
      opts.map = sizedTexture(tx.map, ru, rv);
      opts.bumpMap = sizedTexture(tx.bumpMap, ru, rv);
      opts.roughnessMap = sizedTexture(tx.roughnessMap, ru, rv);
      opts.bumpScale = recipeMat === 'carbon' ? 0.0004 : recipeMat === 'kraft' || recipeMat === 'balsa' ? 0.0012 : 0.0007;
      opts.roughness = 1.0; // roughnessMap holds the values
      // Natural materials show their own color; the component color only tints them when painted ('none').
      if (tx.natural && texType !== 'none') opts.color = new THREE.Color(0xffffff);
      if (recipeMat === 'aluminum') opts.metalness = 0.9;
      if (recipeMat === 'carbon') { opts.clearcoat = Math.max(opts.clearcoat, 0.8); opts.metalness = 0.25; }
      if (['kraft', 'balsa', 'plywood', 'matte'].includes(recipeMat) && texType === 'auto') opts.clearcoat = 0;
    }
  }

  if (isCutaway) { opts.transparent = true; opts.opacity = 0.22; opts.depthWrite = false; }
  else if (m.transparent) { opts.transparent = true; opts.opacity = m.opacity; }
  return new THREE.MeshPhysicalMaterial(opts);
}

export function createLabelSprite(text, bgColor) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.beginPath(); ctx.arc(32, 32, 20, 0, Math.PI * 2);
  ctx.fillStyle = bgColor; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(32, 32); ctx.arc(32, 32, 16, 0, Math.PI / 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(32, 32); ctx.arc(32, 32, 16, Math.PI, Math.PI * 1.5); ctx.fill();
  ctx.font = 'bold 28px JetBrains Mono, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 62, 42);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  sprite.scale.set(0.14, 0.07, 1);
  return sprite;
}
