/**
 * Ready-made rockets. Each preset is a full rocket design (see src/core/components.js).
 * Lengths in cm, masses in g. Preset names shown in the menu come from the i18n files (preset.<key>).
 */
export const PRESETS = {
  coca_vinegar: {
    name: '',
    nameKey: 'preset.coca_vinegar',
    propulsionMode: 'vinegar',
    finish: 'polished',
    components: [
      {
        id: 'nosecone-4',
        type: 'nosecone',
        name: '',
        profile: 'vonkarman',
        length: 22,
        diameter: 9.6,
        autoDiameter: true,
        wallThickness: 0.5,
        material: 'glossy',
        color: '#dc2626',
        texture: 'auto',
        ballast: 50,
        children: []
      },
      {
        id: 'bodytube-5',
        type: 'bodytube',
        name: '',
        nameKey: 'part.petBottle',
        length: 35,
        diameter: 9.6,
        wallThickness: 0.6,
        material: 'pet',
        color: '#e0f2fe',
        texture: 'auto',
        style: 'refpet',
        children: [
          {
            id: 'parachute-3',
            type: 'parachute',
            name: '',
            enabled: false,
            diameter: 55,
            cd: 0.85,
            deployMode: 'apogee',
            deployDelay: 0,
            packedLength: 4,
            positionRef: 'top',
            offset: 7.800000000000001,
            color: '#f43f5e'
          }
        ]
      },
      {
        id: 'skirt-7',
        type: 'bodytube',
        name: '',
        nameKey: 'part.skirt',
        length: 12,
        diameter: 9.6,
        autoDiameter: true,
        wallThickness: 0.3,
        material: 'pet',
        color: '#e0f2fe',
        texture: 'auto',
        style: 'tube',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 3,
            rootChord: 12,
            tipChord: 5,
            span: 9,
            sweep: 6,
            thickness: 1,
            positionRef: 'bottom',
            offset: 0,
            rotationDeg: 0,
            material: 'carbon',
            color: '#0f172a',
            texture: 'carbon',
            points: [[0, 0], [6, 9], [11, 9], [12, 0]]
          }
        ]
      }
    ],
    motor: {
      id: 'Estes C6',
      delay: 5,
      overhang: 0
    },
    pet: {
      volumeL: 2.06,
      waterPct: 37,
      pressurePSI: 200,
      nozzleMm: 21.5,
      dryMassG: 97,
      vinegarAcidity: 8,
      vinegarML: 760,
      bakingSodaG: 70
    },
    env: {
      elevationAngle: 42,
      windSpeed: 0,
      rodLength: 1.2,
      vacuum: false
    },
    formatVersion: 3,
    stages: [
      {
        name: '',
        separationEvent: 'ejection',
        separationDelay: 0
      }
    ]
  },
  coca_water: {
    name: '',
    nameKey: 'preset.coca_water',
    propulsionMode: 'pet',
    finish: 'polished',
    components: [
      {
        id: 'nosecone-4',
        type: 'nosecone',
        name: '',
        profile: 'vonkarman',
        length: 22,
        diameter: 9.6,
        autoDiameter: true,
        wallThickness: 0.5,
        material: 'glossy',
        color: '#ef4444',
        texture: 'auto',
        ballast: 50,
        children: []
      },
      {
        id: 'bodytube-5',
        type: 'bodytube',
        name: '',
        nameKey: 'part.petBottle',
        length: 35,
        diameter: 9.6,
        wallThickness: 0.6,
        material: 'pet',
        color: '#e0f2fe',
        texture: 'auto',
        style: 'refpet',
        children: [
          {
            id: 'parachute-3',
            type: 'parachute',
            name: '',
            enabled: false,
            diameter: 55,
            cd: 0.85,
            deployMode: 'apogee',
            deployDelay: 0,
            packedLength: 4,
            positionRef: 'top',
            offset: 7.800000000000001,
            color: '#38bdf8'
          }
        ]
      },
      {
        id: 'skirt-7',
        type: 'bodytube',
        name: '',
        nameKey: 'part.skirt',
        length: 12,
        diameter: 9.6,
        autoDiameter: true,
        wallThickness: 0.3,
        material: 'pet',
        color: '#e0f2fe',
        texture: 'auto',
        style: 'tube',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 3,
            rootChord: 12,
            tipChord: 5,
            span: 9,
            sweep: 6,
            thickness: 1,
            positionRef: 'bottom',
            offset: 0,
            rotationDeg: 0,
            material: 'carbon',
            color: '#1e293b',
            texture: 'carbon',
            points: [[0, 0], [6, 9], [11, 9], [12, 0]]
          }
        ]
      }
    ],
    motor: {
      id: 'Estes C6',
      delay: 5,
      overhang: 0
    },
    pet: {
      volumeL: 2.06,
      waterPct: 36,
      pressurePSI: 200,
      nozzleMm: 21.5,
      dryMassG: 97,
      vinegarAcidity: 8,
      vinegarML: 760,
      bakingSodaG: 70
    },
    env: {
      elevationAngle: 42,
      windSpeed: 0,
      rodLength: 1.2,
      vacuum: false
    },
    formatVersion: 3,
    stages: [
      {
        name: '',
        separationEvent: 'ejection',
        separationDelay: 0
      }
    ]
  },
  pet_600: {
    name: '',
    nameKey: 'preset.pet_600',
    propulsionMode: 'pet',
    finish: 'polished',
    components: [
      {
        id: 'nosecone-4',
        type: 'nosecone',
        name: '',
        profile: 'vonkarman',
        length: 26,
        diameter: 8.8,
        autoDiameter: true,
        wallThickness: 0.8,
        material: 'glossy',
        color: '#f97316',
        texture: 'auto',
        ballast: 30,
        children: []
      },
      {
        id: 'bodytube-5',
        type: 'bodytube',
        name: '',
        length: 112,
        diameter: 8.8,
        wallThickness: 0.9,
        material: 'pet',
        color: '#cbd5e1',
        texture: 'auto',
        style: 'tube',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 3,
            rootChord: 14,
            tipChord: 5,
            span: 9.5,
            sweep: 7.5,
            thickness: 1.8,
            positionRef: 'bottom',
            offset: -1,
            rotationDeg: 0,
            material: 'carbon',
            color: '#0f172a',
            texture: 'carbon',
            points: [[0, 0], [7.5, 9.5], [12.5, 9.5], [14, 0]]
          },
          {
            id: 'launchlug-2',
            type: 'launchlug',
            name: '',
            length: 5,
            diameter: 0.8,
            positionRef: 'bottom',
            offset: -47.9,
            angleDeg: 0,
            color: '#94a3b8'
          },
          {
            id: 'parachute-3',
            type: 'parachute',
            name: '',
            enabled: false,
            diameter: 75,
            cd: 0.85,
            deployMode: 'apogee',
            deployDelay: 0,
            packedLength: 4,
            positionRef: 'top',
            offset: 10,
            color: '#f97316'
          }
        ]
      },
      {
        id: 'transition-6',
        type: 'transition',
        name: '',
        nameKey: 'part.bottleNeck',
        shape: 'conical',
        length: 6,
        foreDiameter: 8.8,
        autoForeDiameter: true,
        aftDiameter: 2.9,
        wallThickness: 1,
        material: 'carbon',
        color: '#334155',
        texture: 'auto',
        children: []
      }
    ],
    motor: {
      id: 'AeroTech F42T/L',
      delay: 8,
      overhang: 0
    },
    pet: {
      volumeL: 8,
      waterPct: 38,
      pressurePSI: 200,
      nozzleMm: 22,
      dryMassG: 60,
      vinegarAcidity: 8,
      vinegarML: 2800,
      bakingSodaG: 310
    },
    env: {
      elevationAngle: 42,
      windSpeed: 0,
      rodLength: 1.5,
      vacuum: false
    },
    formatVersion: 3,
    stages: [
      {
        name: '',
        separationEvent: 'ejection',
        separationDelay: 0
      }
    ]
  },
  mobfog: {
    name: '',
    nameKey: 'preset.mobfog',
    propulsionMode: 'pet',
    finish: 'regular',
    components: [
      {
        id: 'nosecone-4',
        type: 'nosecone',
        name: '',
        profile: 'ogive',
        length: 15,
        diameter: 9.6,
        autoDiameter: true,
        wallThickness: 0.4,
        material: 'glossy',
        color: '#22c55e',
        texture: 'auto',
        ballast: 50,
        children: []
      },
      {
        id: 'bodytube-5',
        type: 'bodytube',
        name: '',
        nameKey: 'part.petBottle',
        length: 30,
        diameter: 9.6,
        wallThickness: 0.3,
        material: 'pet',
        color: '#bae6fd',
        texture: 'auto',
        style: 'petbottle',
        children: [
          {
            id: 'parachute-3',
            type: 'parachute',
            name: '',
            enabled: false,
            diameter: 60,
            cd: 0.85,
            deployMode: 'apogee',
            deployDelay: 0,
            packedLength: 4,
            positionRef: 'top',
            offset: 7.800000000000001,
            color: '#38bdf8'
          }
        ]
      },
      {
        id: 'skirt-7',
        type: 'bodytube',
        name: '',
        nameKey: 'part.skirt',
        length: 12,
        diameter: 9.6,
        autoDiameter: true,
        wallThickness: 0.3,
        material: 'pet',
        color: '#bae6fd',
        texture: 'auto',
        style: 'tube',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 3,
            rootChord: 12,
            tipChord: 5,
            span: 9,
            sweep: 6,
            thickness: 1,
            positionRef: 'bottom',
            offset: 0,
            rotationDeg: 0,
            material: 'pvc',
            color: '#15803d',
            texture: 'auto',
            points: [[0, 0], [6, 9], [11, 9], [12, 0]]
          }
        ]
      }
    ],
    motor: {
      id: 'Estes C6',
      delay: 5,
      overhang: 0
    },
    pet: {
      volumeL: 2,
      waterPct: 35,
      pressurePSI: 80,
      nozzleMm: 21.5,
      dryMassG: 48,
      vinegarAcidity: 6,
      vinegarML: 700,
      bakingSodaG: 60
    },
    env: {
      elevationAngle: 45,
      windSpeed: 1,
      rodLength: 0.9,
      vacuum: false
    },
    formatVersion: 3,
    stages: [
      {
        name: '',
        separationEvent: 'ejection',
        separationDelay: 0
      }
    ]
  },
  intermediario: {
    name: '',
    nameKey: 'preset.intermediario',
    propulsionMode: 'solid',
    finish: 'regular',
    components: [
      {
        id: 'nosecone-5',
        type: 'nosecone',
        name: '',
        profile: 'ogive',
        length: 14,
        diameter: 3.4,
        autoDiameter: true,
        wallThickness: 1.5,
        material: 'glossy',
        color: '#0ea5e9',
        texture: 'auto',
        ballast: 15,
        children: []
      },
      {
        id: 'bodytube-6',
        type: 'bodytube',
        name: '',
        length: 42,
        diameter: 3.4,
        wallThickness: 1,
        material: 'kraft',
        color: '#f8fafc',
        texture: 'nasa',
        style: 'tube',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 4,
            rootChord: 7.5,
            tipChord: 3.2,
            span: 5.8,
            sweep: 3.2,
            thickness: 2.2,
            positionRef: 'bottom',
            offset: -0.8,
            rotationDeg: 0,
            material: 'carbon',
            color: '#0284c7',
            texture: 'carbon',
            points: [[0, 0], [3.2, 5.8], [6.4, 5.8], [7.5, 0]]
          },
          {
            id: 'launchlug-2',
            type: 'launchlug',
            name: '',
            length: 5,
            diameter: 0.8,
            positionRef: 'bottom',
            offset: -16.4,
            angleDeg: 0,
            color: '#94a3b8'
          },
          {
            id: 'mass-3',
            type: 'mass',
            name: '',
            nameKey: 'part.payload',
            kind: 'payload',
            mass: 12,
            length: 3,
            positionRef: 'top',
            offset: 1,
            color: '#14b8a6'
          },
          {
            id: 'parachute-4',
            type: 'parachute',
            name: '',
            enabled: true,
            diameter: 42,
            cd: 0.85,
            deployMode: 'apogee',
            deployDelay: 0,
            packedLength: 4,
            positionRef: 'top',
            offset: 9.76,
            color: '#f43f5e'
          }
        ]
      }
    ],
    motor: {
      id: 'Estes C6',
      delay: 5,
      overhang: 0
    },
    pet: {
      volumeL: 2,
      waterPct: 35,
      pressurePSI: 80,
      nozzleMm: 21.5,
      dryMassG: 54,
      vinegarAcidity: 8,
      vinegarML: 760,
      bakingSodaG: 70
    },
    env: {
      elevationAngle: 86,
      windSpeed: 2,
      rodLength: 1.2,
      vacuum: false
    },
    formatVersion: 3,
    stages: [
      {
        name: '',
        separationEvent: 'ejection',
        separationDelay: 0
      }
    ]
  },
  potencia: {
    name: '',
    nameKey: 'preset.potencia',
    propulsionMode: 'solid',
    finish: 'polished',
    components: [
      {
        id: 'nosecone-5',
        type: 'nosecone',
        name: '',
        profile: 'vonkarman',
        length: 24,
        diameter: 5.6,
        autoDiameter: true,
        wallThickness: 2,
        material: 'carbon',
        color: '#1e293b',
        texture: 'carbon',
        ballast: 55,
        children: []
      },
      {
        id: 'bodytube-6',
        type: 'bodytube',
        name: '',
        length: 78,
        diameter: 5.6,
        wallThickness: 1.6,
        material: 'fiberglass',
        color: '#f1f5f9',
        texture: 'checkered',
        style: 'tube',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 3,
            rootChord: 13,
            tipChord: 5,
            span: 8.5,
            sweep: 6,
            thickness: 3,
            positionRef: 'bottom',
            offset: -1,
            rotationDeg: 0,
            material: 'carbon',
            color: '#f97316',
            texture: 'carbon',
            points: [[0, 0], [6, 8.5], [11, 8.5], [13, 0]]
          },
          {
            id: 'launchlug-2',
            type: 'launchlug',
            name: '',
            length: 5,
            diameter: 0.8,
            positionRef: 'bottom',
            offset: -32.6,
            angleDeg: 0,
            color: '#94a3b8'
          },
          {
            id: 'mass-3',
            type: 'mass',
            name: '',
            nameKey: 'part.payload',
            kind: 'payload',
            mass: 45,
            length: 3,
            positionRef: 'top',
            offset: 1,
            color: '#14b8a6'
          },
          {
            id: 'parachute-4',
            type: 'parachute',
            name: '',
            enabled: true,
            diameter: 75,
            cd: 0.95,
            deployMode: 'apogee',
            deployDelay: 0,
            packedLength: 4,
            positionRef: 'top',
            offset: 10,
            color: '#eab308'
          }
        ]
      },
      {
        id: 'transition-7',
        type: 'transition',
        name: '',
        nameKey: 'part.boattail',
        shape: 'conical',
        length: 5.5,
        foreDiameter: 5.6,
        autoForeDiameter: true,
        aftDiameter: 3.4,
        wallThickness: 1,
        material: 'aluminum',
        color: '#f97316',
        texture: 'auto',
        children: []
      }
    ],
    motor: {
      id: 'AeroTech F42T/L',
      delay: 8,
      overhang: 0
    },
    pet: {
      volumeL: 2,
      waterPct: 35,
      pressurePSI: 80,
      nozzleMm: 21.5,
      dryMassG: 54,
      vinegarAcidity: 8,
      vinegarML: 760,
      bakingSodaG: 70
    },
    env: {
      elevationAngle: 88,
      windSpeed: 3,
      rodLength: 2,
      vacuum: false
    },
    formatVersion: 3,
    stages: [
      {
        name: '',
        separationEvent: 'ejection',
        separationDelay: 0
      }
    ]
  },
  // One 2 L bottle pushed to the ranges of the national records: 300 PSI (a bottle bursts near 160, so this
  // needs a reinforced one), a very smooth rocket (Cd 0.12, set by hand) and a 5 m/s tail wind.
  single: {"formatVersion": 3, "name": "", "nameKey": "preset.single", "propulsionMode": "vinegar", "finish": "polished", "components": [{"type": "nosecone", "profile": "haack", "shapeParameter": 0, "length": 16, "diameter": 10.5, "autoDiameter": false, "ballast": 0, "filled": false, "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 5, "type": "mass", "kind": "ballast", "nameKey": "kit.sinkers", "mass": 130, "length": 0.83, "packedDiameter": 5.33, "color": "#6b7280", "kit": {"weight": "sinkers", "built": {"color": "#6b7280"}}, "id": "mass-mybmoxb9-3l"}], "name": "", "id": "nosecone-mybmoxb9-3g", "kit": {"pid": "pc-mybmoxb9-3d", "own": true, "vessel": false, "from": 0, "len": 13.2, "d1": 0, "d2": 10.5, "outline": [0, 0.47, 0.91, 1.33, 1.71, 2.08, 2.42, 2.73, 3.03, 3.31, 3.56, 3.8, 4.01, 4.21, 4.39, 4.55, 4.7, 4.82, 4.93, 5.03, 5.1], "piece": {"item": "printedBig", "y0": 0, "y1": 16, "flip": false, "cap": false, "label": false, "finish": null}, "mass": 46.801, "cg": 8.172, "built": {"length": 13.2, "diameter": 10.5, "autoDiameter": false, "profile": "haack", "shapeParameter": 0, "filled": false, "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto"}}, "overrideCd": 0.12, "overrideSubcomponentsCd": true}, {"type": "bodytube", "length": 2.8, "diameter": 10.5, "style": "tube", "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybmoxb9-3h", "nameKey": "kit.printedBig", "kit": {"pid": "pc-mybmoxb9-3d", "own": false, "vessel": false, "from": 13.2, "len": 2.8, "d1": 10.5, "d2": 10.5, "mass": 15.199, "cg": 1.405, "built": {"length": 2.8, "diameter": 10.5, "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto", "style": "tube"}}, "overrideCd": 0, "overrideSubcomponentsCd": true}, {"type": "bodytube", "length": 18.34, "diameter": 10.5, "style": "petbottle", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 20.73, "type": "finset", "molded": true, "nameKey": "part.fins", "mode": "freeform", "count": 3, "points": [[0, 0], [11, 12], [12.5, 12], [5, 0]], "rootChord": 5, "tipChord": 2.5, "span": 12, "sweep": 1.67, "thickness": 1, "density": 900, "materialType": "bulk", "material": "pla", "color": "#f97316", "texture": "auto", "rotationDeg": 0, "cant": 0, "crossSection": "airfoil", "kit": {"sheet": "printed2", "color": null, "built": {"material": "pla", "texture": "auto", "thickness": 2}}, "id": "finset-mybmoxb9-3k"}], "name": "", "id": "bodytube-mybmoxb9-3i", "nameKey": "part.petBottle", "kit": {"pid": "pc-mybmoxb8-3c", "own": true, "vessel": true, "from": 2.1, "len": 18.34, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 0, "y1": 30.825784841422045, "flip": true, "cap": false, "label": true, "finish": null}, "band": {"fix": "superGlue", "s": 2.1, "r1": 5.25, "r2": 5.23}, "mass": 33.997, "cg": 5.786, "extra": 3.03, "extraCg": 25.25, "built": {"length": 18.34, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "petbottle"}}, "overrideCd": 0, "overrideSubcomponentsCd": true}, {"type": "transition", "shape": "conical", "length": 10.36, "foreDiameter": 10.5, "aftDiameter": 2.64, "autoForeDiameter": false, "autoAftDiameter": false, "filled": false, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "transition-mybmoxb9-3j", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybmoxb8-3c", "own": false, "vessel": false, "from": 20.44, "len": 10.36, "d1": 10.5, "d2": 2.64, "outline": [5.11, 4.98, 4.82, 4.62, 4.39, 4.14, 3.87, 3.58, 3.28, 2.98, 2.68, 2.38, 2.08, 1.8, 1.54, 1.32, 1.32, 1.32, 1.32, 1.32, 1.32], "mass": 14.072, "cg": 5.948, "built": {"length": 10.36, "foreDiameter": 10.5, "aftDiameter": 2.64, "autoForeDiameter": false, "autoAftDiameter": false, "shape": "conical", "filled": false, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto"}}, "overrideCd": 0, "overrideSubcomponentsCd": true}], "motor": {"id": "Estes C6", "delay": 5, "overhang": 0.5}, "pet": {"volumeL": 2, "waterPct": 43, "pressurePSI": 297, "nozzleMm": 21.5, "dryMassG": 48, "vinegarAcidity": 8, "vinegarML": 860, "bakingSodaG": 95, "launchTubeCm": 25}, "env": {"elevationAngle": 39, "windSpeed": 5, "rodLength": 0.9, "vacuum": false}, "stages": [{"name": "", "separationEvent": "ejection", "separationDelay": 0}]},
  // Six 2 L bottles in one tank, 4 % vinegar and a 20 mm launch tube, as the rules of the Brazilian
  // contest (OBAFOG) ask for, with a 5 m/s tail wind. Built on the workbench and tuned in the Editor.
  contest: {"formatVersion": 3, "name": "", "nameKey": "preset.contest", "propulsionMode": "vinegar", "finish": "polished", "components": [{"type": "nosecone", "profile": "haack", "shapeParameter": 0, "length": 10, "diameter": 10.5, "autoDiameter": false, "ballast": 0, "filled": false, "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 5, "type": "mass", "kind": "ballast", "nameKey": "kit.sinkers", "mass": 200, "length": 1.28, "packedDiameter": 5.33, "color": "#6b7280", "kit": {"weight": "sinkers", "built": {"color": "#6b7280"}}, "id": "mass-mybm2m2b-3b"}], "name": "", "id": "nosecone-mybm2m2a-2w", "kit": {"pid": "pc-mybm2m29-2t", "own": true, "vessel": false, "from": 0, "len": 13.2, "d1": 0, "d2": 10.5, "outline": [0, 0.47, 0.91, 1.33, 1.71, 2.08, 2.42, 2.73, 3.03, 3.31, 3.56, 3.8, 4.01, 4.21, 4.39, 4.55, 4.7, 4.82, 4.93, 5.03, 5.1], "piece": {"item": "printedBig", "y0": 0, "y1": 16, "flip": false, "cap": false, "label": false, "finish": null}, "mass": 46.801, "cg": 8.172, "built": {"length": 13.2, "diameter": 10.5, "autoDiameter": false, "profile": "haack", "shapeParameter": 0, "filled": false, "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto"}}}, {"type": "bodytube", "length": 2.8, "diameter": 10.5, "style": "tube", "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-2x", "nameKey": "kit.printedBig", "kit": {"pid": "pc-mybm2m29-2t", "own": false, "vessel": false, "from": 13.2, "len": 2.8, "d1": 10.5, "d2": 10.5, "mass": 15.199, "cg": 1.405, "built": {"length": 2.8, "diameter": 10.5, "wallThickness": 1, "material": "pla", "color": "#0ea5e9", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 16.4, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-2y", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2s", "own": true, "vessel": false, "from": 2.1, "len": 16.4, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 0, "y1": 30.825784841422045, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 2.1, "r1": 5.25, "r2": 5.23}, "mass": 48, "cg": 11.173, "extra": 0.63, "extraCg": 11.173, "built": {"length": 16.4, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 17.1, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-2z", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2r", "own": true, "vessel": false, "from": -0.03, "len": 17.1, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 1.8, "y1": 18.91, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 5.25, "r2": 5.17}, "mass": 22.245, "cg": 8.382, "extra": 0.63, "extraCg": 8.382, "built": {"length": 17.1, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 14.3, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-30", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2q", "own": true, "vessel": false, "from": 4.26, "len": 14.3, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 0, "y1": 30.825784841422045, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 4.3, "r1": 5.25, "r2": 5.25}, "mass": 48, "cg": 9.008, "extra": 0.63, "extraCg": 9.008, "built": {"length": 14.3, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 17.1, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-31", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2p", "own": true, "vessel": false, "from": 0.04, "len": 17.1, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 1.8, "y1": 18.91, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 5.25, "r2": 5.17}, "mass": 22.245, "cg": 8.318, "extra": 0.63, "extraCg": 8.318, "built": {"length": 17.1, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 14.2, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-32", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2o", "own": true, "vessel": false, "from": 4.33, "len": 14.2, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 0, "y1": 30.825784841422045, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 4.3, "r1": 5.25, "r2": 5.25}, "mass": 48, "cg": 8.944, "extra": 0.63, "extraCg": 8.944, "built": {"length": 14.2, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 17.1, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-33", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2n", "own": true, "vessel": false, "from": 0, "len": 17.1, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 1.8, "y1": 18.91, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 5.25, "r2": 5.17}, "mass": 22.245, "cg": 8.354, "extra": 0.63, "extraCg": 8.354, "built": {"length": 17.1, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 14.2, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-34", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2m", "own": true, "vessel": false, "from": 4.29, "len": 14.2, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 0, "y1": 30.825784841422045, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 4.3, "r1": 5.25, "r2": 5.25}, "mass": 48, "cg": 8.98, "extra": 0.63, "extraCg": 8.98, "built": {"length": 14.2, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 17.1, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-35", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2l", "own": true, "vessel": false, "from": -0.03, "len": 17.1, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 1.8, "y1": 18.91, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 5.25, "r2": 5.17}, "mass": 22.245, "cg": 8.389, "extra": 0.63, "extraCg": 8.389, "built": {"length": 17.1, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 14.3, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-36", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2k", "own": true, "vessel": false, "from": 4.26, "len": 14.3, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 0, "y1": 30.825784841422045, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 4.3, "r1": 5.25, "r2": 5.25}, "mass": 48, "cg": 9.016, "extra": 0.63, "extraCg": 9.016, "built": {"length": 14.3, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 17.1, "diameter": 10.5, "style": "tube", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybm2m2a-37", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m29-2j", "own": true, "vessel": false, "from": 0.03, "len": 17.1, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 1.8, "y1": 18.91, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 5.25, "r2": 5.17}, "mass": 22.245, "cg": 8.325, "extra": 0.63, "extraCg": 8.325, "built": {"length": 17.1, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 16.14, "diameter": 10.5, "style": "petbottle", "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 18.5, "type": "finset", "molded": true, "nameKey": "part.fins", "mode": "freeform", "count": 3, "points": [[0, 0], [12.5, 13.5], [14, 13.5], [5, 0]], "rootChord": 5, "tipChord": 2.5, "span": 13.5, "sweep": 1.67, "thickness": 1, "density": 900, "materialType": "bulk", "material": "pla", "color": "#f97316", "texture": "auto", "rotationDeg": 0, "cant": 0, "crossSection": "airfoil", "kit": {"sheet": "printed2", "color": null, "built": {"material": "pla", "texture": "auto", "thickness": 2}}, "id": "finset-mybm2m2b-3a"}], "name": "", "id": "bodytube-mybm2m2a-38", "nameKey": "part.petBottle", "kit": {"pid": "pc-mybm2m28-2i", "own": true, "vessel": true, "from": 4.32, "len": 16.14, "d1": 10.5, "d2": 10.5, "piece": {"item": "pet2", "y0": 0, "y1": 30.825784841422045, "flip": true, "cap": false, "label": true, "finish": null}, "band": {"fix": "superGlue", "s": 4.3, "r1": 5.25, "r2": 5.25}, "mass": 34.031, "cg": 3.575, "extra": 3.03, "extraCg": 23.029, "built": {"length": 16.14, "diameter": 10.5, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "style": "petbottle"}}}, {"type": "transition", "shape": "conical", "length": 10.36, "foreDiameter": 10.5, "aftDiameter": 2.64, "autoForeDiameter": false, "autoAftDiameter": false, "filled": false, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto", "children": [], "name": "", "id": "transition-mybm2m2a-39", "nameKey": "kit.pet2", "kit": {"pid": "pc-mybm2m28-2i", "own": false, "vessel": false, "from": 20.46, "len": 10.36, "d1": 10.5, "d2": 2.64, "outline": [5.1, 4.98, 4.81, 4.61, 4.38, 4.13, 3.86, 3.57, 3.27, 2.97, 2.66, 2.36, 2.07, 1.79, 1.52, 1.32, 1.32, 1.32, 1.32, 1.32, 1.32], "mass": 14.023, "cg": 5.935, "built": {"length": 10.36, "foreDiameter": 10.5, "aftDiameter": 2.64, "autoForeDiameter": false, "autoAftDiameter": false, "shape": "conical", "filled": false, "wallThickness": 0.3, "material": "pet", "color": "#dff1fb", "texture": "auto"}}}], "motor": {"id": "Estes C6", "delay": 5, "overhang": 0.5}, "pet": {"volumeL": 12, "waterPct": 52, "pressurePSI": 201, "nozzleMm": 21.5, "dryMassG": 48, "vinegarAcidity": 4, "vinegarML": 6240, "bakingSodaG": 350, "launchTubeCm": 25}, "env": {"elevationAngle": 41, "windSpeed": 5, "rodLength": 0.9, "vacuum": false}, "stages": [{"name": "", "separationEvent": "ejection", "separationDelay": 0}]}
};

/** Freeform fin outlines offered in the fin editor ([x along root chord, y span] in cm). */
export const FREEFORM_FIN_PRESETS = {
  trapezoidal: { pts: [[0,0],[5.2,8.2],[9.7,8.2],[11,0]] },
  delta: { pts: [[0,0],[9,8],[11,0]] },
  swept: { pts: [[0,0],[6.5,7.8],[10.8,7.8],[7.8,0]] },
  elliptic: { pts: [[0,0],[1.2,4.2],[3.5,7.2],[6.5,7.2],[8.8,4.2],[10,0]] },
};
