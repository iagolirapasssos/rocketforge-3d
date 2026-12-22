/**
 * 2D flight simulation with a 4th-order Runge-Kutta integrator:
 * launch rod, thrust, ISA atmosphere, wind, transonic drag, apogee and recovery.
 * Each sample has a `phase` code: 'water' | 'co2' | 'thrust' | 'coast' | 'chute' | 'landed'.
 */
import { state } from '../core/state.js';
import { getRecovery } from '../core/components.js';
import { getMotor } from '../data/motors.js';
import { getISA } from './atmosphere.js';
import { burnedFraction, interpolateThrust } from './motor-thrust.js';
import { computeRocketPhysics } from './rocket-physics.js';
import { computePETThermodynamics, samplePETAt } from './water-rocket.js';

export function runFlightSimulation(envOverride = null) {
  computeRocketPhysics();
  const isLiquid = state.config.propulsionMode !== 'solid';
  const motor = getMotor(state.config.motor.id);
  const petThermo = isLiquid ? computePETThermodynamics() : null;
  const burnTime = isLiquid ? petThermo.burnTime : motor.burnTime;

  const env = envOverride || state.config.env;
  const chute = getRecovery(state.config) || { enabled: false, diameter: 0, cd: 0, deployMode: 'apogee' };
  const g = 9.80665;
  // Ejection delay of the selected motor ('P' = plugged: no ejection).
  const delayVal = state.config.motor.delay;
  const motorDelay = typeof delayVal === 'number' ? delayVal : Infinity;
  const areaRef = Math.PI * Math.pow((state.aeroMetrics.D / 100) / 2, 2);
  const areaChute = Math.PI * Math.pow((chute.diameter / 100) / 2, 2);
  const rodRad = ((90 - env.elevationAngle) * Math.PI) / 180;

  let rkState = [0, 0.01, 0, 0, rodRad, 0];
  let t = 0;
  let chuteDeployed = false, chuteDeployTime = null;
  let apogeeReached = false, apogeeAlt = 0, apogeeTime = 0;
  let maxVel = 0, maxMach = 0, maxAccG = 0, rodExitVel = 0, leftRod = false;
  const events = { rodExit: null, burnout: burnTime, apogee: null, chute: null };

  const data = [];
  const L_m = state.aeroMetrics.totalLength / 100;

  function getPropState(time) {
    if (isLiquid) {
      const s = samplePETAt(petThermo, time);
      const mass = (state.aeroMetrics.totalMassDry / 1000) + s.waterMassKg;
      const fracSpent = 1 - s.waterFrac;
      const stabCal = state.aeroMetrics.stabilityWet + fracSpent * (state.aeroMetrics.stabilityDry - state.aeroMetrics.stabilityWet);
      return { thrust: s.thrust, mass, stabCal, waterFrac: s.waterFrac };
    } else {
      const thrust = interpolateThrust(state.config.motor.id, time);
      const frac = burnedFraction(state.config.motor.id, time);
      const mass = (state.aeroMetrics.totalMassWet - motor.propMass * frac) / 1000;
      const stabCal = state.aeroMetrics.stabilityWet + frac * (state.aeroMetrics.stabilityDry - state.aeroMetrics.stabilityWet);
      return { thrust, mass, stabCal, waterFrac: 0 };
    }
  }

  function derivatives(s, time, isChuteOpen) {
    const [x, y, vx, vy, theta, omega] = s;
    const isa = getISA(y);
    const rho = env.vacuum ? 0 : isa.rho;
    const prop = getPropState(time);
    const mass = prop.mass, thrust = prop.thrust;

    const windX = env.vacuum ? 0 : env.windSpeed * Math.min(1.4, 0.7 + 0.3 * Math.log10(Math.max(1, y) + 1));
    const vRelX = vx - windX, vRelY = vy;
    const vRel = Math.hypot(vRelX, vRelY);
    const mach = vRel / isa.speedOfSound;

    let cd = state.aeroMetrics.cdBase;
    if (mach > 0.8 && mach < 1.2) cd += 0.36 * Math.sin(((mach - 0.8) / 0.4) * Math.PI);
    else if (mach >= 1.2) cd += 0.16;

    const q = 0.5 * rho * vRel * vRel;
    let dragMag = q * areaRef * cd;
    if (isChuteOpen && !env.vacuum) {
      const infl = Math.min(1, (time - chuteDeployTime) / 0.6);
      dragMag += q * areaChute * chute.cd * infl;
    }

    const dragX = vRel > 0.001 ? -dragMag * (vRelX / vRel) : 0;
    const dragY = vRel > 0.001 ? -dragMag * (vRelY / vRel) : 0;

    const thrustX = thrust * Math.sin(theta);
    const thrustY = thrust * Math.cos(theta);

    let ax = (thrustX + dragX) / mass;
    let ay = (thrustY + dragY) / mass - g;
    let alpha = 0;

    const distFromPad = Math.hypot(x, y);
    const onRod = distFromPad < env.rodLength && !apogeeReached;

    if (onRod) {
      const dirX = Math.sin(rodRad), dirY = Math.cos(rodRad);
      const aAlong = ax * dirX + ay * dirY;
      if (aAlong < 0 && y < 0.05) { ax = 0; ay = 0; }
      else { ax = aAlong * dirX; ay = aAlong * dirY; }
      alpha = 0;
    } else if (env.vacuum) {
      // In vacuum the rocket stays aligned with its velocity (pure ballistics)
      alpha = 0;
    } else if (!isChuteOpen) {
      const stabCal = prop.stabCal;
      const momentArm = stabCal * (state.aeroMetrics.D / 100);
      const I = Math.max(0.0005, (1 / 12) * mass * L_m * L_m);
      if (vRel > 1.0) {
        const velAngle = Math.atan2(vRelX, vRelY);
        let aoa = theta - velAngle;
        while (aoa > Math.PI) aoa -= 2 * Math.PI;
        while (aoa < -Math.PI) aoa += 2 * Math.PI;

        const cnForce = q * areaRef * state.aeroMetrics.CN_total * Math.sin(aoa);
        const torqueAero = -cnForce * momentArm;
        const damping = -0.35 * rho * vRel * areaRef * L_m * L_m * omega;
        let kick = 0;
        if (stabCal < 0.6 && time > burnTime) {
          kick = (0.6 - stabCal) * 0.45 * Math.sin(time * 9.0 + 0.5) * q * areaRef * L_m;
        }
        alpha = Math.max(-45, Math.min(45, (torqueAero + damping + kick) / I));
      }
    } else {
      alpha = -8.0 * theta - 3.5 * omega;
    }
    return [vx, vy, ax, ay, omega, alpha];
  }

  let stepCount = 0;
  const maxTime = 180;
  while (t <= maxTime) {
    const dt = t < burnTime + 0.05 ? 0.002 : 0.01;
    const [x, y, vx, vy, theta] = rkState;
    const speed = Math.hypot(vx, vy);
    const isa = getISA(y);
    const mach = speed / isa.speedOfSound;
    const prop = getPropState(t);

    const dNow = derivatives(rkState, t, chuteDeployed);
    const accG = Math.hypot(dNow[2], dNow[3]) / g;

    if (!leftRod && Math.hypot(x, y) >= env.rodLength) {
      leftRod = true;
      rodExitVel = speed;
      events.rodExit = t;
    }
    if (y > apogeeAlt) { apogeeAlt = y; apogeeTime = t; }
    if (speed > maxVel) maxVel = speed;
    if (mach > maxMach) maxMach = mach;
    if (accG > maxAccG) maxAccG = accG;

    if (t > burnTime && vy < 0 && !apogeeReached) {
      apogeeReached = true;
      events.apogee = t;
    }
    if (chute.enabled && !chuteDeployed) {
      if (chute.deployMode === 'apogee' && apogeeReached) {
        chuteDeployed = true; chuteDeployTime = t; events.chute = t;
      } else if (chute.deployMode === 'delay' && t >= burnTime + (isLiquid ? 2.5 : motorDelay)) {
        chuteDeployed = true; chuteDeployTime = t; events.chute = t;
      } else if (chute.deployMode === 'altitude' && apogeeReached && y <= (chute.deployAltitude || 100)) {
        chuteDeployed = true; chuteDeployTime = t; events.chute = t;
      }
    }

    let phase = isLiquid ? (state.config.propulsionMode === 'vinegar' ? 'co2' : 'water') : 'thrust';
    if (chuteDeployed) phase = 'chute';
    else if (t > burnTime) phase = 'coast';

    if (stepCount % (dt < 0.005 ? 8 : 2) === 0) {
      const visTheta = env.vacuum && speed > 0.5 ? Math.atan2(vx, vy) : theta;
      data.push({ t, x, y: Math.max(0, y), vx, vy, speed, mach, accG, thrust: prop.thrust, theta: visTheta, waterFrac: prop.waterFrac, chuteOpen: chuteDeployed, phase });
    }

    const k1 = dNow;
    const s2 = rkState.map((v, i) => v + 0.5 * dt * k1[i]);
    const k2 = derivatives(s2, t + 0.5 * dt, chuteDeployed);
    const s3 = rkState.map((v, i) => v + 0.5 * dt * k2[i]);
    const k3 = derivatives(s3, t + 0.5 * dt, chuteDeployed);
    const s4 = rkState.map((v, i) => v + dt * k3[i]);
    const k4 = derivatives(s4, t + dt, chuteDeployed);

    rkState = rkState.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    t += dt;
    stepCount++;

    if (t > 0.2 && rkState[1] <= 0) {
      rkState[1] = 0;
      data.push({
        t, x: rkState[0], y: 0, vx: rkState[2], vy: rkState[3],
        speed: Math.hypot(rkState[2], rkState[3]),
        mach: Math.hypot(rkState[2], rkState[3]) / isa.speedOfSound,
        accG: 0, thrust: 0, theta: rkState[4], waterFrac: 0,
        chuteOpen: chuteDeployed, phase: 'landed'
      });
      break;
    }
  }

  const last = data[data.length - 1] || { t: 0, x: 0, speed: 0 };
  const summary = {
    apogeeAlt, apogeeTime, maxVel, maxMach, maxAccG, rodExitVel,
    landingVel: Math.abs(last.vy || last.speed),
    range: Math.abs(last.x),
    flightTime: last.t,
    burnTime
  };

  if (!envOverride) {
    state.simData = data;
    state.simSummary = summary;
    state.simEvents = events;
  }
  return { simData: data, simSummary: summary, simEvents: events };
}
