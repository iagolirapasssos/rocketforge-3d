/**
 * Zero-angle drag coefficient, following the method in OpenRocket's technical documentation
 * (S. Niskanen, 2013, chapter 3.4): skin friction with roughness limits, nose and transition
 * pressure drag (with the NASA TR-R-100 experimental data for shapes at fineness 3), fin leading
 * and trailing edge drag, tube fins, launch lugs, rail buttons and base drag.
 *
 * Units: lengths in cm, areas in cm² (only ratios to the reference area matter), roughness in m.
 */

const GAMMA = 1.4;
const sq = (x) => x * x;

/** Piecewise linear curve through points [[x, y], ...]; clamped at both ends. */
export function linearCurve(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0]);
  const f = (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
        return x2 === x1 ? y2 : y1 + (x - x1) / (x2 - x1) * (y2 - y1);
      }
    }
    return pts[pts.length - 1][1];
  };
  f.points = pts;
  return f;
}

/** Stagnation pressure drag coefficient of a blunt face. */
export function stagnationCd(M) {
  const p = M <= 1 ? 1 + sq(M) / 4 + sq(sq(M)) / 40 : 1.84 - 0.76 / sq(M) + 0.166 / sq(sq(M)) + 0.035 / sq(M * M * M);
  return 0.85 * p;
}

/** Base drag coefficient. */
export function baseCd(M) {
  return M <= 1 ? 0.12 + 0.13 * M * M : 0.25 / M;
}

/* Measured pressure drag of nose shapes at fineness ratio 3 (NASA TR-R-100, page 16): [Mach, Cd]. */
const zip = (xs, ys) => xs.map((x, i) => [x, ys[i]]);
const SHAPE_DATA = {
  ellipsoid: zip([1.2, 1.25, 1.3, 1.4, 1.6, 2.0, 2.4], [0.110, 0.128, 0.140, 0.148, 0.152, 0.159, 0.162]),
  x14: zip([1.2, 1.3, 1.4, 1.6, 1.8, 2.2, 2.6, 3.0, 3.6], [0.140, 0.156, 0.169, 0.192, 0.206, 0.227, 0.241, 0.249, 0.252]),
  x12: zip([0.925, 0.95, 1.0, 1.05, 1.1, 1.2, 1.3, 1.7, 2.0], [0, 0.014, 0.050, 0.060, 0.059, 0.081, 0.084, 0.085, 0.078]),
  x34: zip([0.8, 0.9, 1.0, 1.06, 1.2, 1.4, 1.6, 2.0, 2.8, 3.4], [0, 0.015, 0.078, 0.121, 0.110, 0.098, 0.090, 0.084, 0.078, 0.074]),
  vonkarman: zip([0.9, 0.95, 1.0, 1.05, 1.1, 1.2, 1.4, 1.6, 2.0, 3.0], [0, 0.010, 0.027, 0.055, 0.070, 0.081, 0.095, 0.097, 0.091, 0.083]),
  lvhaack: zip([0.9, 0.95, 1.0, 1.05, 1.1, 1.2, 1.4, 1.6, 2.0], [0, 0.010, 0.024, 0.066, 0.084, 0.100, 0.114, 0.117, 0.113]),
  parabolic: zip([0.95, 0.975, 1.0, 1.05, 1.1, 1.2, 1.4, 1.7], [0, 0.016, 0.041, 0.092, 0.109, 0.119, 0.113, 0.108]),
  parabolic12: zip([0.8, 0.9, 0.95, 1.0, 1.05, 1.1, 1.3, 1.5, 1.8], [0, 0.016, 0.042, 0.100, 0.126, 0.125, 0.100, 0.090, 0.088]),
  parabolic34: zip([0.9, 0.95, 1.0, 1.05, 1.1, 1.2, 1.4, 1.7], [0, 0.023, 0.073, 0.098, 0.107, 0.106, 0.089, 0.082]),
};
const BLUNT = (() => { const p = []; for (let m = 0; m < 3; m += 0.05) p.push([m, stagnationCd(m)]); return p; })();

/**
 * Wave drag of a cone/ogive from Mach 1 up (a cubic between Mach 1 and 1.3, the slender-body
 * formula above). `sinphi` is the sine of the cone half angle.
 */
function ogivePoints(param, sinphi) {
  const v1 = sinphi, v2 = 2.1 * sq(sinphi) + 0.6019 * sinphi;
  const d1 = 4 / (GAMMA + 1) * (1 - 0.5 * v1), d2 = -1.1341 * sinphi;
  // Cubic Hermite on [1, 1.3]
  const h = 0.3;
  const hermite = (m) => {
    const s = (m - 1) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v1 + (s3 - 2 * s2 + s) * h * d1 + (-2 * s3 + 3 * s2) * v2 + (s3 - s2) * h * d2;
  };
  const mul = 0.72 * sq(param - 0.5) + 0.82;
  const pts = [];
  for (let m = 1; m < 1.3001; m += 0.02) pts.push([m, mul * hermite(m)]);
  for (let m = 1.32; m < 4; m += 0.02) pts.push([m, mul * (2.1 * sq(sinphi) + 0.5 * sinphi / Math.sqrt(m * m - 1))]);
  return pts;
}

/**
 * Pressure drag coefficient (per unit frontal area) as a function of Mach for a nose cone or an
 * expanding transition of the given shape, shape parameter, fineness (length / diameter change)
 * and joint angle sine at the aft end.
 */
export function noseDragCurve(shape, param, fineness, sinJoint) {
  const cone = 1 / Math.sqrt(1 + 4 * sq(fineness));
  let direct = null, a = null, b = null, p = 0;
  switch (shape) {
    case 'conical': direct = ogivePoints(0, sinJoint); break;
    case 'ogive': direct = ogivePoints(param, cone); break;
    case 'ellipsoid': a = SHAPE_DATA.ellipsoid; break;
    case 'power':
      if (param <= 0.25) { a = BLUNT; b = SHAPE_DATA.x14; p = param * 4; }
      else if (param <= 0.5) { a = SHAPE_DATA.x14; b = SHAPE_DATA.x12; p = (param - 0.25) * 4; }
      else if (param <= 0.75) { a = SHAPE_DATA.x12; b = SHAPE_DATA.x34; p = (param - 0.5) * 4; }
      else { a = SHAPE_DATA.x34; b = ogivePoints(0, cone); p = (param - 0.75) * 4; }
      break;
    case 'parabolic':
      if (param <= 0.5) { a = ogivePoints(0, cone); b = SHAPE_DATA.parabolic12; p = param * 2; }
      else if (param <= 0.75) { a = SHAPE_DATA.parabolic12; b = SHAPE_DATA.parabolic34; p = (param - 0.5) * 4; }
      else { a = SHAPE_DATA.parabolic34; b = SHAPE_DATA.parabolic; p = (param - 0.75) * 4; }
      break;
    case 'haack':
    case 'vonkarman':
      a = SHAPE_DATA.vonkarman; b = SHAPE_DATA.lvhaack; p = Math.min(1, (param || 0) * 3); break;
    default: direct = ogivePoints(0, sinJoint);
  }
  let pts;
  if (direct) pts = direct;
  else {
    if (b) {
      const fa = linearCurve(a), fb = linearCurve(b);
      const xs = [...new Set([...a.map(q => q[0]), ...b.map(q => q[0])])];
      a = xs.map(m => [m, p * fb(m) + (1 - p) * fa(m)]);
    }
    // Scale from fineness 3 to the actual fineness.
    const fa = linearCurve(a), blunt = linearCurve(BLUNT);
    const k = Math.log(fineness + 1) / Math.log(4);
    pts = a.map(([m]) => { const st = blunt(m); return [m, st * Math.pow(Math.max(0, fa(m)) / st, k)]; });
  }
  // Subsonic part: Cd = a·M^b + Cd(M=0), when the curve starts above zero.
  const curve = linearCurve(pts);
  const min = curve.points[0][0], minValue = curve(min);
  if (minValue >= 0.001) {
    const cd0 = 0.8 * sq(sinJoint);
    const deriv = (curve(min + 0.01) - minValue) / 0.01;
    if (!(cd0 >= minValue - 0.01 || deriv <= 0.01)) {
      const bb = min * deriv / (minValue - cd0);
      const aa = (minValue - cd0) / Math.pow(min, bb);
      for (let m = 0; m < min; m += 0.05) pts.push([m, aa * Math.pow(m, bb) + cd0]);
      return linearCurve(pts);
    }
  }
  return curve;
}

/**
 * Skin friction coefficient with compressibility correction (no roughness). The air is turbulent from
 * the start, unless the surface is `mirror` smooth: then it begins laminar and trips at Re 5.39e5
 * (equations 3.77 to 3.80 of the OpenRocket documentation).
 */
function frictionCf(Re, M, mirror = false) {
  const turbulent = 1 / sq(1.5 * Math.log(Math.max(Re, 1e4)) - 5.6);
  let cf = mirror
    ? (Re < 1e4 ? 1.33e-2 : Re < 5.39e5 ? 1.328 / Math.sqrt(Re) : turbulent - 1700 / Re)
    : (Re < 1e4 ? 1.48e-2 : turbulent);
  const c1 = M < 1.1 ? 1 - 0.1 * M * M : 1;
  const c2 = M > 0.9 ? 1 / Math.pow(1 + 0.15 * M * M, 0.58) : 1;
  if (M < 0.9) cf *= c1;
  else if (M < 1.1) cf *= c2 * (M - 0.9) / 0.2 + c1 * (1.1 - M) / 0.2;
  else cf *= c2;
  return cf;
}

function roughnessCorrection(M) {
  if (M < 0.9) return 1 - 0.1 * M * M;
  if (M > 1.1) return 1 / (1 + 0.18 * M * M);
  const c1 = 1 - 0.1 * 0.81, c2 = 1 / (1 + 0.18 * 1.21);
  return c2 * (M - 0.9) / 0.2 + c1 * (1.1 - M) / 0.2;
}

/* Rail button drag coefficient against local Mach number. */
const BUTTON_CD = linearCurve(zip([0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1.0, 1.6, 2.0, 2.8, 100], [1.2, 1.22, 1.25, 1.3, 1.4, 1.5, 1.6, 2.1, 1.5, 1.45, 1.33, 1.33]));

/**
 * Drag coefficient (reference area model.Aref) at speed v (m/s), Mach M, kinematic viscosity
 * nu (m²/s). `thrustingArea` (cm²) is the nozzle exit area of firing motors on the main body.
 * Returns { friction, pressure, base, override, total }.
 */
export function evaluateDrag(model, v, M, nu = 1.5e-5, thrustingArea = 0) {
  const Aref = model.Aref;
  const Lm = Math.max(0.01, model.length / 100);
  const Re = Math.max(1, v * Lm / nu);
  const cf = frictionCf(Re, M), cfMirror = frictionCf(Re, M, true);
  const rc = roughnessCorrection(M);
  // Fins are short: on a mirror finish the air over them stays laminar by their own chord.
  const cfFor = (rough, chord = 0) => (rough > 0
    ? Math.max(cf, 0.032 * Math.pow(rough / Lm, 0.2) * rc)
    : chord > 0 ? frictionCf(Math.max(1, (v * chord) / 100 / nu), M, true) : cfMirror);
  const stag = stagnationCd(M), base = baseCd(M);

  let bodyFriction = 0, otherFriction = 0, pressure = 0, baseDrag = 0;
  for (const b of model.bodies) {
    bodyFriction += b.count * cfFor(b.rough) * b.wet / Aref;
    if (b.noseCurve) pressure += b.count * b.noseCurve(M) * b.frontal / Aref;
    else if (b.boattail) pressure += b.count * base * b.frontal * b.boattail / Aref;
    if (b.disk > 0) pressure += b.count * stag * b.disk / Aref;
    if (b.baseArea > 0) {
      let area = b.baseArea;
      if (b.terminal && b.main) area = Math.max(0, area - thrustingArea / b.count);
      baseDrag += b.count * base * area / Aref;
    }
  }
  bodyFriction *= model.bodyCorrection;

  for (const f of model.fins) {
    otherFriction += f.count * cfFor(f.rough, f.mac) * (1 + 2 * f.thickness / Math.max(1e-6, f.mac)) * 2 * f.area / Aref;
    let le;
    if (f.cross === 'square') le = stag;
    else if (M < 0.9) le = Math.pow(1 - M * M, -0.417) - 1;
    else if (M < 1) le = 1 - 1.785 * (M - 0.9);
    else le = 1.214 - 0.502 / sq(M) + 0.1095 / sq(sq(M));
    pressure += f.count * le * f.cosLead2 * f.span * f.thickness / Aref;
    const te = f.cross === 'square' ? base : f.cross === 'rounded' ? base / 2 : 0;
    baseDrag += f.count * te * (f.span + (f.depth || 0)) * f.thickness / Aref;
  }

  // Tubes (tube fins, launch lugs): internal flow loss plus the tube's front and back faces.
  const tubeCd = (t) => {
    const d = 2 * t.ri;
    let flow = 0;
    if (t.ri > 0 && v > 0) {
      const ReD = v * (d / 100) / nu;
      const arg = Math.min((t.rough * 100) / (3.7 * d) + 5.74 / Math.pow(ReD, 0.9), 0.5);
      flow = 0.25 / sq(Math.log10(arg)) * t.L / d;
    }
    return (flow * Math.PI * t.ri * t.ri + 0.7 * (stag + base) * Math.PI * (t.ro * t.ro - t.ri * t.ri)) / Aref;
  };
  for (const t of model.tubeFins) {
    otherFriction += t.count * cfFor(t.rough) * t.wet / Aref;
    pressure += t.count * (tubeCd(t) + (stag + base) * t.interstice / Aref);
  }
  for (const l of model.lugs) pressure += l.count * tubeCd(l);

  for (const rb of model.buttons) {
    if (M <= 1e-6) continue;
    const xm = Math.max(0.01, rb.x / 100);
    const rex = v * xm / nu;
    const del = rex > 0 ? 0.37 * xm / Math.pow(rex, 0.2) * 100 : 0;
    const h = rb.height;
    const mLocal = h > del ? (h - 0.5 * del) * M / h : (del > 0 ? (h / 2) / del * M : M);
    const cd = BUTTON_CD(mLocal) * sq(mLocal) / sq(M);
    pressure += rb.count * cd * stag * rb.refArea / Aref;
  }

  const override = model.overrideCd || 0;
  const total = bodyFriction + otherFriction + pressure + baseDrag + override + (model.extraCd || 0);
  return { friction: bodyFriction + otherFriction, pressure: pressure + (model.extraCd || 0), base: baseDrag, override, total };
}
