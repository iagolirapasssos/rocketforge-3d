/**
 * Shape helpers shared by the 3D model, the 2D blueprint and the exporters.
 */

/**
 * Radius of a nose cone at fraction t (0 = tip, 1 = base) of its length.
 * @param {string} profile conical | ogive | ellipsoid | parabolic | vonkarman
 * @param {number} t 0..1
 * @param {number} R base radius
 * @param {number} L length (same unit as R)
 */
export function noseRadiusAt(profile, t, R, L) {
  const x = t * L;
  switch (profile) {
    case 'ellipsoid': return R * Math.sqrt(Math.max(0, 2 * t - t * t));
    case 'parabolic': return R * (2 * t - t * t);
    case 'vonkarman':
    case 'haack': {
      const th = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * t)));
      return (R / Math.sqrt(Math.PI)) * Math.sqrt(Math.max(0, th - Math.sin(2 * th) / 2));
    }
    case 'ogive': {
      const rho = (R * R + L * L) / (2 * R);
      return Math.sqrt(Math.max(0, rho * rho - Math.pow(L - x, 2))) + R - rho;
    }
    default: return R * t; // conical
  }
}

/** Radius of a transition at fraction t (0 = fore, 1 = aft). */
export function transitionRadiusAt(shape, t, r1, r2) {
  if (shape === 'ogive') {
    // Smooth S-curve between the two radii.
    const s = t * t * (3 - 2 * t);
    return r1 + (r2 - r1) * s;
  }
  if (shape === 'parabolic') return r1 + (r2 - r1) * (2 * t - t * t);
  return r1 + (r2 - r1) * t;
}

/** Outline points of a fin set: [[x along root chord, y span], ...] in cm. */
export function finOutline(fin) {
  if (fin.mode === 'freeform' && fin.points && fin.points.length >= 3) return fin.points;
  if (fin.mode === 'elliptical') {
    const pts = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (i / n);
      pts.push([+(fin.rootChord / 2 - Math.cos(a) * fin.rootChord / 2).toFixed(3), +(Math.sin(a) * fin.span).toFixed(3)]);
    }
    pts[pts.length - 1][1] = 0;
    return pts;
  }
  const Cr = fin.rootChord, Ct = fin.tipChord, S = fin.span, Xr = fin.sweep;
  return [[0, 0], [Xr, S], [Xr + Ct, S], [Cr, 0]];
}
