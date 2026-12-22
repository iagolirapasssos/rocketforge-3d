/**
 * Motores sólidos comerciais (curvas de empuxo estilo RASP/OpenRocket).
 */
export const MOTORS = {
  'A8-3':  { name: 'Estes A8-3',    diameter: 1.8, length: 7.0,  totalMass: 16.2,  propMass: 3.1,  delay: 3.0, burnTime: 0.50, curve: [[0,0],[0.05,9.5],[0.12,8.2],[0.25,4.6],[0.42,3.8],[0.50,0]] },
  'B6-4':  { name: 'Estes B6-4',    diameter: 1.8, length: 7.0,  totalMass: 20.1,  propMass: 6.2,  delay: 4.0, burnTime: 0.85, curve: [[0,0],[0.06,12.1],[0.18,9.8],[0.35,5.8],[0.70,5.2],[0.85,0]] },
  'C6-5':  { name: 'Estes C6-5',    diameter: 1.8, length: 7.0,  totalMass: 25.8,  propMass: 12.5, delay: 5.0, burnTime: 1.60, curve: [[0,0],[0.08,14.1],[0.20,10.5],[0.35,6.0],[1.45,5.4],[1.60,0]] },
  'D12-5': { name: 'Estes D12-5',   diameter: 2.4, length: 7.0,  totalMass: 43.1,  propMass: 21.1, delay: 5.0, burnTime: 1.65, curve: [[0,0],[0.10,29.7],[0.25,21.0],[0.45,11.5],[1.50,9.8],[1.65,0]] },
  'E12-6': { name: 'Estes E12-6',   diameter: 2.4, length: 9.5,  totalMass: 60.4,  propMass: 35.9, delay: 6.0, burnTime: 2.45, curve: [[0,0],[0.12,33.0],[0.30,19.5],[0.60,12.2],[2.25,10.6],[2.45,0]] },
  'F42-8': { name: 'Aerotech F42-8',diameter: 2.9, length: 12.4, totalMass: 108.0, propMass: 52.0, delay: 8.0, burnTime: 1.30, curve: [[0,0],[0.08,58.0],[0.25,52.0],[0.75,44.0],[1.15,35.0],[1.30,0]] }
};
