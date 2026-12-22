/**
 * 3D trajectory and flight animation (position, flame, smoke, parachute and cameras).
 */
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { SMOKE_COUNT, gfx } from './context.js';

export function rebuildTrajectoryLine() {
  if (gfx.trajectoryLine) { gfx.simEnvGroup.remove(gfx.trajectoryLine); gfx.trajectoryLine.geometry.dispose(); }
  if (!state.simData.length) return;
  const pos = [], cols = [];
  const cProp = new THREE.Color(0xf97316), cCoast = new THREE.Color(0x38bdf8), cChute = new THREE.Color(0x22c55e);
  for (const p of state.simData) {
    pos.push(p.x, p.y, 0);
    const c = p.thrust > 0.2 ? cProp : (p.chuteOpen ? cChute : cCoast);
    cols.push(c.r, c.g, c.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  gfx.trajectoryLine = new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true }));
  gfx.simEnvGroup.add(gfx.trajectoryLine);
}

function getSampleAtTime(time) {
  if (!state.simData.length) return null;
  if (time <= state.simData[0].t) return state.simData[0];
  if (time >= state.simData[state.simData.length - 1].t) return state.simData[state.simData.length - 1];
  let lo = 0, hi = state.simData.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (state.simData[mid].t <= time) lo = mid; else hi = mid; }
  const a = state.simData[lo], b = state.simData[hi], f = (time - a.t) / Math.max(1e-6, b.t - a.t);
  return {
    t: time, x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y),
    speed: a.speed + f * (b.speed - a.speed), mach: a.mach + f * (b.mach - a.mach),
    accG: a.accG + f * (b.accG - a.accG), thrust: a.thrust + f * (b.thrust - a.thrust),
    theta: a.theta + f * (b.theta - a.theta), waterFrac: a.waterFrac + f * (b.waterFrac - a.waterFrac),
    chuteOpen: a.chuteOpen, phase: a.phase
  };
}

export function updateSimVisuals(time) {
  const s = getSampleAtTime(time);
  if (!s) return;
  gfx.rocketGroup.position.set(s.x, s.y + 0.12, 0);
  gfx.rocketGroup.rotation.set(0, 0, -s.theta);
  if (gfx.waterMesh) { gfx.waterMesh.visible = s.waterFrac > 0.01; gfx.waterMesh.scale.set(1, Math.max(0.01, s.waterFrac), 1); }
  if (gfx.flameMesh) {
    gfx.flameMesh.visible = s.thrust > 0.2;
    if (gfx.flameMesh.visible) {
      const p = 0.85 + Math.random() * 0.3;
      gfx.flameMesh.scale.set(p, Math.min(3.5, Math.max(0.5, s.thrust / 40)) * p, p);
    }
  }
  if (gfx.parachuteMesh) gfx.parachuteMesh.visible = s.chuteOpen && s.y > 0.2;

  if (s.thrust > 0.2 && state.simPlaying) {
    gfx.smokePositions[gfx.smokeIndex * 3] = s.x + (Math.random() - 0.5) * 0.25;
    gfx.smokePositions[gfx.smokeIndex * 3 + 1] = Math.max(0.1, s.y + (Math.random() - 0.5) * 0.25);
    gfx.smokePositions[gfx.smokeIndex * 3 + 2] = (Math.random() - 0.5) * 0.25;
    gfx.smokeIndex = (gfx.smokeIndex + 1) % SMOKE_COUNT;
    gfx.smokeGeo.attributes.position.needsUpdate = true;
  }

  gfx.scene.background = new THREE.Color(0x1e3a5f).lerp(new THREE.Color(0x030712), Math.min(1, s.y / 600));
  const L = state.aeroMetrics.totalLength / 100;
  if (state.simCamMode === 'follow') {
    const target = new THREE.Vector3(s.x, s.y + L * 0.5, 0);
    const offset = gfx.camera.position.clone().sub(gfx.controls.target);
    if (offset.length() < 0.8 || offset.length() > 80) offset.set(3.5, 1.5, 5.5);
    gfx.controls.target.copy(target); gfx.camera.position.copy(target).add(offset);
  } else if (state.simCamMode === 'side') {
    const rMax = Math.max(80, state.simSummary.range || 100);
    gfx.camera.position.set(rMax * 0.5, rMax * 0.22, rMax * 0.85);
    gfx.controls.target.set(rMax * 0.5, rMax * 0.12, 0);
  } else if (state.simCamMode === 'tower') {
    gfx.camera.position.set(-5, 2.5, 10); gfx.controls.target.set(s.x, s.y + L * 0.5, 0);
  } else if (state.simCamMode === 'onboard') {
    gfx.camera.position.set(s.x + Math.cos(s.theta) * 0.35, s.y + L * 0.85, 0.35);
    gfx.controls.target.set(s.x, Math.max(0, s.y - 2.0), 0);
  }

  document.getElementById('sim-alt').textContent = `${s.y.toFixed(1)} m`;
  document.getElementById('sim-dist').textContent = `${Math.abs(s.x).toFixed(1)} m`;
  document.getElementById('sim-vel').textContent = `${s.speed.toFixed(1)} m/s`;
  document.getElementById('sim-mach').textContent = `${s.mach.toFixed(2)} M`;
  document.getElementById('sim-acc').textContent = `${s.accG.toFixed(1)} G`;
  document.getElementById('sim-time').textContent = `${s.t.toFixed(2)} s`;
  document.getElementById('sim-phase-badge').textContent = t(`phase.${s.phase}`);

  const maxT = state.simData[state.simData.length - 1].t || 1;
  document.getElementById('sim-timeline').value = Math.round((time / maxT) * 1000);
  document.getElementById('sim-scrub-cur').textContent = `${time.toFixed(1)}s`;
  document.getElementById('sim-scrub-max').textContent = `${maxT.toFixed(1)}s`;
}
