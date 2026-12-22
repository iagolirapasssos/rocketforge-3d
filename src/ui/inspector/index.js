/**
 * Inspetor de propriedades (painel direito). Cada peça tem seu painel em ./panels/.
 */
import { state } from '../../core/state.js';
import { MATERIALS } from '../../data/materials.js';
import { renderBoattailPanel } from './panels/boattail.js';
import { renderBodyPanel } from './panels/body.js';
import { renderChutePanel } from './panels/chute.js';
import { renderEnvPanel } from './panels/env.js';
import { renderFinsPanel } from './panels/fins.js';
import { renderMotorPanel } from './panels/motor.js';
import { renderNosePanel } from './panels/nose.js';
import { renderPayloadPanel } from './panels/payload.js';
import { renderUpperfinsPanel } from './panels/upperfins.js';

const INSPECTOR_PANELS = {
  nose: renderNosePanel,
  body: renderBodyPanel,
  boattail: renderBoattailPanel,
  upperfins: renderUpperfinsPanel,
  fins: renderFinsPanel,
  motor: renderMotorPanel,
  chute: renderChutePanel,
  payload: renderPayloadPanel,
  env: renderEnvPanel,
};

export function renderInspector() {
  const box = document.getElementById('inspector-content');
  const title = document.getElementById('inspector-title');
  const matOpts = Object.entries(MATERIALS).map(([k, v]) => ({ v: k, l: v.name }));

  const panel = INSPECTOR_PANELS[state.selectedComp];
  if (panel) panel({ box, title, matOpts });
}
