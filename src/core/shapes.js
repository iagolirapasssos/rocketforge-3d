/**
 * Shape helpers shared by the 3D model, the 2D blueprint and the exporters.
 */

/**
 * Profile of a body of revolution, OpenRocket shapes.
 * Returns the radius at distance x from the pointed end of a shape of length L and base radius R.
 * @param {string} shape conical | ogive | ellipsoid | power | parabolic | haack | vonkarman
 * @param {number} p shape parameter: ogive 0..1 (1 = tangent), power 0..1 (exponent),
 *   parabolic 0..1 (1 = full parabola), haack 0..1/3 (0 = Von Karman, 1/3 = LV-Haack)
 */
export function shapeRadius(shape, x, L, R, p = defaultShapeParameter(shape)) {
  if (L <= 0) return R;
  const u = Math.min(1, Math.max(0, x / L));
  switch (shape) {
    case 'ellipsoid': return R * Math.sqrt(Math.max(0, 2 * u - u * u));
    case 'power': return R * Math.pow(u, Math.max(0.001, p));
    case 'parabolic': {
      const k = Math.min(1, Math.max(0, p));
      return R * (2 * u - k * u * u) / (2 - k);
    }
    case 'vonkarman':
    case 'haack': {
      const th = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * u)));
      const c = shape === 'vonkarman' ? 0 : p;
      return (R / Math.sqrt(Math.PI)) * Math.sqrt(Math.max(0, th - Math.sin(2 * th) / 2 + c * Math.pow(Math.sin(th), 3)));
    }
    case 'ogive': {
      // Secant ogive: p = 1 is tangent, smaller values approach a cone.
      if (p < 0.001) return R * u;
      const xx = u * L;
      const rho = Math.sqrt((L * L + R * R) * (Math.pow((2 - p) * L, 2) + Math.pow(p * R, 2)) / (4 * Math.pow(p * R, 2)));
      const Lo = L / p;
      const y0 = Math.sqrt(Math.max(0, rho * rho - Lo * Lo));
      return Math.max(0, Math.sqrt(Math.max(0, rho * rho - Math.pow(Lo - xx, 2))) - y0);
    }
    default: return R * u; // conical
  }
}

/** Default shape parameter of each profile (as in OpenRocket). */
export function defaultShapeParameter(shape) {
  return { ogive: 1, power: 0.5, parabolic: 1, haack: 0 }[shape] ?? 0;
}

/**
 * Radius of a nose cone at fraction t (0 = tip, 1 = base) of its length.
 * @param {string} profile see shapeRadius
 */
export function noseRadiusAt(profile, t, R, L, p) {
  return shapeRadius(profile, t * L, L, R, p ?? defaultShapeParameter(profile));
}

/** Radius of a transition at fraction t (0 = fore, 1 = aft), measured from its narrow end like OpenRocket. */
export function transitionRadiusAt(shape, t, r1, r2, p) {
  const param = p ?? defaultShapeParameter(shape);
  if (r2 >= r1) return r1 + shapeRadius(shape, t, 1, r2 - r1, param);
  return r2 + shapeRadius(shape, 1 - t, 1, r1 - r2, param);
}

/**
 * Root lines of molded fins (fin.molded): the skin of the body under the root, as points
 * [x along the root, y <= 0 below the widest radius] from front to back. They follow from the rocket,
 * so layoutRocket() works them out again each time and nothing is saved with the design.
 */
const rootLines = new WeakMap();
export function setRootLine(fin, line) { if (line?.length) rootLines.set(fin, line); else rootLines.delete(fin); }
export const rootLineOf = (fin) => (fin.molded ? rootLines.get(fin) : null) || null;

/** Closes a fin whose root sits at y = 0 with the curve of the body under it. */
export function moldOutline(points, line) { return line?.length ? [...points, ...[...line].reverse()] : points; }

/** Outline points of a fin set: [[x along root chord, y span], ...] in cm. */
export function finOutline(fin) { return moldOutline(freeOutline(fin), rootLineOf(fin)); }

/** The part of the outline the user draws: from the front of the root to its back. */
export function freeOutline(fin) {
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
