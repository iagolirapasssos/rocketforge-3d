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
      returnable: true,
      dryMassG: 97,
      vinegarAcidity: 4,
      vinegarML: 1000,
      bakingSodaG: 55.5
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
      returnable: true,
      dryMassG: 97,
      vinegarAcidity: 4,
      vinegarML: 1000,
      bakingSodaG: 55.5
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
      pressurePSI: 100,
      nozzleMm: 22,
      dryMassG: 60,
      vinegarAcidity: 4,
      vinegarML: 2400,
      bakingSodaG: 134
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
      vinegarAcidity: 4,
      vinegarML: 600,
      bakingSodaG: 33.5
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
      vinegarAcidity: 4,
      vinegarML: 600,
      bakingSodaG: 33.5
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
      vinegarAcidity: 4,
      vinegarML: 600,
      bakingSodaG: 33.5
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
  // What the contest rules and a returnable bottle allow (4 % vinegar warmed to 60 °C, 200 PSI) with the best shape
  // found for one bottle: a short nose, a long tail and thin fins, all printed. 8 m/s tail wind, 360 m above the sea.
  single: {"formatVersion": 3, "name": "", "nameKey": "preset.single", "propulsionMode": "vinegar", "finish": "mirror", "components": [{"type": "nosecone", "profile": "haack", "shapeParameter": 0, "length": 7.33, "diameter": 10.4, "autoDiameter": false, "ballast": 0, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 3, "type": "mass", "kind": "ballast", "nameKey": "kit.epoxyPutty", "mass": 15, "length": 0.6, "packedDiameter": 5.79, "color": "#9ca3af", "kit": {"weight": "epoxyPutty", "built": {"color": "#9ca3af"}}, "id": "mass-mybqg2c8-b"}], "name": "", "id": "nosecone-mybqg2c5-5", "kit": {"pid": "pc-mybqg2bu-1", "own": true, "vessel": false, "from": 0, "len": 7.33, "d1": 0, "d2": 10.4, "outline": [0,0.65,1.09,1.47,1.81,2.12,2.41,2.69,2.95,3.19,3.42,3.64,3.84,4.04,4.22,4.39,4.55,4.69,4.83,4.95,5.05], "piece": {"item": "printedNose2", "y0": 0, "y1": 10.7, "flip": false, "cap": false, "label": false, "finish": null}, "mass": 12.584, "cg": 4.401, "built": {"length": 7.33, "diameter": 10.4, "autoDiameter": false, "profile": "haack", "shapeParameter": 0, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto"}}}, {"type": "bodytube", "length": 3.37, "diameter": 10.4, "style": "tube", "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybqg2c6-6", "nameKey": "kit.printedNose2", "kit": {"pid": "pc-mybqg2bu-1", "own": false, "vessel": false, "from": 7.33, "len": 3.37, "d1": 10.4, "d2": 10.4, "lip": true, "mass": 8.216, "cg": 1.683, "built": {"length": 3.37, "diameter": 10.4, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 15.6, "diameter": 10.2, "style": "petbottle", "wallThickness": 0.6, "material": "pet", "color": "#d7e6e2", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybqg2c6-7", "nameKey": "part.petBottle", "kit": {"pid": "pc-mybqg2bu-0", "own": true, "vessel": true, "from": 4.2, "len": 15.6, "d1": 10.2, "d2": 10.2, "piece": {"item": "pet2thick", "y0": 0, "y1": 33.51082037885362, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 4.2, "r1": 5.2, "r2": 5.08}, "mass": 97, "cg": 10.413, "extra": 0.612, "extraCg": 10.413, "built": {"length": 15.6, "diameter": 10.2, "wallThickness": 0.6, "material": "pet", "color": "#d7e6e2", "texture": "auto", "style": "petbottle"}}}, {"type": "bodytube", "length": 5.18, "diameter": 10.4, "style": "tube", "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 22.01, "type": "finset", "molded": true, "nameKey": "part.fins", "mode": "freeform", "count": 3, "points": [[0,0],[10,12],[13,12],[4.5,0]], "rootChord": 4.5, "tipChord": 2.25, "span": 12, "sweep": 1.5, "thickness": 1, "density": 1240, "materialType": "bulk", "material": "pla", "color": "#f97316", "texture": "auto", "rotationDeg": 0, "cant": 0, "crossSection": "airfoil", "kit": {"sheet": "printed1", "color": null, "built": {"material": "pla", "texture": "auto", "thickness": 1}}, "id": "finset-mybqg2c8-a"}], "name": "", "id": "bodytube-mybqg2c6-8", "nameKey": "kit.printedTail2", "kit": {"pid": "pc-mybqg2by-2", "own": true, "vessel": false, "from": -0.01, "len": 5.18, "d1": 10.4, "d2": 10.4, "piece": {"item": "printedTail2", "y0": 0, "y1": 26.5, "flip": false, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 5.1, "r2": 5.2}, "lip": true, "mass": 12.495, "cg": 2.586, "extra": 0.624, "extraCg": 11.261, "built": {"length": 5.18, "diameter": 10.4, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "style": "tube"}}}, {"type": "transition", "shape": "conical", "length": 21.32, "foreDiameter": 10.4, "aftDiameter": 3.5, "autoForeDiameter": false, "autoAftDiameter": false, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [], "name": "", "id": "transition-mybqg2c6-9", "nameKey": "kit.printedTail2", "kit": {"pid": "pc-mybqg2by-2", "own": false, "vessel": false, "from": 5.17, "len": 21.32, "d1": 10.4, "d2": 3.5, "outline": [5.06,4.97,4.86,4.75,4.63,4.5,4.36,4.21,4.06,3.9,3.73,3.56,3.38,3.19,3,2.8,2.6,2.4,2.19,1.97,1.75], "mass": 36.505, "cg": 9.05, "built": {"length": 21.32, "foreDiameter": 10.4, "aftDiameter": 3.5, "autoForeDiameter": false, "autoAftDiameter": false, "shape": "conical", "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto"}}}], "motor": {"id": "Estes C6", "delay": 5, "overhang": 0.5}, "pet": {"waterPct": 30, "pressurePSI": 200, "nozzleMm": 21.5, "dryMassG": 97, "volumeL": 2, "returnable": true, "vinegarAcidity": 4, "vinegarML": 900, "bakingSodaG": 50, "launchTubeCm": 30, "liquidTempC": 60}, "env": {"elevationAngle": 40, "windSpeed": 8, "rodLength": 0.9, "vacuum": false, "launchAltitude": 360}, "stages": [{"name": "", "separationEvent": "ejection", "separationDelay": 0}]},
  single15: {"formatVersion": 3, "name": "", "nameKey": "preset.single15", "propulsionMode": "vinegar", "finish": "mirror", "components": [{"type": "nosecone", "profile": "haack", "shapeParameter": 0, "length": 6.93, "diameter": 9.5, "autoDiameter": false, "ballast": 0, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 2.8, "type": "mass", "kind": "ballast", "nameKey": "kit.epoxyPutty", "mass": 10, "length": 0.6, "packedDiameter": 5.37, "color": "#9ca3af", "kit": {"weight": "epoxyPutty", "built": {"color": "#9ca3af"}}, "id": "mass-mybqg2do-n"}], "name": "", "id": "nosecone-mybqg2dm-h", "kit": {"pid": "pc-mybqg2dl-d", "own": true, "vessel": false, "from": 0, "len": 6.93, "d1": 0, "d2": 9.5, "outline": [0,0.6,1.01,1.36,1.68,1.97,2.24,2.49,2.73,2.95,3.16,3.37,3.55,3.73,3.9,4.05,4.2,4.33,4.45,4.56,4.65], "piece": {"item": "printedNose15", "y0": 0, "y1": 10.099999999999998, "flip": false, "cap": false, "label": false, "finish": null}, "mass": 10.874, "cg": 4.16, "built": {"length": 6.93, "diameter": 9.5, "autoDiameter": false, "profile": "haack", "shapeParameter": 0, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto"}}}, {"type": "bodytube", "length": 3.17, "diameter": 9.5, "style": "tube", "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybqg2dm-i", "nameKey": "kit.printedNose15", "kit": {"pid": "pc-mybqg2dl-d", "own": false, "vessel": false, "from": 6.93, "len": 3.17, "d1": 9.5, "d2": 9.5, "lip": true, "mass": 7.026, "cg": 1.583, "built": {"length": 3.17, "diameter": 9.5, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 13.2, "diameter": 9.35, "style": "petbottle", "wallThickness": 0.6, "material": "pet", "color": "#d7e6e2", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybqg2dn-j", "nameKey": "part.petBottle", "kit": {"pid": "pc-mybqg2dl-c", "own": true, "vessel": true, "from": 4.1, "len": 13.2, "d1": 9.35, "d2": 9.35, "piece": {"item": "pet15thick", "y0": 0, "y1": 34.28194027886057, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 4.1, "r1": 4.75, "r2": 4.64}, "mass": 107, "cg": 10.956, "extra": 0.561, "extraCg": 10.956, "built": {"length": 13.2, "diameter": 9.35, "wallThickness": 0.6, "material": "pet", "color": "#d7e6e2", "texture": "auto", "style": "petbottle"}}}, {"type": "bodytube", "length": 4.98, "diameter": 9.5, "style": "tube", "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 18.98, "type": "finset", "molded": true, "nameKey": "part.fins", "mode": "freeform", "count": 3, "points": [[0,0],[12,12],[14.5,12],[4.5,0]], "rootChord": 4.5, "tipChord": 2.25, "span": 12, "sweep": 1.5, "thickness": 1, "density": 1240, "materialType": "bulk", "material": "pla", "color": "#f97316", "texture": "auto", "rotationDeg": 0, "cant": 0, "crossSection": "airfoil", "kit": {"sheet": "printed1", "color": null, "built": {"material": "pla", "texture": "auto", "thickness": 1}}, "id": "finset-mybqg2do-m"}], "name": "", "id": "bodytube-mybqg2dn-k", "nameKey": "kit.printedTail15", "kit": {"pid": "pc-mybqg2dl-e", "own": true, "vessel": false, "from": 0.02, "len": 4.98, "d1": 9.5, "d2": 9.5, "piece": {"item": "printedTail15", "y0": 0, "y1": 23.5, "flip": false, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 4.67, "r2": 4.75}, "lip": true, "mass": 11.04, "cg": 2.471, "extra": 0.57, "extraCg": 10.077, "built": {"length": 4.98, "diameter": 9.5, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "style": "tube"}}}, {"type": "transition", "shape": "conical", "length": 18.52, "foreDiameter": 9.5, "aftDiameter": 3.5, "autoForeDiameter": false, "autoAftDiameter": false, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto", "children": [], "name": "", "id": "transition-mybqg2dn-l", "nameKey": "kit.printedTail15", "kit": {"pid": "pc-mybqg2dl-e", "own": false, "vessel": false, "from": 5, "len": 18.52, "d1": 9.5, "d2": 3.5, "outline": [4.61,4.53,4.44,4.35,4.24,4.12,4,3.87,3.74,3.6,3.46,3.31,3.15,2.99,2.83,2.66,2.48,2.3,2.12,1.94,1.75], "mass": 29.46, "cg": 7.949, "built": {"length": 18.52, "foreDiameter": 9.5, "aftDiameter": 3.5, "autoForeDiameter": false, "autoAftDiameter": false, "shape": "conical", "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#0ea5e9", "texture": "auto"}}}], "motor": {"id": "Estes C6", "delay": 5, "overhang": 0.5}, "pet": {"waterPct": 30, "pressurePSI": 200, "nozzleMm": 21.5, "dryMassG": 107, "volumeL": 1.5, "returnable": true, "vinegarAcidity": 4, "vinegarML": 690, "bakingSodaG": 37, "launchTubeCm": 30, "liquidTempC": 60}, "env": {"elevationAngle": 41, "windSpeed": 8, "rodLength": 0.9, "vacuum": false, "launchAltitude": 360}, "stages": [{"name": "", "separationEvent": "ejection", "separationDelay": 0}]},
  // The rocket of a 384 m record attempt (Manual do Mundo, 2022), measured on the pictures: long nose, short tail, four
  // small fins. Its weight was not told, so the nose weight is a guess.
  photo: {"formatVersion": 3, "name": "", "nameKey": "preset.photo", "propulsionMode": "vinegar", "finish": "polished", "components": [{"type": "nosecone", "profile": "haack", "shapeParameter": 0, "length": 16.12, "diameter": 9.5, "autoDiameter": false, "ballast": 0, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 6.2, "type": "mass", "kind": "ballast", "nameKey": "kit.epoxyPutty", "mass": 80, "length": 2.49, "packedDiameter": 4.64, "color": "#9ca3af", "kit": {"weight": "epoxyPutty", "built": {"color": "#9ca3af"}}, "id": "mass-mybqg2el-z"}], "name": "", "id": "nosecone-mybqg2ek-t", "kit": {"pid": "pc-mybqg2ej-p", "own": true, "vessel": false, "from": 0, "len": 16.12, "d1": 0, "d2": 9.5, "outline": [0,0.6,1,1.34,1.65,1.94,2.21,2.46,2.69,2.92,3.13,3.33,3.51,3.69,3.86,4.01,4.16,4.29,4.41,4.52,4.61], "piece": {"item": "printedLong15", "y0": 0, "y1": 20.5, "flip": false, "cap": false, "label": false, "finish": null}, "mass": 22.515, "cg": 9.964, "built": {"length": 16.12, "diameter": 9.5, "autoDiameter": false, "profile": "haack", "shapeParameter": 0, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto"}}}, {"type": "bodytube", "length": 4.38, "diameter": 9.5, "style": "tube", "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybqg2ek-u", "nameKey": "kit.printedLong15", "kit": {"pid": "pc-mybqg2ej-p", "own": false, "vessel": false, "from": 16.12, "len": 4.38, "d1": 9.5, "d2": 9.5, "lip": true, "mass": 9.685, "cg": 2.196, "built": {"length": 4.38, "diameter": 9.5, "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto", "style": "tube"}}}, {"type": "bodytube", "length": 13.2, "diameter": 9.35, "style": "petbottle", "wallThickness": 0.6, "material": "pet", "color": "#d7e6e2", "texture": "auto", "children": [], "name": "", "id": "bodytube-mybqg2ek-v", "nameKey": "part.petBottle", "kit": {"pid": "pc-mybqg2ej-o", "own": true, "vessel": true, "from": 4.1, "len": 13.2, "d1": 9.35, "d2": 9.35, "piece": {"item": "pet15thick", "y0": 0, "y1": 34.28194027886057, "flip": true, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 4.1, "r1": 4.75, "r2": 4.64}, "mass": 107, "cg": 10.956, "extra": 0.561, "extraCg": 10.956, "built": {"length": 13.2, "diameter": 9.35, "wallThickness": 0.6, "material": "pet", "color": "#d7e6e2", "texture": "auto", "style": "petbottle"}}}, {"type": "bodytube", "length": 4.2, "diameter": 9.5, "style": "tube", "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto", "children": [{"name": "", "positionRef": "top", "offset": 6.18, "type": "finset", "molded": true, "nameKey": "part.fins", "mode": "freeform", "count": 4, "points": [[0,0],[9.4,6],[10.2,6],[9.8,0]], "rootChord": 9.8, "tipChord": 4.9, "span": 6, "sweep": 3.27, "thickness": 1, "density": 1240, "materialType": "bulk", "material": "pla", "color": "#f97316", "texture": "auto", "rotationDeg": 0, "cant": 0, "crossSection": "airfoil", "kit": {"sheet": "printed1", "color": null, "built": {"material": "pla", "texture": "auto", "thickness": 1}}, "id": "finset-mybqg2el-y"}], "name": "", "id": "bodytube-mybqg2ek-w", "nameKey": "kit.printedShort15", "kit": {"pid": "pc-mybqg2ej-q", "own": true, "vessel": false, "from": 0.02, "len": 4.2, "d1": 9.5, "d2": 9.5, "piece": {"item": "printedShort15", "y0": 0, "y1": 16, "flip": false, "cap": false, "label": false, "finish": null}, "band": {"fix": "superGlue", "s": 0, "r1": 4.67, "r2": 4.75}, "lip": true, "mass": 9.346, "cg": 2.085, "extra": 0.57, "extraCg": 7.105, "built": {"length": 4.2, "diameter": 9.5, "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto", "style": "tube"}}}, {"type": "transition", "shape": "conical", "length": 11.8, "foreDiameter": 9.5, "aftDiameter": 4.4, "autoForeDiameter": false, "autoAftDiameter": false, "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto", "children": [], "name": "", "id": "transition-mybqg2ek-x", "nameKey": "kit.printedShort15", "kit": {"pid": "pc-mybqg2ej-q", "own": false, "vessel": false, "from": 4.22, "len": 11.8, "d1": 9.5, "d2": 4.4, "outline": [4.62,4.55,4.48,4.39,4.3,4.2,4.1,3.99,3.88,3.76,3.64,3.51,3.38,3.24,3.1,2.96,2.82,2.67,2.51,2.36,2.2], "mass": 20.054, "cg": 5.244, "built": {"length": 11.8, "foreDiameter": 9.5, "aftDiameter": 4.4, "autoForeDiameter": false, "autoAftDiameter": false, "shape": "conical", "filled": false, "wallThickness": 0.6, "material": "pla", "color": "#dc2626", "texture": "auto"}}}], "motor": {"id": "Estes C6", "delay": 5, "overhang": 0.5}, "pet": {"waterPct": 30, "pressurePSI": 200, "nozzleMm": 21.5, "dryMassG": 107, "volumeL": 1.5, "returnable": true, "vinegarAcidity": 4, "vinegarML": 690, "bakingSodaG": 38, "launchTubeCm": 20, "liquidTempC": 55}, "env": {"elevationAngle": 42, "windSpeed": 5, "rodLength": 0.9, "vacuum": false, "launchAltitude": 0}, "stages": [{"name": "", "separationEvent": "ejection", "separationDelay": 0}]},
};

/** Freeform fin outlines offered in the fin editor ([x along root chord, y span] in cm). */
export const FREEFORM_FIN_PRESETS = {
  trapezoidal: { pts: [[0,0],[5.2,8.2],[9.7,8.2],[11,0]] },
  delta: { pts: [[0,0],[9,8],[11,0]] },
  swept: { pts: [[0,0],[6.5,7.8],[10.8,7.8],[7.8,0]] },
  elliptic: { pts: [[0,0],[1.2,4.2],[3.5,7.2],[6.5,7.2],[8.8,4.2],[10,0]] },
};
