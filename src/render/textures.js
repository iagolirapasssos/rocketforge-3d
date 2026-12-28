/**
 * Realistic procedural textures for each material, drawn once on canvases and cached:
 *   - color map (grayscale or natural color detail, tinted by the component color)
 *   - bump map (surface relief) and roughness map
 * `tileCm` tells how many centimeters one texture tile covers on the real part, so a
 * kraft tube or a balsa fin looks right at any size.
 */

const SIZE = 512;
const cache = new Map();

/** Deterministic pseudo-random numbers so textures look the same on every load. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas() {
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  return [c, c.getContext('2d')];
}

/** Smooth value noise in 0..1 sampled on a wrapping grid (tileable). */
export function noiseField(rand, cells) {
  const g = Array.from({ length: cells * cells }, () => rand());
  const at = (x, y) => g[((y % cells + cells) % cells) * cells + ((x % cells + cells) % cells)];
  return (u, v) => {
    const x = u * cells, y = v * cells;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}

/** Paints a grayscale image from a function f(u, v) -> 0..1 (u across, v along the rocket). */
function paintGray(ctx, f) {
  const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const val = Math.max(0, Math.min(255, Math.round(f(x / SIZE, y / SIZE) * 255)));
      const i = (y * SIZE + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Paints an RGB image from f(u, v) -> [r, g, b] (0..1). */
function paintRGB(ctx, f) {
  const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b] = f(x / SIZE, y / SIZE);
      const i = (y * SIZE + x) * 4;
      img.data[i] = Math.round(Math.max(0, Math.min(1, r)) * 255);
      img.data[i + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
      img.data[i + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Recipes: color(u,v) returns the albedo (multiplied by the component color unless natural),
 * height(u,v) the relief, rough(u,v) the roughness.
 */
const RECIPES = {
  // Spiral-wound kraft paper tube: fibers + the diagonal seam of the winding
  kraft: (r) => {
    const n1 = noiseField(r, 64), n2 = noiseField(r, 8);
    const fiber = (u, v) => 0.55 * n1(u * 3, v * 0.6) + 0.45 * n1(u * 7, v * 1.4);
    const seam = (u, v) => { const d = ((u + v * 0.35) % 0.5 + 0.5) % 0.5; return d < 0.004 ? 1 : 0; };
    return {
      natural: true, tileCm: 12,
      color: (u, v) => { const k = 0.72 + 0.18 * fiber(u, v) + 0.08 * n2(u, v) - 0.25 * seam(u, v); return [0.76 * k + 0.08, 0.6 * k + 0.05, 0.42 * k]; },
      height: (u, v) => 0.5 + 0.3 * fiber(u, v) - 0.45 * seam(u, v),
      rough: () => 0.88,
    };
  },
  // Balsa: long straight grain with light/dark streaks
  balsa: (r) => {
    const n = noiseField(r, 32);
    const grain = (u, v) => 0.5 + 0.5 * Math.sin((u * 90 + n(u * 2, v * 0.3) * 6) * Math.PI);
    return {
      natural: true, tileCm: 10,
      color: (u, v) => { const k = 0.85 + 0.1 * grain(u, v) + 0.05 * n(u * 8, v); return [0.93 * k, 0.84 * k, 0.66 * k]; },
      height: (u, v) => 0.5 + 0.2 * grain(u, v),
      rough: () => 0.8,
    };
  },
  // Plywood: wavy rings
  plywood: (r) => {
    const n = noiseField(r, 16);
    const ring = (u, v) => 0.5 + 0.5 * Math.sin((u * 26 + n(u, v * 0.5) * 4) * Math.PI * 2);
    return {
      natural: true, tileCm: 15,
      color: (u, v) => { const k = 0.78 + 0.16 * ring(u, v); return [0.86 * k, 0.68 * k, 0.45 * k]; },
      height: (u, v) => 0.5 + 0.15 * ring(u, v),
      rough: () => 0.75,
    };
  },
  // Carbon fiber 2x2 twill weave
  carbon: () => {
    const cells = 16;
    const weave = (u, v) => {
      const x = Math.floor(u * cells), y = Math.floor(v * cells);
      const fx = u * cells - x, fy = v * cells - y;
      const horizontal = ((x + y) >> 1) % 2 === 0;
      const t = horizontal ? fx : fy;
      return { horizontal, shade: 0.35 + 0.65 * Math.sin(t * Math.PI) };
    };
    return {
      natural: true, tileCm: 4,
      color: (u, v) => { const w = weave(u, v); const k = 0.08 + 0.14 * w.shade * (w.horizontal ? 1 : 0.7); return [k, k * 1.05, k * 1.15]; },
      height: (u, v) => 0.4 + 0.4 * weave(u, v).shade,
      rough: (u, v) => 0.28 + 0.12 * (1 - weave(u, v).shade),
    };
  },
  // Fiberglass: faint plain weave under resin
  fiberglass: (r) => {
    const n = noiseField(r, 32);
    const cells = 40;
    const weave = (u, v) => 0.5 + 0.25 * Math.sin(u * cells * Math.PI * 2) * Math.sin(v * cells * Math.PI * 2);
    return {
      tileCm: 6,
      color: (u, v) => { const k = 0.9 + 0.06 * weave(u, v) + 0.04 * n(u, v); return [k, k, k]; },
      height: (u, v) => 0.5 + 0.12 * weave(u, v),
      rough: () => 0.35,
    };
  },
  // Brushed aluminum: fine streaks along the rocket
  aluminum: (r) => {
    const lines = Array.from({ length: SIZE }, () => r());
    return {
      natural: true, tileCm: 8,
      color: (u) => { const k = 0.72 + 0.16 * lines[Math.floor(u * SIZE) % SIZE]; return [k, k * 1.01, k * 1.03]; },
      height: (u) => 0.5 + 0.1 * lines[Math.floor(u * SIZE) % SIZE],
      rough: (u) => 0.22 + 0.16 * lines[Math.floor(u * SIZE) % SIZE],
    };
  },
  // 3D printed plastic: visible layer lines across the rocket axis
  printed: (r) => {
    const n = noiseField(r, 32);
    const layers = 120;
    const layer = (u, v) => 0.5 + 0.5 * Math.cos(v * layers * Math.PI * 2);
    return {
      tileCm: 2.4,
      color: (u, v) => { const k = 0.86 + 0.1 * layer(u, v) + 0.04 * n(u * 4, v); return [k, k, k]; },
      height: (u, v) => 0.3 + 0.5 * layer(u, v),
      rough: (u, v) => 0.5 + 0.15 * (1 - layer(u, v)),
    };
  },
  // Painted surface: subtle orange peel
  paint: (r) => {
    const n = noiseField(r, 48);
    return {
      tileCm: 5,
      color: (u, v) => { const k = 0.96 + 0.04 * n(u, v); return [k, k, k]; },
      height: (u, v) => 0.5 + 0.25 * n(u, v) + 0.1 * n(u * 3, v * 3),
      rough: () => 0.4,
    };
  },
  // Matte paint / primer: grainy
  matte: (r) => {
    const n = noiseField(r, 128);
    return {
      tileCm: 4,
      color: (u, v) => { const k = 0.93 + 0.07 * n(u, v); return [k, k, k]; },
      height: (u, v) => 0.5 + 0.3 * n(u, v),
      rough: () => 0.85,
    };
  },
};

/** Material key -> texture recipe. */
const MATERIAL_RECIPE = {
  kraft: 'kraft', balsa: 'balsa', plywood: 'plywood', carbon: 'carbon', fiberglass: 'fiberglass',
  aluminum: 'aluminum', pla: 'printed', abs: 'printed', glossy: 'paint', pvc: 'paint', matte: 'matte',
};

/**
 * Returns { map, bumpMap, roughnessMap, natural, tileCm } for a material, or null (e.g. clear PET).
 * The textures are shared; clone them before changing repeat.
 */
export function getMaterialTextures(matKey) {
  const recipeKey = MATERIAL_RECIPE[matKey];
  if (!recipeKey) return null;
  if (cache.has(recipeKey)) return cache.get(recipeKey);
  const recipe = RECIPES[recipeKey](rng(recipeKey.length * 7919 + 17));
  const [cc, cctx] = canvas();
  paintRGB(cctx, recipe.color);
  const [hc, hctx] = canvas();
  paintGray(hctx, recipe.height);
  const [rc, rctx] = canvas();
  paintGray(rctx, recipe.rough);
  const mk = (c, srgb) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (srgb && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  };
  const entry = { map: mk(cc, true), bumpMap: mk(hc), roughnessMap: mk(rc), natural: !!recipe.natural, tileCm: recipe.tileCm };
  cache.set(recipeKey, entry);
  return entry;
}

/** Clones a texture with a repeat so that one tile covers tileCm on a part of the given size. */
export function sizedTexture(tex, repeatU, repeatV) {
  if (!tex) return null;
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(Math.max(0.05, repeatU), Math.max(0.05, repeatV));
  return t;
}
