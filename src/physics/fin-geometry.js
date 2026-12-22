/**
 * Geometria das aletas: área, centróide, corda média aerodinâmica (MAC) e CP local.
 */
export function analyzeFinGeometry(fins) {
  let pts;
  if (fins.mode === 'freeform' && fins.points && fins.points.length >= 3) {
    pts = fins.points;
  } else {
    const Cr = fins.rootChord, Ct = fins.tipChord, S = fins.span, Xr = fins.sweep;
    pts = [[0, 0], [Xr, S], [Xr + Ct, S], [Cr, 0]];
  }
  let area2 = 0, cx = 0, cy = 0, maxY = 0, maxX = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const cross = x0 * y1 - x1 * y0;
    area2 += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
    if (y0 > maxY) maxY = y0;
    if (x0 > maxX) maxX = x0;
  }
  const area = Math.abs(area2) * 0.5;
  if (Math.abs(area2) > 1e-6) { cx /= (3 * area2); cy /= (3 * area2); }
  else { cx = maxX * 0.5; cy = maxY * 0.5; }

  const rootChord = Math.max(0.5, Math.abs(pts[pts.length - 1][0] - pts[0][0]));
  const span = Math.max(0.5, maxY);

  const slices = 24;
  let sumC2 = 0, sumC = 0, sumXleC = 0;
  for (let s = 0; s < slices; s++) {
    const y = ((s + 0.5) / slices) * span;
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    if (xs.length >= 2) {
      xs.sort((a, b) => a - b);
      const chord = xs[xs.length - 1] - xs[0];
      if (chord > 0) { sumC += chord; sumC2 += chord * chord; sumXleC += xs[0] * chord; }
    }
  }
  const mac = sumC > 0 ? sumC2 / sumC : (area / span);
  const xLeadMac = sumC > 0 ? sumXleC / sumC : cx - mac * 0.5;
  const xcpLocal = xLeadMac + 0.25 * mac;
  return { pts, area, span, rootChord, mac, cx, cy, xcpLocal, maxX };
}
