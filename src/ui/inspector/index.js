/**
 * Property inspector (right panel). Each component type has its own panel in ./panels/.
 * To support a new component type, add a panel file and register it in INSPECTOR_PANELS.
 */
import { state } from '../../core/state.js';
import { findComponent } from '../../core/components.js';
import { renderBodyTubePanel } from './panels/bodytube.js';
import { renderCustomPanel } from './panels/custom.js';
import { renderEnvPanel } from './panels/env.js';
import { renderFinSetPanel } from './panels/finset.js';
import { renderInnerTubePanel } from './panels/innertube.js';
import { renderLaunchLugPanel } from './panels/launchlug.js';
import { renderMassPanel } from './panels/mass.js';
import { renderMotorPanel } from './panels/motor.js';
import { renderNoseConePanel } from './panels/nosecone.js';
import { renderParachutePanel } from './panels/parachute.js';
import { renderRocketPanel } from './panels/rocket.js';
import { renderTransitionPanel } from './panels/transition.js';
import {
  renderBulkheadPanel, renderCenteringRingPanel, renderCouplerPanel, renderEngineBlockPanel, renderPodSetPanel,
  renderRailButtonPanel, renderShockCordPanel, renderStreamerPanel, renderTubeFinPanel,
} from './panels/parts.js';
import { renderStagePanel } from './panels/stage.js';

/** Panels for component types (receive the component) and for the fixed tree entries. */
const INSPECTOR_PANELS = {
  nosecone: renderNoseConePanel,
  bodytube: renderBodyTubePanel,
  transition: renderTransitionPanel,
  finset: renderFinSetPanel,
  launchlug: renderLaunchLugPanel,
  innertube: renderInnerTubePanel,
  mass: renderMassPanel,
  parachute: renderParachutePanel,
  custom: renderCustomPanel,
  tubefinset: renderTubeFinPanel,
  railbutton: renderRailButtonPanel,
  podset: renderPodSetPanel,
  tubecoupler: renderCouplerPanel,
  centeringring: renderCenteringRingPanel,
  bulkhead: renderBulkheadPanel,
  engineblock: renderEngineBlockPanel,
  shockcord: renderShockCordPanel,
  streamer: renderStreamerPanel,
  rocket: renderRocketPanel,
  motor: renderMotorPanel,
  env: renderEnvPanel,
};

export function renderInspector() {
  const box = document.getElementById('inspector-content');
  const title = document.getElementById('inspector-title');
  const found = findComponent(state.config, state.selectedComp);
  const stage = /^stage-(\d+)$/.exec(state.selectedComp || '');
  if (stage) return renderStagePanel({ box, title, index: +stage[1] });
  if (!found && !['rocket', 'motor', 'env'].includes(state.selectedComp)) {
    state.selectedComp = state.config.components[0]?.id || 'rocket';
    return renderInspector();
  }
  const key = found ? found.comp.type : state.selectedComp;
  const panel = INSPECTOR_PANELS[key];
  if (panel) panel({ box, title, comp: found?.comp, parent: found?.parent });
}
