/**
 * Buttons for auto-stabilization (nose ballast) and for the range optimizer (src/physics/flight-optimizer.js).
 */
import { refreshAll, syncSimControls } from '../app/controller.js';
import { getNoseCone } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { optimizeRange } from '../physics/flight-optimizer.js';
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
  pushHistory();
  const r = optimizeRange();
  syncSimControls();
  refreshAll();
  const figures = { before: r.before.range.toFixed(1), range: r.after.range.toFixed(1), angle: r.angle, wf: r.liquidPct, ml: r.vinegarML, g: r.bakingSodaG };
  const { propulsionMode } = state.config;
  const text = propulsionMode === 'solid' ? t('optimizer.result', figures) : propulsionMode === 'pet' ? t('optimizer.resultLiquid', figures) : t('optimizer.resultVinegar', figures);
  document.getElementById('optimizer-result').textContent = text;
  showToast(text);
}
