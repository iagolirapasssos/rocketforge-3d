/**
 * Exportação dos dados de telemetria em CSV.
 */
import { state } from '../core/state.js';
import { downloadBlob } from './download.js';
import { runFlightSimulation } from '../physics/flight-simulation.js';

export function exportCSV() {
  if (!state.simData.length) runFlightSimulation();
  let csv = 'Tempo(s),Altitude(m),DistanciaX(m),Velocidade(m/s),Mach,Aceleracao(G),Empuxo(N),Fase\n';
  for (const d of state.simData) csv += `${d.t.toFixed(3)},${d.y.toFixed(3)},${d.x.toFixed(3)},${d.speed.toFixed(3)},${d.mach.toFixed(4)},${d.accG.toFixed(3)},${d.thrust.toFixed(3)},${d.phase}\n`;
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'RocketForge3D_Telemetria.csv');
}
