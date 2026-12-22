/**
 * Interpolação da curva de empuxo de motores sólidos.
 */
import { MOTORS } from '../data/motors.js';

export function interpolateThrust(motorId, t) {
  const m = MOTORS[motorId];
  if (!m || t < 0 || t > m.burnTime) return 0;
  const c = m.curve;
  for (let i = 0; i < c.length - 1; i++) {
    if (t >= c[i][0] && t <= c[i + 1][0]) {
      const frac = (t - c[i][0]) / (c[i + 1][0] - c[i][0]);
      return c[i][1] + frac * (c[i + 1][1] - c[i][1]);
    }
  }
  return 0;
}
