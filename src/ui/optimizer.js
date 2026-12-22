/**
 * Auto-stabilization (nose ballast) and range optimizer (sweeps launch angle and water fraction).
 */
import { refreshAll, syncSimControls } from '../app/controller.js';
import { getNoseCone } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { computeRocketPhysics } from '../physics/rocket-physics.js';
import { showToast } from './modals.js';

/** Adds the smallest nose ballast that gives at least 1.5 calibers of stability. */
export function autoStabilize() {
  const nose = getNoseCone(state.config);
  if (!nose) return;
  pushHistory();
  for (let b = 0; b <= 2000; b += 2) {
    nose.ballast = b;
    if (computeRocketPhysics().stabilityRef >= 1.5) break;
  }
  refreshAll();
  showToast(t('toast.ballastSet', { g: nose.ballast }));
}

export function runOptimizer() {
  const isLiquid = state.config.propulsionMode !== 'solid';
  const wfs = isLiquid ? [28, 34, 37, 42, 46] : [state.config.pet.waterPct];
  let best = { range: 0, angle: 42, wf: state.config.pet.waterPct };
  pushHistory();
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
  document.getElementById('optimizer-result').innerHTML = isLiquid
    ? t('optimizer.resultLiquid', { range: best.range.toFixed(1), angle: best.angle, wf: best.wf })
    : t('optimizer.result', { range: best.range.toFixed(1), angle: best.angle });
}
