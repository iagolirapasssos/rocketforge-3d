/**
 * Inspector panel: parachute (size, drag coefficient and when it opens).
 */
import { syncSimControls } from '../../../app/controller.js';
import { t } from '../../../i18n/index.js';
import { bindInput, colorHTML, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { bindName, bindPosition, nameHTML, positionHTML, setTitle } from '../common.js';

export function renderParachutePanel({ box, title, comp }) {
  setTitle(title, 'parachute', t('comp.parachute'));
  const on = comp.enabled !== false;
  box.innerHTML = `
    ${nameHTML(comp)}
    ${toggleHTML('in-chute-en', t('insp.parachuteEnabled'), on)}
    ${sliderHTML('in-chute-dia', t('insp.canopyDiameter'), comp.diameter, 10, 300, 1, 'cm')}
    ${sliderHTML('in-chute-cd', t('insp.dragCoefficient'), comp.cd, 0.3, 2.0, 0.05, '')}
    ${selectHTML('in-chute-mode', t('insp.deployAt'), comp.deployMode || 'apogee', [
      { v: 'apogee', l: t('deploy.apogee') },
      { v: 'delay', l: t('deploy.delay') },
      { v: 'altitude', l: t('deploy.altitude') },
    ])}
    ${comp.deployMode === 'altitude' ? sliderHTML('in-chute-alt', t('insp.deployAltitude'), comp.deployAltitude || 100, 10, 2000, 10, 'm') : ''}
    ${sliderHTML('in-chute-pack', t('insp.packedLength'), comp.packedLength || 4, 1, 30, 0.5, 'cm')}
    ${positionHTML(comp)}
    ${colorHTML('in-col', t('insp.color'), comp.color)}`;
  bindName(comp);
  bindInput('in-chute-en', comp, 'enabled', '', { rerender: true, onChange: () => syncSimControls() });
  bindInput('in-chute-dia', comp, 'diameter', 'cm');
  bindInput('in-chute-cd', comp, 'cd');
  bindInput('in-chute-mode', comp, 'deployMode', '', { rerender: true });
  bindInput('in-chute-alt', comp, 'deployAltitude', 'm');
  bindInput('in-chute-pack', comp, 'packedLength', 'cm');
  bindPosition(comp);
  bindInput('in-col', comp, 'color');
}
