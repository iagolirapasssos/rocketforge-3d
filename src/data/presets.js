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
        wallThickness: 0.7,
        material: 'glossy',
        color: '#dc2626',
        texture: 'auto',
        ballast: 105,
        children: []
      },
      {
        id: 'bodytube-5',
        type: 'bodytube',
        name: '',
        nameKey: 'part.petBottle',
        length: 35,
        diameter: 9.6,
        wallThickness: 1.1,
        material: 'pet',
        color: '#e0f2fe',
        texture: 'auto',
        style: 'refpet',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 3,
            rootChord: 11,
            tipChord: 4.5,
            span: 8.2,
            sweep: 5.2,
            thickness: 1.8,
            positionRef: 'bottom',
            offset: -1.5,
            rotationDeg: 0,
            material: 'carbon',
            color: '#0f172a',
            texture: 'carbon',
            points: [[0, 0], [5.2, 8.2], [9.7, 8.2], [11, 0]]
          },
          {
            id: 'launchlug-2',
            type: 'launchlug',
            name: '',
            length: 5,
            diameter: 0.8,
            positionRef: 'bottom',
            offset: -13.25,
            angleDeg: 0,
            color: '#94a3b8'
          },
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
        id: 'transition-6',
        type: 'transition',
        name: '',
        nameKey: 'part.bottleNeck',
        shape: 'conical',
        length: 5.5,
        foreDiameter: 9.6,
        autoForeDiameter: true,
        aftDiameter: 2.87,
        wallThickness: 1,
        material: 'glossy',
        color: '#b91c1c',
        texture: 'auto',
        children: []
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
      bakingSodaG: 85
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
        wallThickness: 0.7,
        material: 'glossy',
        color: '#ef4444',
        texture: 'auto',
        ballast: 105,
        children: []
      },
      {
        id: 'bodytube-5',
        type: 'bodytube',
        name: '',
        nameKey: 'part.petBottle',
        length: 35,
        diameter: 9.6,
        wallThickness: 1.1,
        material: 'pet',
        color: '#e0f2fe',
        texture: 'auto',
        style: 'refpet',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'trapezoidal',
            count: 3,
            rootChord: 11,
            tipChord: 4.5,
            span: 8.2,
            sweep: 5,
            thickness: 1.6,
            positionRef: 'bottom',
            offset: -1.5,
            rotationDeg: 0,
            material: 'carbon',
            color: '#1e293b',
            texture: 'carbon',
            points: [[0, 0], [5, 8.2], [9.5, 8.2], [11, 0]]
          },
          {
            id: 'launchlug-2',
            type: 'launchlug',
            name: '',
            length: 5,
            diameter: 0.8,
            positionRef: 'bottom',
            offset: -13.25,
            angleDeg: 0,
            color: '#94a3b8'
          },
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
        id: 'transition-6',
        type: 'transition',
        name: '',
        nameKey: 'part.bottleNeck',
        shape: 'conical',
        length: 5.5,
        foreDiameter: 9.6,
        autoForeDiameter: true,
        aftDiameter: 2.87,
        wallThickness: 1,
        material: 'glossy',
        color: '#dc2626',
        texture: 'auto',
        children: []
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
      bakingSodaG: 85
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
        ballast: 270,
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
      dryMassG: 240,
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
        length: 16,
        diameter: 9.6,
        autoDiameter: true,
        wallThickness: 0.9,
        material: 'glossy',
        color: '#22c55e',
        texture: 'auto',
        ballast: 70,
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
        color: '#bae6fd',
        texture: 'auto',
        style: 'refpet',
        children: [
          {
            id: 'finset-1',
            type: 'finset',
            name: '',
            nameKey: 'part.fins',
            mode: 'freeform',
            count: 4,
            rootChord: 11,
            tipChord: 4.5,
            span: 8.5,
            sweep: 4.5,
            thickness: 2.5,
            positionRef: 'bottom',
            offset: -2,
            rotationDeg: 0,
            material: 'pvc',
            color: '#15803d',
            texture: 'auto',
            points: [[0, 0], [4.5, 8.5], [9, 8.5], [11, 0]]
          },
          {
            id: 'launchlug-2',
            type: 'launchlug',
            name: '',
            length: 5,
            diameter: 0.8,
            positionRef: 'bottom',
            offset: -13.25,
            angleDeg: 0,
            color: '#94a3b8'
          },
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
        id: 'transition-6',
        type: 'transition',
        name: '',
        nameKey: 'part.bottleNeck',
        shape: 'conical',
        length: 5,
        foreDiameter: 9.6,
        autoForeDiameter: true,
        aftDiameter: 2.87,
        wallThickness: 1,
        material: 'glossy',
        color: '#16a34a',
        texture: 'auto',
        children: []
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
      bakingSodaG: 85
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
      bakingSodaG: 85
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
  }
};

/** Freeform fin outlines offered in the fin editor ([x along root chord, y span] in cm). */
export const FREEFORM_FIN_PRESETS = {
  trapezoidal: { pts: [[0,0],[5.2,8.2],[9.7,8.2],[11,0]] },
  delta: { pts: [[0,0],[9,8],[11,0]] },
  swept: { pts: [[0,0],[6.5,7.8],[10.8,7.8],[7.8,0]] },
  elliptic: { pts: [[0,0],[1.2,4.2],[3.5,7.2],[6.5,7.2],[8.8,4.2],[10,0]] },
};
