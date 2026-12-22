/**
 * Save and open complete RocketForge projects (.rocketforge.json): the design, the motor,
 * launch conditions, imported 3D parts and imported motors.
 */
import { refreshAll, syncSimControls } from '../app/controller.js';
import { componentsOfType } from '../core/components.js';
import { pushHistory } from '../core/history.js';
import { loadConfig, state } from '../core/state.js';
import { addCustomMotors, getCustomMotors } from '../data/motors.js';
import { t } from '../i18n/index.js';
import { showToast } from '../ui/modals.js';
import { downloadBlob } from './download.js';
import { fromBase64, registerMeshAsset } from './mesh-import.js';

export const PROJECT_FORMAT = 'rocketforge-project';
export const PROJECT_VERSION = 2;

/** Builds the project object (only the assets used by the design are included). */
export function buildProject() {
  const used = new Set(componentsOfType(state.config, 'custom').map(c => c.assetId));
  const assets = {};
  for (const id of used) {
    const a = state.assets[id];
    if (a) assets[id] = { name: a.name, format: a.format, data: a.data };
  }
  const motorId = state.config.motor?.id;
  const motors = getCustomMotors().filter(m => m.id === motorId);
  return { format: PROJECT_FORMAT, version: PROJECT_VERSION, savedAt: new Date().toISOString(), config: state.config, assets, motors };
}

export function saveProject() {
  const project = buildProject();
  const safe = (state.config.name || 'rocket').replace(/[^\w\-]+/g, '_').slice(0, 60);
  downloadBlob(new Blob([JSON.stringify(project)], { type: 'application/json' }), `${safe}.rocketforge.json`);
  showToast(t('toast.projectSaved'));
}

/** Loads a project object. Returns true on success. */
export async function loadProject(project) {
  if (!project || project.format !== PROJECT_FORMAT || !project.config?.components) throw new Error('invalid');
  if (project.motors?.length) addCustomMotors(project.motors);
  for (const [id, a] of Object.entries(project.assets || {})) {
    try { await registerMeshAsset(fromBase64(a.data), a.name, id); } catch (err) { console.warn('Could not load asset', a.name, err); }
  }
  pushHistory();
  loadConfig(project.config);
  syncSimControls();
  refreshAll();
  return true;
}

export async function openProjectFile(ev) {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try {
    await loadProject(JSON.parse(await f.text()));
    showToast(t('toast.projectOpened'));
  } catch {
    showToast(t('toast.projectInvalid'));
  }
}
