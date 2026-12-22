/**
 * Foguetes prontos (presets) e perfis de aletas livres.
 */
export const PRESETS = {
  coca_vinegar: {
    name: 'Coca-Cola 2L RefPET (Vinagre + Bicarbonato)',
    propulsionMode: 'vinegar',
    finish: 'polished',
    nose:      { profile: 'vonkarman', length: 22.0, diameter: 9.6, color: '#dc2626', material: 'glossy', texture: 'none', wallThickness: 0.7, ballast: 105 },
    body:      { isRefPET: true, length: 35.0, diameter: 9.6, material: 'pet', color: '#e0f2fe', texture: 'none', wallThickness: 1.1 },
    boattail:  { enabled: true, length: 5.5, rearDia: 2.87, color: '#b91c1c', material: 'glossy' },
    fins:      { mode: 'trapezoidal', count: 3, rootChord: 11.0, tipChord: 4.5, span: 8.2, sweep: 5.2, thickness: 1.8, posFromBase: 1.5, rotationDeg: 0, color: '#0f172a', material: 'carbon', texture: 'carbon', points: [[0,0],[5.2,8.2],[9.7,8.2],[11.0,0]] },
    upperfins: { enabled: false, count: 3, rootChord: 6.0, tipChord: 2.5, span: 3.8, sweep: 3.0, thickness: 1.8, posFromTip: 28.0, rotationDeg: 60, color: '#38bdf8', material: 'carbon', texture: 'none' },
    motor:     { id: 'C6-5' },
    pet:       { volumeL: 2.06, waterPct: 37, pressurePSI: 200, nozzleMm: 21.5, dryMassG: 97, vinegarAcidity: 8, vinegarML: 760, bakingSodaG: 85 },
    chute:     { enabled: false, diameter: 55.0, cd: 0.85, deployMode: 'apogee', color: '#f43f5e', launchLug: true },
    payload:   { mass: 0, posFromTip: 8.0 },
    env:       { elevationAngle: 42, windSpeed: 0.0, rodLength: 1.2, vacuum: false }
  },
  coca_water: {
    name: 'Coca-Cola 2L RefPET (Água + Ar 200 PSI)',
    propulsionMode: 'pet',
    finish: 'polished',
    nose:      { profile: 'vonkarman', length: 22.0, diameter: 9.6, color: '#ef4444', material: 'glossy', texture: 'none', wallThickness: 0.7, ballast: 105 },
    body:      { isRefPET: true, length: 35.0, diameter: 9.6, material: 'pet', color: '#e0f2fe', texture: 'none', wallThickness: 1.1 },
    boattail:  { enabled: true, length: 5.5, rearDia: 2.87, color: '#dc2626', material: 'glossy' },
    fins:      { mode: 'trapezoidal', count: 3, rootChord: 11.0, tipChord: 4.5, span: 8.2, sweep: 5.0, thickness: 1.6, posFromBase: 1.5, rotationDeg: 0, color: '#1e293b', material: 'carbon', texture: 'carbon', points: [[0,0],[5.0,8.2],[9.5,8.2],[11.0,0]] },
    upperfins: { enabled: false, count: 3, rootChord: 6.0, tipChord: 2.5, span: 3.8, sweep: 3.0, thickness: 1.8, posFromTip: 28.0, rotationDeg: 60, color: '#38bdf8', material: 'carbon', texture: 'none' },
    motor:     { id: 'C6-5' },
    pet:       { volumeL: 2.06, waterPct: 36, pressurePSI: 200, nozzleMm: 21.5, dryMassG: 97, vinegarAcidity: 8, vinegarML: 760, bakingSodaG: 85 },
    chute:     { enabled: false, diameter: 55.0, cd: 0.85, deployMode: 'apogee', color: '#38bdf8', launchLug: true },
    payload:   { mass: 0, posFromTip: 8.0 },
    env:       { elevationAngle: 42, windSpeed: 0.0, rodLength: 1.2, vacuum: false }
  },
  pet_600: {
    name: 'Recorde PET 600m (Spliced 8L)',
    propulsionMode: 'pet',
    finish: 'polished',
    nose:      { profile: 'vonkarman', length: 26.0, diameter: 8.8, color: '#f97316', material: 'glossy', texture: 'none', wallThickness: 0.8, ballast: 270 },
    body:      { isRefPET: false, length: 112.0, diameter: 8.8, material: 'pet', color: '#cbd5e1', texture: 'none', wallThickness: 0.9 },
    boattail:  { enabled: true, length: 6.0, rearDia: 2.9, color: '#334155', material: 'carbon' },
    fins:      { mode: 'trapezoidal', count: 3, rootChord: 14.0, tipChord: 5.0, span: 9.5, sweep: 7.5, thickness: 1.8, posFromBase: 1.0, rotationDeg: 0, color: '#0f172a', material: 'carbon', texture: 'carbon', points: [[0,0],[7.5,9.5],[12.5,9.5],[14.0,0]] },
    upperfins: { enabled: false, count: 3, rootChord: 6.0, tipChord: 2.5, span: 4.0, sweep: 3.0, thickness: 1.8, posFromTip: 35.0, rotationDeg: 60, color: '#38bdf8', material: 'carbon', texture: 'none' },
    motor:     { id: 'F42-8' },
    pet:       { volumeL: 8.0, waterPct: 38, pressurePSI: 200, nozzleMm: 22.0, dryMassG: 240, vinegarAcidity: 8, vinegarML: 2800, bakingSodaG: 310 },
    chute:     { enabled: false, diameter: 75.0, cd: 0.85, deployMode: 'apogee', color: '#f97316', launchLug: true },
    payload:   { mass: 0, posFromTip: 10.0 },
    env:       { elevationAngle: 42, windSpeed: 0.0, rodLength: 1.5, vacuum: false }
  },
  mobfog: {
    name: 'PET Escolar MOBFOG (80 PSI)',
    propulsionMode: 'pet',
    finish: 'regular',
    nose:      { profile: 'ogive', length: 16.0, diameter: 9.6, color: '#22c55e', material: 'glossy', texture: 'none', wallThickness: 0.9, ballast: 70 },
    body:      { isRefPET: true, length: 35.0, diameter: 9.6, material: 'pet', color: '#bae6fd', texture: 'none', wallThickness: 0.6 },
    boattail:  { enabled: true, length: 5.0, rearDia: 2.87, color: '#16a34a', material: 'glossy' },
    fins:      { mode: 'freeform', count: 4, rootChord: 11.0, tipChord: 4.5, span: 8.5, sweep: 4.5, thickness: 2.5, posFromBase: 2.0, rotationDeg: 0, color: '#15803d', material: 'pvc', texture: 'none', points: [[0,0],[4.5,8.5],[9.0,8.5],[11.0,0]] },
    upperfins: { enabled: false, count: 4, rootChord: 5.0, tipChord: 2.0, span: 3.0, sweep: 2.5, thickness: 2.0, posFromTip: 24.0, rotationDeg: 45, color: '#38bdf8', material: 'pvc', texture: 'none' },
    motor:     { id: 'C6-5' },
    pet:       { volumeL: 2.0, waterPct: 35, pressurePSI: 80, nozzleMm: 21.5, dryMassG: 54, vinegarAcidity: 6, vinegarML: 700, bakingSodaG: 60 },
    chute:     { enabled: false, diameter: 60.0, cd: 0.85, deployMode: 'apogee', color: '#38bdf8', launchLug: true },
    payload:   { mass: 0, posFromTip: 9.0 },
    env:       { elevationAngle: 45, windSpeed: 1.0, rodLength: 0.9, vacuum: false }
  },
  intermediario: {
    name: 'Sólido Intermediário C6-5',
    propulsionMode: 'solid',
    finish: 'regular',
    nose:      { profile: 'ogive', length: 14.0, diameter: 3.4, color: '#0ea5e9', material: 'glossy', texture: 'none', wallThickness: 1.5, ballast: 15 },
    body:      { isRefPET: false, length: 42.0, diameter: 3.4, material: 'kraft', color: '#f8fafc', texture: 'nasa', wallThickness: 1.0 },
    boattail:  { enabled: false, length: 4.0, rearDia: 2.0, color: '#0284c7', material: 'matte' },
    fins:      { mode: 'trapezoidal', count: 4, rootChord: 7.5, tipChord: 3.2, span: 5.8, sweep: 3.2, thickness: 2.2, posFromBase: 0.8, rotationDeg: 0, color: '#0284c7', material: 'carbon', texture: 'carbon', points: [[0,0],[3.2,5.8],[6.4,5.8],[7.5,0]] },
    upperfins: { enabled: false, count: 4, rootChord: 4.0, tipChord: 1.5, span: 2.5, sweep: 2.0, thickness: 1.8, posFromTip: 22.0, rotationDeg: 45, color: '#38bdf8', material: 'carbon', texture: 'none' },
    motor:     { id: 'C6-5' },
    pet:       { volumeL: 2.0, waterPct: 35, pressurePSI: 80, nozzleMm: 21.5, dryMassG: 54, vinegarAcidity: 8, vinegarML: 760, bakingSodaG: 85 },
    chute:     { enabled: true, diameter: 42.0, cd: 0.85, deployMode: 'apogee', color: '#f43f5e', launchLug: true },
    payload:   { mass: 12.0, posFromTip: 15.0 },
    env:       { elevationAngle: 86, windSpeed: 2.0, rodLength: 1.2, vacuum: false }
  },
  potencia: {
    name: 'Sólido Alta Potência F42-8',
    propulsionMode: 'solid',
    finish: 'polished',
    nose:      { profile: 'vonkarman', length: 24.0, diameter: 5.6, color: '#1e293b', material: 'carbon', texture: 'carbon', wallThickness: 2.0, ballast: 55 },
    body:      { isRefPET: false, length: 78.0, diameter: 5.6, material: 'fiberglass', color: '#f1f5f9', texture: 'checkered', wallThickness: 1.6 },
    boattail:  { enabled: true, length: 5.5, rearDia: 3.4, color: '#f97316', material: 'aluminum' },
    fins:      { mode: 'trapezoidal', count: 3, rootChord: 13.0, tipChord: 5.0, span: 8.5, sweep: 6.0, thickness: 3.0, posFromBase: 1.0, rotationDeg: 0, color: '#f97316', material: 'carbon', texture: 'carbon', points: [[0,0],[6.0,8.5],[11.0,8.5],[13.0,0]] },
    upperfins: { enabled: false, count: 3, rootChord: 6.0, tipChord: 2.5, span: 3.5, sweep: 3.0, thickness: 2.2, posFromTip: 32.0, rotationDeg: 60, color: '#f97316', material: 'carbon', texture: 'none' },
    motor:     { id: 'F42-8' },
    pet:       { volumeL: 2.0, waterPct: 35, pressurePSI: 80, nozzleMm: 21.5, dryMassG: 54, vinegarAcidity: 8, vinegarML: 760, bakingSodaG: 85 },
    chute:     { enabled: true, diameter: 75.0, cd: 0.95, deployMode: 'apogee', color: '#eab308', launchLug: true },
    payload:   { mass: 45.0, posFromTip: 25.0 },
    env:       { elevationAngle: 88, windSpeed: 3.0, rodLength: 2.0, vacuum: false }
  }
};

export const FREEFORM_FIN_PRESETS = {
  mobfog:   { name: 'Trapezoidal', pts: [[0,0],[5.2,8.2],[9.7,8.2],[11.0,0]] },
  delta:    { name: 'Delta',       pts: [[0,0],[9.0,8.0],[11.0,0]] },
  swept:    { name: 'Enflechada',  pts: [[0,0],[6.5,7.8],[10.8,7.8],[7.8,0]] },
  elliptic: { name: 'Elíptica',    pts: [[0,0],[1.2,4.2],[3.5,7.2],[6.5,7.2],[8.8,4.2],[10.0,0]] }
};
