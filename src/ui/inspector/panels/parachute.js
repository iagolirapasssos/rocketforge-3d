/**
 * Inspector panel: parachute (size, drag coefficient and when it opens).
 */
import { syncSimControls } from '../../../app/controller.js';
import { t } from '../../../i18n/index.js';
import { bindInput, colorHTML, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { advancedHTML, bindAdvanced, bindName, bindPosition, nameHTML, positionHTML, setTitle } from '../common.js';
import { DEPLOY } from './parts.js';

export function renderParachutePanel({ box, title, comp }) {
  setTitle(title, 'parachute', t('comp.parachute'));
  const on = comp.enabled !== false;
  box.innerHTML = `
    ${nameHTML(comp)}
    ${toggleHTML('in-chute-en', t('insp.recoveryEnabled'), on)}
    ${sliderHTML('in-chute-dia', t('insp.canopyDiameter'), comp.diameter, 10, 300, 1, 'cm')}
    ${toggleHTML('in-chute-autocd', t('insp.autoCdChute'), !!comp.autoCd)}
    ${comp.autoCd ? '' : sliderHTML('in-chute-cd', t('insp.dragCoefficient'), comp.cd, 0.3, 2.5, 0.01, '')}
    ${selectHTML('in-chute-mode', t('insp.deployAt'), comp.deployMode || 'apogee', DEPLOY.map(([v, l]) => ({ v, l: t(l) })))}
    ${comp.deployMode === 'altitude' ? sliderHTML('in-chute-alt', t('insp.deployAltitude'), comp.deployAltitude || 100, 10, 3000, 10, 'm') : ''}
    ${sliderHTML('in-chute-delay', t('insp.deployDelay'), comp.deployDelay || 0, 0, 10, 0.1, 's')}
    ${sliderHTML('in-chute-lines', t('insp.lineCount'), comp.lineCount ?? 6, 0, 24, 1, '')}
    ${sliderHTML('in-chute-linelen', t('insp.lineLength'), comp.lineLength ?? 30, 0, 300, 1, 'cm')}
    ${sliderHTML('in-chute-pack', t('insp.packedLength'), comp.packedLength || 4, 1, 30, 0.5, 'cm')}
    ${sliderHTML('in-chute-packd', t('insp.packedDiameter'), comp.packedDiameter || 2, 0.2, 20, 0.1, 'cm')}
    ${positionHTML(comp)}
    ${colorHTML('in-col', t('insp.color'), comp.color)}
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-chute-en', comp, 'enabled', '', { rerender: true, onChange: () => syncSimControls() });
  bindInput('in-chute-dia', comp, 'diameter', 'cm');
  bindInput('in-chute-cd', comp, 'cd');
  bindInput('in-chute-mode', comp, 'deployMode', '', { rerender: true });
  bindInput('in-chute-alt', comp, 'deployAltitude', 'm');
  bindInput('in-chute-pack', comp, 'packedLength', 'cm');
  bindInput('in-chute-packd', comp, 'packedDiameter', 'cm');
  bindInput('in-chute-autocd', comp, 'autoCd', '', { rerender: true });
  bindInput('in-chute-delay', comp, 'deployDelay', 's');
  bindInput('in-chute-lines', comp, 'lineCount', '', { int: true });
  bindInput('in-chute-linelen', comp, 'lineLength', 'cm');
  bindPosition(comp);
  bindInput('in-col', comp, 'color');
  bindAdvanced(comp);
}
