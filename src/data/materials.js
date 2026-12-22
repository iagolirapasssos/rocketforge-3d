/**
 * Banco de dados de materiais (densidade e aparência PBR), acabamentos superficiais e texturas.
 */
export const MATERIALS = {
  matte:      { name: 'Pintura Fosca',      density: 0.95, roughness: 0.82, metalness: 0.05 },
  glossy:     { name: 'Plástico / Verniz',  density: 1.05, roughness: 0.16, metalness: 0.08 },
  aluminum:   { name: 'Alumínio Escovado',  density: 2.70, roughness: 0.28, metalness: 0.86 },
  carbon:     { name: 'Fibra de Carbono',   density: 1.55, roughness: 0.32, metalness: 0.28 },
  kraft:      { name: 'Papelão Kraft',      density: 0.72, roughness: 0.90, metalness: 0.02 },
  fiberglass: { name: 'Fibra de Vidro',     density: 1.85, roughness: 0.38, metalness: 0.10 },
  pvc:        { name: 'Tubo PVC',           density: 1.38, roughness: 0.30, metalness: 0.05 },
  pet:        { name: 'Garrafa PET',        density: 1.38, roughness: 0.08, metalness: 0.04, transparent: true, opacity: 0.45 }
};

export const SURFACE_FINISH = {
  rough:    { name: 'Áspero (500 µm)',          cdMult: 1.18, rough: 0.88, clearcoat: 0.0 },
  matte:    { name: 'Fosco (150 µm)',           cdMult: 1.07, rough: 0.62, clearcoat: 0.1 },
  regular:  { name: 'Pintura Regular (60 µm)',  cdMult: 1.00, rough: 0.32, clearcoat: 0.4 },
  polished: { name: 'Polido / Verniz (2 µm)',   cdMult: 0.88, rough: 0.12, clearcoat: 1.0 }
};

export const TEXTURE_PRESETS = [
  { v: 'none',      l: 'Lisa (Cor Sólida)' },
  { v: 'carbon',    l: 'Fibra de Carbono 3K' },
  { v: 'brushed',   l: 'Alumínio Escovado' },
  { v: 'nasa',      l: 'Faixas NASA' },
  { v: 'checkered', l: 'Quadriculado V-2' },
  { v: 'rivets',    l: 'Chapa com Rebites' },
  { v: 'custom',    l: 'Imagem Personalizada' }
];
