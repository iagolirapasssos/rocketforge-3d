/**
 * OpenRocket (.ork) files: opening and saving from the interface.
 * The format itself (every component, stage, pod, motor mount, material, override and the parts
 * RocketForge keeps untouched) is in ork-format.js.
 */
import { refreshAll, syncSimControls } from '../app/controller.js';
import { pushHistory } from '../core/history.js';
import { loadConfig, rocketFileName, state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { closeModal, showToast } from '../ui/modals.js';
import { downloadBlob } from './download.js';
import { buildOrk, parseOrk } from './ork-format.js';

/** rocket.ork XML for a design (with display names filled in). */
export function buildOrkXml(cfg = state.config) {
  return buildOrk(withNames(cfg)).xml;
}

/** A RocketForge design from rocket.ork XML (and the other files of the .ork zip). */
export function parseOrkXml(xml, base = state.config, files = {}) {
  return parseOrk(xml, files, base);
}

/** Components that use a translated default name get that name written into the file. */
function withNames(cfg) {
  const copy = JSON.parse(JSON.stringify(cfg));
  const visit = (list) => (list || []).forEach(c => {
    if (!c.name) c.name = c.nameKey ? t(c.nameKey) : t(`comp.${c.type}`);
    visit(c.children); visit(c.components);
  });
  visit(copy.components);
  if (!copy.name && copy.nameKey) copy.name = t(copy.nameKey);
  return copy;
}

export async function exportORK() {
  const { xml, files } = buildOrk(withNames(state.config));
  const zip = new JSZip();
  zip.file('rocket.ork', xml);
  for (const [path, data] of Object.entries(files || {})) {
    if (typeof data === 'string' && data.startsWith('base64:')) zip.file(path, data.slice(7), { base64: true });
    else zip.file(path, data);
  }
  downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `${rocketFileName(state.config, t)}.ork`);
  showToast(t('toast.orkExported'));
}

/** Reads an .ork file (ZIP, GZIP or plain XML) -> { xml, files }. */
async function readOrkFile(file) {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) { // ZIP
    const zip = await JSZip.loadAsync(buf);
    const entry = zip.file('rocket.ork') || zip.file(/\.ork$/i)[0] || zip.file(/\.xml$/i)[0];
    const files = {};
    for (const name of Object.keys(zip.files)) {
      const f = zip.files[name];
      if (f.dir || f === entry) continue;
      // Text files as text; pictures (decals) as base64 so the design stays plain JSON.
      files[name] = /\.(rse|eng|txt|xml)$/i.test(name) ? await f.async('string') : `base64:${await f.async('base64')}`;
    }
    return { xml: await entry.async('string'), files };
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b && typeof DecompressionStream !== 'undefined') { // GZIP
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return { xml: await new Response(stream).text(), files: {} };
  }
  return { xml: new TextDecoder().decode(buf), files: {} };
}

/** Counts every component of a design (nested ones and pods included). */
function countComponents(cfg) {
  let n = 0;
  const visit = (list) => (list || []).forEach(c => { n++; visit(c.children); visit(c.components); });
  visit(cfg.components);
  return n;
}

export async function importORK(ev) {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try {
    const { xml, files } = await readOrkFile(f);
    const cfg = parseOrk(xml, files, state.config);
    pushHistory();
    loadConfig(cfg);
    syncSimControls();
    refreshAll();
    closeModal('modal-export');
    const missing = cfg.ork?.unknownMotors || [];
    if (missing.length) showToast(t('toast.orkMotorsMissing', { n: countComponents(cfg), motors: missing.join(', ') }));
    else showToast(t('toast.orkImported', { n: countComponents(cfg) }));
  } catch (err) {
    console.warn(err);
    showToast(t('toast.orkInvalid'));
  }
}
