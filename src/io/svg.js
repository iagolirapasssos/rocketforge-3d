/**
 * Exportação das aletas em SVG (gabarito de corte em escala 1:1).
 */
import { state } from '../core/state.js';
import { downloadBlob } from './download.js';
import { showToast } from '../ui/modals.js';

export function exportFinsSVG() {
  const fg = state.aeroMetrics.finGeom;
  const wMM = Math.ceil((fg.rootChord * 10 + 18) * state.config.fins.count + 20);
  const hMM = Math.ceil(fg.span * 10 + 42);
  let paths = '';
  for (let i = 0; i < state.config.fins.count; i++) {
    const ox = 10 + i * (fg.rootChord * 10 + 15);
    const d = fg.pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${(ox + p[0] * 10).toFixed(2)},${(hMM - 22 - p[1] * 10).toFixed(2)}`).join(' ') + ' Z';
    paths += `<path d="${d}" fill="none" stroke="#ff0000" stroke-width="0.1" />\n`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wMM}mm" height="${hMM}mm" viewBox="0 0 ${wMM} ${hMM}">
        ${paths}
        <line x1="10" y1="${hMM - 8}" x2="110" y2="${hMM - 8}" stroke="#0000ff" stroke-width="0.3" />
        <text x="10" y="${hMM - 11}" font-size="3.8" fill="#0000ff" font-family="monospace">CALIBRACAO 100.0 mm (ESCALA 1:1)</text>
      </svg>`;
  downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'aletas_corte_laser_1to1_mm.svg');
  showToast('Molde SVG das aletas (1:1 mm) exportado.');
}
