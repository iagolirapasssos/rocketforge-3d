/**
 * Auto-estabilização (lastro) e otimizador de alcance.
 */
import { refreshAll, syncSimControls } from '../app/controller.js';
import { state } from '../core/state.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';
import { showToast } from './modals.js';

export function autoStabilize() {
  for (let b = 0; b <= 500; b += 2) {
    state.config.nose.ballast = b;
    if (computeRocketPhysics().stabilityRef >= 1.5) break;
  }
  refreshAll();
  showToast(`Lastro ajustado para ${state.config.nose.ballast} g (≈ 1.50 cal).`);
}

export function runOptimizer() {
  const isLiquid = state.config.propulsionMode !== 'solid';
  const wfs = isLiquid ? [28, 34, 37, 42, 46] : [state.config.pet.waterPct];
  let best = { range: 0, angle: 42, wf: state.config.pet.waterPct };
  const origWf = state.config.pet.waterPct;
  for (const wf of wfs) {
    state.config.pet.waterPct = wf;
    for (let ang = 28; ang <= 52; ang += 2) {
      const res = runFlightSimulation({ ...state.config.env, elevationAngle: ang });
      if (res.simSummary.range > best.range) best = { range: res.simSummary.range, angle: ang, wf };
    }
  }
  state.config.pet.waterPct = best.wf;
  state.config.env.elevationAngle = best.angle;
  syncSimControls();
  refreshAll();
  document.getElementById('optimizer-result').innerHTML = `Máximo alcance encontrado: <b class="text-emerald-400">${best.range.toFixed(1)} m</b> com ângulo <b>${best.angle}°</b>${isLiquid ? ` e fração de líquido <b>${best.wf}%</b>` : ''}. Aplicado automaticamente!`;
}
