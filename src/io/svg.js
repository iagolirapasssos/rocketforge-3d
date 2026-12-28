/**
 * Exports every fin set as a 1:1 SVG cutting template (laser cutter / printer), with a
 * 100 mm calibration bar.
 */
import { componentsOfType } from '../core/components.js';
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { analyzeFinGeometry } from '../physics/fin-geometry.js';
import { showToast } from '../ui/modals.js';
import { componentLabel } from '../ui/component-tree.js';
import { downloadBlob } from './download.js';

export function exportFinsSVG() {
  const sets = componentsOfType(state.config, 'finset');
  if (!sets.length) { showToast(t('toast.noFins')); return; }
  let y = 12;
  let width = 130;
  let body = '';
  for (const fin of sets) {
    const g = analyzeFinGeometry(fin);
    const minX = Math.min(...g.pts.map(p => p[0]));
    const rowH = (g.span + g.depth) * 10 + 16;
    body += `<text x="10" y="${y + 3}" font-size="3.5" fill="#000000" font-family="monospace">${escapeXml(componentLabel(fin))} (${fin.count}x, ${fin.thickness} mm)</text>\n`;
    for (let i = 0; i < fin.count; i++) {
      const ox = 10 + i * ((g.maxX - minX) * 10 + 15) - minX * 10;
      const base = y + 8 + g.span * 10;
      const d = g.pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${(ox + p[0] * 10).toFixed(2)},${(base - p[1] * 10).toFixed(2)}`).join(' ') + ' Z';
      body += `<path d="${d}" fill="none" stroke="#ff0000" stroke-width="0.1" />\n`;
      width = Math.max(width, ox + g.maxX * 10 + 10);
    }
    y += rowH + 8;
  }
  const h = Math.ceil(y + 18);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(width)}mm" height="${h}mm" viewBox="0 0 ${Math.ceil(width)} ${h}">
${body}<line x1="10" y1="${h - 8}" x2="110" y2="${h - 8}" stroke="#0000ff" stroke-width="0.3" />
<text x="10" y="${h - 11}" font-size="3.8" fill="#0000ff" font-family="monospace">${escapeXml(t('svg.calibration'))}</text>
</svg>`;
  downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'rocketforge_fins_1to1_mm.svg');
  showToast(t('toast.svgExported'));
}

function escapeXml(s) {
  return String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
}
