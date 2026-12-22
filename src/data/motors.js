/**
 * Motor catalogue: hundreds of certified motors from ThrustCurve.org plus motors the
 * user imports from RASP .eng files. Units: cm, g, s, N, N·s.
 */
import { THRUSTCURVE_MOTORS } from './motors/thrustcurve.js';

/** Motors imported by the user during this session (RASP .eng files). */
const customMotors = [];

/** Old motor ids used by early RocketForge versions -> [catalogue id, delay]. */
const LEGACY_IDS = {
  'A8-3': ['Estes A8', 3],
  'B6-4': ['Estes B6', 4],
  'C6-5': ['Estes C6', 5],
  'D12-5': ['Estes D12', 5],
  'E12-6': ['Estes E16', 6],
  'F42-8': ['AeroTech F42T/L', 8],
};

const byId = new Map(THRUSTCURVE_MOTORS.map(m => [m.id, m]));

export function allMotors() {
  return customMotors.length ? [...customMotors, ...THRUSTCURVE_MOTORS] : THRUSTCURVE_MOTORS;
}

/** Returns the motor for an id (accepts legacy ids). Falls back to the Estes C6. */
export function getMotor(id) {
  if (byId.has(id)) return byId.get(id);
  if (LEGACY_IDS[id]) return byId.get(LEGACY_IDS[id][0]);
  return byId.get('Estes C6') || THRUSTCURVE_MOTORS[0];
}

/** Converts a legacy motor setting ({ id: 'C6-5' }) to { id, delay }. */
export function normalizeMotorConfig(motor) {
  if (LEGACY_IDS[motor.id]) {
    const [id, delay] = LEGACY_IDS[motor.id];
    return { ...motor, id, delay: motor.delay ?? delay };
  }
  return motor;
}

/** Ejection delays available for a motor (numbers in seconds; 'P' = plugged). */
export function motorDelays(motor) {
  return String(motor.delays || '')
    .split(/[,\s]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => (s.toUpperCase() === 'P' ? 'P' : parseFloat(s)))
    .filter(v => v === 'P' || Number.isFinite(v));
}

/** Short label like "Estes C6 (18 mm, 8.8 N·s)". */
export function motorLabel(m) {
  return `${m.mfr} ${m.name} (${Math.round(m.diameter * 10)} mm, ${m.totalImpulse.toFixed(1)} N·s)`;
}

export const IMPULSE_CLASSES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'];

/** NAR impulse class for a total impulse in N·s. */
export function impulseClassOf(totalImpulse) {
  let lim = 2.5;
  for (const c of IMPULSE_CLASSES) {
    if (totalImpulse <= lim + 1e-9) return c;
    lim *= 2;
  }
  return 'O';
}

/**
 * Parses a RASP .eng motor file (the format used by OpenRocket and ThrustCurve).
 * Returns an array of motors in catalogue format.
 */
export function parseEngFile(text, fileName = 'custom.eng') {
  const lines = text.split(/\r?\n/).map(l => l.replace(/;.*$/, '').trim()).filter(Boolean);
  const motors = [];
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].split(/\s+/);
    if (head.length < 7 || !isNaN(parseFloat(head[0]))) continue;
    const [name, dia, len, delays, prop, total, mfr] = head;
    const curve = [[0, 0]];
    let j = i + 1;
    for (; j < lines.length; j++) {
      const nums = lines[j].split(/\s+/).map(Number);
      if (nums.length < 2 || nums.some(n => !Number.isFinite(n))) break;
      curve.push([nums[0], nums[1]]);
    }
    i = j - 1;
    if (curve.length < 3) continue;
    if (curve[curve.length - 1][1] !== 0) curve.push([curve[curve.length - 1][0] + 0.01, 0]);
    let impulse = 0;
    for (let k = 1; k < curve.length; k++) impulse += (curve[k][0] - curve[k - 1][0]) * (curve[k][1] + curve[k - 1][1]) / 2;
    const burnTime = curve[curve.length - 1][0];
    const m = {
      id: `Custom ${mfr} ${name}`,
      manufacturer: mfr, mfr, name, designation: name,
      impulseClass: impulseClassOf(impulse), type: 'custom',
      diameter: parseFloat(dia) / 10, length: parseFloat(len) / 10,
      totalMass: parseFloat(total) * 1000, propMass: parseFloat(prop) * 1000,
      delays: delays.replace(/-/g, ','),
      burnTime, totalImpulse: +impulse.toFixed(2), avgThrust: +(impulse / Math.max(0.01, burnTime)).toFixed(2),
      maxThrust: Math.max(...curve.map(c => c[1])), propellant: '', curve, source: fileName,
    };
    motors.push(m);
  }
  return motors;
}

/** Adds motors to the catalogue (replacing any with the same id). */
export function addCustomMotors(motors) {
  for (const m of motors) {
    const i = customMotors.findIndex(c => c.id === m.id);
    if (i >= 0) customMotors.splice(i, 1);
    customMotors.unshift(m);
    byId.set(m.id, m);
  }
}

export function getCustomMotors() {
  return customMotors;
}
