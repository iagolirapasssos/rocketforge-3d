// Cenários de teste da física. Usados para gerar o "golden" (a partir do index.html original)
// e para comparar a versão modular. Cada cenário parte de um preset e muda alguns parâmetros.
export const SCENARIOS = [];
const PRESET_IDS = ['coca_vinegar', 'coca_water', 'pet_600', 'mobfog', 'intermediario', 'potencia'];
for (const id of PRESET_IDS) {
  SCENARIOS.push({ name: `${id} padrão`, preset: id, patch: {} });
  SCENARIOS.push({ name: `${id} 45° vácuo`, preset: id, patch: { env: { elevationAngle: 45, vacuum: true } } });
  SCENARIOS.push({ name: `${id} vento 6 m/s sem paraquedas`, preset: id, patch: { env: { windSpeed: 6 }, chute: { enabled: false } } });
  SCENARIOS.push({ name: `${id} lastro 60 g`, preset: id, patch: { nose: { ballast: 60 } } });
}

export function applyPatch(cfg, patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) applyPatch(cfg[k], v);
    else cfg[k] = v;
  }
  return cfg;
}

// Reduz o resultado a algo pequeno e estável para guardar no golden.
export function digest(aero, sim) {
  const round = (x) => (typeof x === 'number' ? Number(x.toPrecision(12)) : x);
  const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, round(o[k])]));
  const aeroKeys = Object.keys(aero).filter(k => typeof aero[k] === 'number').sort();
  const step = Math.max(1, Math.floor(sim.simData.length / 40));
  return {
    aero: pick(aero, aeroKeys),
    summary: Object.fromEntries(Object.entries(sim.simSummary).map(([k, v]) => [k, round(v)])),
    events: Object.fromEntries(Object.entries(sim.simEvents).map(([k, v]) => [k, round(v)])),
    samples: sim.simData.length,
    track: sim.simData.filter((_, i) => i % step === 0).map(d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, round(v)]))),
  };
}
