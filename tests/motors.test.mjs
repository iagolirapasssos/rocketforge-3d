// Motor catalogue (ThrustCurve.org data) and RASP .eng import.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allMotors, getMotor, normalizeMotorConfig, impulseClassOf, parseEngFile, addCustomMotors, motorDelays } from '../src/data/motors.js';
import { interpolateThrust, burnedFraction } from '../src/physics/motor-thrust.js';

test('the catalogue has hundreds of motors with valid thrust curves', () => {
  const list = allMotors();
  assert.ok(list.length >= 700, `${list.length} motors`);
  assert.equal(new Set(list.map(m => m.id)).size, list.length);
  for (const m of list) {
    assert.ok(m.curve.length >= 2, m.id);
    assert.ok(m.totalImpulse > 0 && m.burnTime > 0 && m.diameter > 0 && m.totalMass > 0, m.id);
    assert.ok(m.curve.every(([t, f]) => t >= 0 && f >= 0), m.id);
  }
  const classes = new Set(list.map(m => m.impulseClass));
  for (const c of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) assert.ok(classes.has(c), c);
});

test('motor ids from older projects still load', () => {
  assert.equal(normalizeMotorConfig({ id: 'C6-5' }).id, 'Estes C6');
  assert.equal(normalizeMotorConfig({ id: 'F42-8' }).id, 'AeroTech F42T/L');
  assert.equal(getMotor('does not exist').id, 'Estes C6');
});

test('impulse classes follow the NAR doubling rule', () => {
  assert.equal(impulseClassOf(2.4), 'A');
  assert.equal(impulseClassOf(5), 'B');
  assert.equal(impulseClassOf(9), 'C');
  assert.equal(impulseClassOf(40), 'E');
  assert.equal(impulseClassOf(300), 'H');
});

test('thrust interpolation integrates to the total impulse', () => {
  const m = getMotor('Estes C6');
  let impulse = 0;
  const dt = 0.0005;
  for (let t = 0; t < m.burnTime + 0.1; t += dt) impulse += interpolateThrust(m.id, t) * dt;
  assert.ok(Math.abs(impulse - m.totalImpulse) / m.totalImpulse < 0.03, `${impulse} vs ${m.totalImpulse}`);
  assert.equal(burnedFraction(m.id, 0), 0);
  assert.ok(Math.abs(burnedFraction(m.id, m.burnTime + 1) - 1) < 1e-6);
});

test('RASP .eng files are imported', () => {
  const eng = `; test motor
X10 24 70 3-5-7 0.012 0.040 TestCo
0.0 0.0
0.1 20.0
0.5 10.0
0.9 0.0
;`;
  const [m] = parseEngFile(eng, 'test.eng');
  assert.equal(m.name, 'X10');
  assert.equal(m.diameter, 2.4);
  assert.equal(m.length, 7);
  assert.equal(m.totalMass, 40);
  assert.ok(Math.abs(m.totalImpulse - 9) < 0.01, String(m.totalImpulse));
  assert.equal(m.impulseClass, 'C');
  addCustomMotors([m]);
  assert.equal(getMotor(m.id).name, 'X10');
  assert.deepEqual(motorDelays(m).filter(d => d !== 'P'), [3, 5, 7]);
});
