/**
 * Inspector panel: launch conditions (rail angle, wind, rod length, vacuum mode).
 */
import { syncSimControls } from '../../../app/controller.js';
import { state } from '../../../core/state.js';
import { t } from '../../../i18n/index.js';
import { bindInput, sliderHTML, toggleHTML } from '../../form-controls.js';
import { setTitle } from '../common.js';

export function renderEnvPanel({ box, title }) {
  const env = state.config.env;
  setTitle(title, 'env', t('comp.env'));
  box.innerHTML = `
    ${sliderHTML('in-env-elev', t('insp.elevation'), env.elevationAngle, 15, 90, 1, '°')}
    ${sliderHTML('in-env-wind', t('insp.wind'), env.windSpeed, -15, 15, 0.5, 'm/s')}
    ${sliderHTML('in-env-rod', t('insp.rodLength'), env.rodLength, 0.5, 6.0, 0.1, 'm')}
    ${sliderHTML('in-env-alt', t('insp.launchAltitude'), env.launchAltitude || 0, 0, 3000, 10, 'm')}
    ${toggleHTML('in-env-vac', t('insp.vacuum'), env.vacuum)}`;
  bindInput('in-env-elev', env, 'elevationAngle', '°', { int: true, onChange: syncSimControls });
  bindInput('in-env-wind', env, 'windSpeed', 'm/s', { onChange: syncSimControls });
  bindInput('in-env-rod', env, 'rodLength', 'm', { onChange: syncSimControls });
  bindInput('in-env-alt', env, 'launchAltitude', 'm', { int: true, onChange: syncSimControls });
  bindInput('in-env-vac', env, 'vacuum', '', { onChange: syncSimControls });
}
