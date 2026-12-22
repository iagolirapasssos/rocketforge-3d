/**
 * Exports the flight telemetry as CSV (column names in the current language).
 */
import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';
import { downloadBlob } from './download.js';

export function exportCSV() {
  if (!state.simData.length) runFlightSimulation();
  const cols = ['csv.time', 'csv.altitude', 'csv.distance', 'csv.speed', 'csv.mach', 'csv.accel', 'csv.thrust', 'csv.phase'].map(k => t(k));
  let csv = cols.join(',') + '\n';
  for (const d of state.simData) {
    csv += `${d.t.toFixed(3)},${d.y.toFixed(3)},${d.x.toFixed(3)},${d.speed.toFixed(3)},${d.mach.toFixed(4)},${d.accG.toFixed(3)},${d.thrust.toFixed(3)},${t(`phase.${d.phase}`)}\n`;
  }
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'RocketForge3D_telemetry.csv');
}
