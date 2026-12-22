/**
 * Thrust of a solid motor at time t (linear interpolation of the certified thrust curve).
 */
import { getMotor } from '../data/motors.js';

export function interpolateThrust(motorId, t) {
  const m = getMotor(motorId);
  if (!m || t < 0 || t > m.burnTime) return 0;
  const c = m.curve;
  for (let i = 0; i < c.length - 1; i++) {
    if (t >= c[i][0] && t <= c[i + 1][0]) {
      const span = c[i + 1][0] - c[i][0];
      const frac = span > 0 ? (t - c[i][0]) / span : 0;
      return c[i][1] + frac * (c[i + 1][1] - c[i][1]);
    }
  }
  return 0;
}

/** Propellant burned (0..1) at time t, proportional to the impulse delivered so far. */
export function burnedFraction(motorId, t) {
  const m = getMotor(motorId);
  if (!m || t <= 0) return 0;
  if (t >= m.burnTime) return 1;
  const c = m.curve;
  let done = 0, total = 0;
  for (let i = 1; i < c.length; i++) {
    const dt = c[i][0] - c[i - 1][0];
    const area = dt * (c[i][1] + c[i - 1][1]) / 2;
    total += area;
    if (c[i][0] <= t) done += area;
    else if (c[i - 1][0] < t) {
      const f = interpolateThrust(motorId, t);
      done += (t - c[i - 1][0]) * (f + c[i - 1][1]) / 2;
    }
  }
  return total > 0 ? Math.min(1, done / total) : Math.min(1, t / m.burnTime);
}
