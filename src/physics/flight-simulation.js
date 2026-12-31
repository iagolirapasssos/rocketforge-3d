/**
 * 2D flight simulation with a 4th-order Runge-Kutta integrator:
 * launch rod, motors (clusters, multiple stages and booster pods), ISA atmosphere, wind,
 * speed-dependent drag (OpenRocket method), apogee, stage separation and recovery devices.
 * Each sample has a `phase` code: 'water' | 'co2' | 'thrust' | 'coast' | 'chute' | 'landed'.
 */
import { state } from '../core/state.js';
import { findPressureVessel, recoveryDevices, stageCount, walkComponents } from '../core/components.js';
import { getISA } from './atmosphere.js';
import { burnedFraction, interpolateThrust } from './motor-thrust.js';
import { analyzeStack, computeRocketPhysics, dragCoefficient, kinematicViscosity } from './rocket-physics.js';
import { computePETThermodynamics, samplePETAt } from './water-rocket.js';

const G = 9.80665;
const BODY_LIFT = 1.1;

/** Side view of the main body: area (cm2) and its middle (cm from the nose). */
function sideView(layout, lowestStage) {
  let area = 0, moment = 0;
  for (const it of layout.items) {
    if ((it.stage || 0) > lowestStage || !(it.length > 0)) continue;
    const a = it.foreD || 0, b = it.aftD || 0, nose = it.comp.type === 'nosecone';
    const part = nose ? it.length * Math.max(a, b) * 2 / 3 : it.length * (a + b) / 2;
    const mid = nose ? (b >= a ? 0.62 : 0.38) : a + b > 0 ? (a + 2 * b) / (3 * (a + b)) : 0.5;
    area += part; moment += part * (it.x0 + it.length * mid);
  }
  return { area, x: area > 0 ? moment / area : 0 };
}

/** Time of a motor ejection charge: burnout + delay ('P' = plugged: never). */
function ejectionTime(m) {
  if (m.ignition == null) return Infinity;
  const d = m.motorCfg.delay;
  return typeof d === 'number' ? m.burnout + d : Infinity;
}

/**
 * Works out when every motor ignites and when every stage and booster separates.
 * OpenRocket rules: "automatic" ignition = at launch for the bottom stage and boosters,
 * otherwise at burnout of the stage below.
 */
function planStaging(cfg, mounts) {
  const nStages = stageCount(cfg);
  const motors = mounts.map(m => ({
    ...m, motorCfg: m.motor, ignition: null, burnout: null,
  }));
  const bottom = motors.reduce((s, m) => Math.max(s, m.stage || 0), 0);
  const stageMotors = (k) => motors.filter(m => (m.stage || 0) === k && !m.booster);
  const stageBurnout = (k) => {
    const list = stageMotors(k).filter(m => m.burnout != null);
    return list.length ? Math.max(...list.map(m => m.burnout)) : null;
  };
  const stageEjection = (k) => {
    const list = stageMotors(k).filter(m => m.burnout != null).map(ejectionTime).filter(Number.isFinite);
    return list.length ? Math.max(...list) : stageBurnout(k);
  };
  // Boosters and the bottom stage first, then upward.
  for (const m of motors) {
    const ev = m.motorCfg.ignitionEvent || 'automatic';
    const delay = m.motorCfg.ignitionDelay || 0;
    if (ev === 'never') continue;
    if (m.booster || (m.stage || 0) === bottom || ev === 'launch') {
      m.ignition = delay; m.burnout = m.ignition + m.data.burnTime;
    }
  }
  for (let k = bottom - 1; k >= 0; k--) {
    for (const m of stageMotors(k)) {
      if (m.ignition != null) continue;
      const ev = m.motorCfg.ignitionEvent || 'automatic';
      const delay = m.motorCfg.ignitionDelay || 0;
      let base = null;
      if (ev === 'automatic' || ev === 'burnout') base = stageBurnout(k + 1);
      else if (ev === 'ejection') base = stageEjection(k + 1);
      if (base == null && ev !== 'never') base = 0;
      if (base != null) { m.ignition = base + delay; m.burnout = m.ignition + m.data.burnTime; }
    }
  }
  // Stage separations (stage k leaves the stage above it).
  const separations = [];
  for (let k = 1; k < nStages; k++) {
    const s = cfg.stages?.[k] || {};
    const ev = s.separationEvent || 'ejection';
    let at = null;
    if (ev === 'ejection') at = stageEjection(k);
    else if (ev === 'burnout') at = stageBurnout(k);
    else if (ev === 'launch') at = 0;
    else if (ev === 'upperignition') {
      const up = stageMotors(k - 1).filter(m => m.ignition != null);
      at = up.length ? Math.min(...up.map(m => m.ignition)) : null;
    }
    if (at != null && Number.isFinite(at)) separations.push({ stage: k, time: at + (s.separationDelay || 0) });
  }
  // Booster pods
  const boosterDrops = [];
  const pods = new Set(motors.filter(m => m.booster).map(m => m.pod));
  for (const pod of pods) {
    const list = motors.filter(m => m.pod === pod);
    const burn = Math.max(...list.map(m => m.burnout ?? 0));
    const ej = Math.max(...list.map(ejectionTime).map(v => (Number.isFinite(v) ? v : burn)));
    const ev = pod.separationEvent || 'burnout';
    const at = ev === 'never' ? null : ev === 'ejection' ? ej : ev === 'launch' ? 0 : burn;
    if (at != null) boosterDrops.push({ pod, time: at + (pod.separationDelay || 0) });
  }
  return { motors, separations, boosterDrops, nStages };
}

/** Map of component -> the pod set that holds it (for components inside pods and boosters). */
function podMap(cfg) {
  const map = new Map();
  const visit = (list, pod) => (list || []).forEach(c => {
    if (pod) map.set(c, pod);
    if (c.type === 'podset') visit(c.components, c);
    visit(c.children, pod);
  });
  visit(cfg.components, null);
  return map;
}

/** Which stage a component belongs to (searching the main stack). */
function stageOfComponent(cfg, comp) {
  let stage = 0;
  for (const c of cfg.components) {
    let hit = c === comp;
    if (!hit) walkComponents({ components: [c] }, (k) => { if (k === comp) hit = true; });
    if (hit) { stage = c.stage || 0; break; }
  }
  return stage;
}

export function runFlightSimulation(envOverride = null) {
  computeRocketPhysics();
  const cfg = state.config;
  const aero0 = state.aeroMetrics;
  const isLiquid = cfg.propulsionMode !== 'solid';
  const petThermo = isLiquid ? computePETThermodynamics() : null;
  const env = envOverride || cfg.env;
  const launchAlt = env.launchAltitude || 0;
  const rodRad = ((90 - env.elevationAngle) * Math.PI) / 180;
  const L_m = aero0.totalLength / 100;

  // Motors and staging
  const plan = isLiquid ? { motors: [], separations: [], boosterDrops: [], nStages: 1 } : planStaging(cfg, aero0.mounts || []);
  const burnTime = isLiquid ? petThermo.burnTime : Math.max(0, ...plan.motors.map(m => m.burnout ?? 0));

  // Aerodynamic configurations (cached by attached stages / boosters)
  const layout = aero0.layout;
  const cache = new Map();
  const configFor = (lowestStage, boostersOn) => {
    const key = `${lowestStage}|${boostersOn}`;
    if (!cache.has(key)) {
      const stages = new Set(Array.from({ length: lowestStage + 1 }, (_, i) => i));
      const st = analyzeStack(cfg, layout, { stages, boosters: boostersOn, isVessel: isLiquid ? findPressureVessel(layout) : null });
      let mass = 0, moment = 0, cn = 0, cnm = 0, cnm2 = 0;
      for (const p of st.parts) { mass += p.mass; moment += p.mass * p.cg; cn += p.cn; cnm += p.cn * p.cp; cnm2 += p.cn * p.cp * p.cp; }
      cache.set(key, { ...st, mass, moment, cn: Math.max(0.5, cn), cp: cn > 0 ? cnm / cn : 0, cn0: cn, cnm1: cnm, cnm2, side: sideView(layout, lowestStage) });
    }
    return cache.get(key);
  };

  // Recovery devices (with the stage they belong to)
  const podOf = podMap(cfg);
  const devices = recoveryDevices(cfg).map(d => ({ comp: d, stage: stageOfComponent(cfg, d), pod: podOf.get(d) || null, deployed: false, time: null }));
  const deviceArea = (d) => d.comp.type === 'streamer'
    ? (d.comp.stripLength / 100) * (d.comp.stripWidth / 100)
    : Math.PI * Math.pow((d.comp.diameter / 100) / 2, 2);
  // OpenRocket's automatic Cd: parachutes 0.8, streamers from the strip's aspect ratio and material.
  const deviceCd = (d) => {
    const c = d.comp;
    if (c.type === 'streamer' && (c.autoCd || c.cd == null)) {
      const L = Math.max(0.001, c.stripLength / 100);
      const density = c.density ?? 0.0217;
      return Math.min(0.4, 0.034 * ((density + 0.025) / 0.105) * (L + 1) / L);
    }
    return c.autoCd ? 0.8 : (c.cd ?? 0.8);
  };
  const deviceCount = (d) => (d.pod ? d.pod.count || 1 : 1);

  const primary = plan.motors.find(m => m.primary) || plan.motors[0];

  let lowestStage = plan.nStages - 1;
  let boostersOn = true;
  const events = { rodExit: null, burnout: burnTime, apogee: null, chute: null, separations: [] };

  const attached = (m) => (m.stage || 0) <= lowestStage && (!m.booster || boostersOn);
  const deviceAttached = (d) => d.stage <= lowestStage && (!d.pod || !d.pod.booster || boostersOn);
  const deployedNow = () => devices.some(d => d.deployed && deviceAttached(d));
  // A motor's ejection charge only opens the recovery devices of its own airframe (stage or pod).
  const ejectionFor = (d) => {
    if (isLiquid) return burnTime + 2.5;
    const own = plan.motors.filter(m => (m.stage || 0) === d.stage && (m.pod || null) === d.pod).map(ejectionTime);
    if (own.length) return Math.min(...own);
    return d.stage === 0 && !d.pod && primary ? ejectionTime(primary) : Infinity;
  };

  function propState(time) {
    const conf = configFor(lowestStage, boostersOn);
    if (isLiquid) {
      const s = samplePETAt(petThermo, time);
      const gas = s.gasMassKg || 0, load = s.waterMassKg + gas;
      const mass = conf.mass / 1000 + load;
      const cg = (conf.moment + load * 1000 * (aero0.cgProp ?? aero0.cgDry)) / (mass * 1000);
      return { thrust: s.thrust, mass, cg, conf, waterFrac: s.waterFrac, nozzleArea: 0 };
    }
    let thrust = 0, mass = conf.mass, moment = conf.moment, nozzleArea = 0;
    for (const m of plan.motors) {
      if (!attached(m)) continue;
      const tm = m.ignition != null ? time - m.ignition : -1;
      const frac = tm > 0 ? burnedFraction(m.motorCfg.id, tm) : 0;
      const prop = m.data.propMass * m.count * (1 - frac);
      mass += m.dryMass + prop;
      moment += (m.dryMass + prop) * m.cg;
      if (tm >= 0 && tm <= m.data.burnTime) {
        thrust += interpolateThrust(m.motorCfg.id, tm) * m.count;
        nozzleArea += m.count * Math.PI * (m.data.diameter / 2) ** 2;
      }
    }
    return { thrust, mass: mass / 1000, cg: moment / Math.max(0.1, mass), conf, waterFrac: 0, nozzleArea };
  }

  let rkState = [0, 0.01, 0, 0, rodRad, 0];
  let t = 0;
  let apogeeReached = false, apogeeAlt = 0, apogeeTime = 0;
  let maxVel = 0, maxMach = 0, maxAccG = 0, rodExitVel = 0, leftRod = false;
  const data = [];
  let anyDeployed = false;

  function derivatives(s, time) {
    const [x, y, vx, vy, theta, omega] = s;
    const isa = getISA(y + launchAlt);
    const rho = env.vacuum ? 0 : isa.rho;
    const prop = propState(time);
    const conf = prop.conf;
    const mass = prop.mass, thrust = prop.thrust;
    const areaRef = conf.Aref / 1e4;
    const Dm = conf.D / 100;

    const windX = env.vacuum ? 0 : env.windSpeed * Math.min(1.4, 0.7 + 0.3 * Math.log10(Math.max(1, y) + 1));
    const vRelX = vx - windX, vRelY = vy;
    const vRel = Math.hypot(vRelX, vRelY);
    const mach = vRel / isa.speedOfSound;
    const nu = kinematicViscosity(isa.T, Math.max(1e-6, isa.rho));
    const cd = conf.drag.overrideTotal ?? dragCoefficient(conf.drag, Math.max(0.5, vRel), mach, nu, prop.nozzleArea);

    const q = 0.5 * rho * vRel * vRel;
    let dragMag = q * areaRef * cd;
    if (anyDeployed && !env.vacuum) {
      // Under recovery devices OpenRocket counts only their drag.
      dragMag = 0;
      for (const d of devices) {
        if (!d.deployed || !deviceAttached(d)) continue;
        dragMag += q * deviceArea(d) * deviceCd(d) * deviceCount(d);
      }
    }

    const dragX = vRel > 0.001 ? -dragMag * (vRelX / vRel) : 0;
    const dragY = vRel > 0.001 ? -dragMag * (vRelY / vRel) : 0;
    const thrustX = thrust * Math.sin(theta);
    const thrustY = thrust * Math.cos(theta);

    // Lift: at an angle to the wind the body and the fins also push sideways, along the normal of the
    // rocket's axis. It is what keeps a rocket that turns slowly in the air for longer.
    let liftX = 0, liftY = 0, aoa = 0, bodyLift = 0;
    if (!anyDeployed && !env.vacuum && vRel > 1) {
      aoa = theta - Math.atan2(vRelX, vRelY);
      while (aoa > Math.PI) aoa -= 2 * Math.PI;
      while (aoa < -Math.PI) aoa += 2 * Math.PI;
      // Body lift (Galejs, as in OpenRocket): grows with the square of the angle and acts at the middle of
      // the side view, ahead of the CP of the fins, so a rocket with little margin settles at an angle and glides.
      bodyLift = BODY_LIFT * q * (conf.side.area / 1e4) * Math.sin(aoa) * Math.abs(Math.sin(aoa));
      const normal = q * areaRef * conf.cn * Math.sin(aoa) * Math.abs(Math.cos(aoa)) + bodyLift;
      liftX = normal * Math.cos(theta); liftY = -normal * Math.sin(theta);
    }

    let ax = (thrustX + dragX + liftX) / mass;
    let ay = (thrustY + dragY + liftY) / mass - G;
    let alpha = 0;

    const onRod = Math.hypot(x, y) < env.rodLength && !apogeeReached;
    if (onRod) {
      const dirX = Math.sin(rodRad), dirY = Math.cos(rodRad);
      const aAlong = ax * dirX + ay * dirY;
      if (aAlong < 0 && y < 0.05) { ax = 0; ay = 0; }
      else { ax = aAlong * dirX; ay = aAlong * dirY; }
    } else if (env.vacuum) {
      alpha = 0;
    } else if (!anyDeployed) {
      const stabCal = (conf.cp - prop.cg) / conf.D;
      const momentArm = stabCal * Dm;
      const I = Math.max(0.0005, (1 / 12) * mass * L_m * L_m);
      if (vRel > 1.0) {
        const cnForce = q * areaRef * conf.cn * Math.sin(aoa) * Math.abs(Math.cos(aoa));
        const torqueAero = -cnForce * momentArm - bodyLift * (conf.side.x - prop.cg) / 100;
        // Every lifting part resists the turn in proportion to the square of its distance from the CG.
        const damping = -0.5 * rho * vRel * areaRef * (conf.cnm2 - 2 * prop.cg * conf.cnm1 + prop.cg * prop.cg * conf.cn0) / 1e4 * omega;
        alpha = Math.max(-45, Math.min(45, (torqueAero + damping) / I));
      }
    } else {
      alpha = -8.0 * theta - 3.5 * omega;
    }
    return [vx, vy, ax, ay, omega, alpha];
  }

  let stepCount = 0;
  const maxTime = 600;
  const pendingSep = [...plan.separations].sort((a, b) => b.stage - a.stage);
  const pendingBoost = [...plan.boosterDrops];
  const motorsPending = () => plan.motors.some(m => attached(m) && m.ignition != null && t < m.burnout);

  while (t <= maxTime) {
    const busy = motorsPending();
    const dt = busy || t < burnTime + 0.05 ? 0.002 : 0.01;
    const [x, y, vx, vy, theta] = rkState;
    const speed = Math.hypot(vx, vy);
    const isa = getISA(y + launchAlt);
    const mach = speed / isa.speedOfSound;
    const prop = propState(t);

    const dNow = derivatives(rkState, t);
    const accG = Math.hypot(dNow[2], dNow[3]) / G;

    if (!leftRod && Math.hypot(x, y) >= env.rodLength) { leftRod = true; rodExitVel = speed; events.rodExit = t; }
    if (y > apogeeAlt) { apogeeAlt = y; apogeeTime = t; }
    if (speed > maxVel) maxVel = speed;
    if (mach > maxMach) maxMach = mach;
    if (accG > maxAccG) maxAccG = accG;

    // Stage separation and booster drop
    for (let i = pendingSep.length - 1; i >= 0; i--) {
      const s = pendingSep[i];
      if (t >= s.time && s.stage <= lowestStage) {
        lowestStage = s.stage - 1;
        events.separations.push({ stage: s.stage, time: t });
        pendingSep.splice(i, 1);
      }
    }
    for (let i = pendingBoost.length - 1; i >= 0; i--) {
      if (t >= pendingBoost[i].time) { boostersOn = false; events.separations.push({ booster: true, time: t }); pendingBoost.splice(i, 1); }
    }

    if (t > burnTime && !busy && vy < 0 && !apogeeReached) { apogeeReached = true; events.apogee = t; }

    // Recovery deployment
    for (const d of devices) {
      if (d.deployed || !deviceAttached(d)) continue;
      const c = d.comp, delay = c.deployDelay || 0;
      const mode = c.deployMode || 'apogee';
      let go = false;
      if (mode === 'apogee') go = apogeeReached && t >= events.apogee + delay;
      else if (mode === 'delay' || mode === 'ejection') go = t >= ejectionFor(d) + delay;
      else if (mode === 'altitude') go = apogeeReached && y <= (c.deployAltitude ?? 100);
      else if (mode === 'launch') go = t >= delay;
      else if (mode === 'separation') {
        const sep = events.separations.find(e => (d.pod ? e.booster : e.stage === d.stage + 1));
        go = !!sep && t >= sep.time + delay;
      }
      if (go) {
        d.deployed = true; d.time = t;
        if (events.chute == null) events.chute = t;
      }
    }
    anyDeployed = deployedNow();

    let phase = isLiquid ? (cfg.propulsionMode === 'vinegar' ? 'co2' : 'water') : 'thrust';
    if (anyDeployed) phase = 'chute';
    else if (isLiquid ? t > burnTime : prop.thrust <= 0) phase = 'coast';

    if (stepCount % (dt < 0.005 ? 8 : 2) === 0) {
      const visTheta = env.vacuum && speed > 0.5 ? Math.atan2(vx, vy) : theta;
      data.push({ t, x, y: Math.max(0, y), vx, vy, speed, mach, accG, thrust: prop.thrust, theta: visTheta, waterFrac: prop.waterFrac, chuteOpen: anyDeployed, phase });
    }

    const k1 = dNow;
    const s2 = rkState.map((v, i) => v + 0.5 * dt * k1[i]);
    const k2 = derivatives(s2, t + 0.5 * dt);
    const s3 = rkState.map((v, i) => v + 0.5 * dt * k2[i]);
    const k3 = derivatives(s3, t + 0.5 * dt);
    const s4 = rkState.map((v, i) => v + dt * k3[i]);
    const k4 = derivatives(s4, t + dt);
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
        chuteOpen: anyDeployed, phase: 'landed',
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
    burnTime,
  };

  if (!envOverride) {
    state.simData = data;
    state.simSummary = summary;
    state.simEvents = events;
  }
  return { simData: data, simSummary: summary, simEvents: events };
}

