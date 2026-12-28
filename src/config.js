export const WORLD_CONFIG = {
  terrainSize: 7200,
  terrainSegments: 256,
  horizonOuterRadius: 11500,
  waterLevel: 18,
  baseAltitudeOffset: 1000, // Altitude réelle (m) correspondant à Y = 0
  planeCruiseAltitude: 1920,
  planeSpeed: 46,
  gravity: 9.81,
  aadAltitudeAgl: 135, // Ouverture automatique de sécurité si oubli
};

export const DROPZONES = {
  lac: {
    id: 'lac',
    name: "Lac d'Émeraude",
    subtitle: 'Prairie plate au bord du lac glaciaire',
    x: -110,
    z: 190,
    radius: 36,
    plateauRadius: 95,
    difficulty: 'Facile',
  },
  sapins: {
    id: 'sapins',
    name: 'Clairière des Sapins',
    subtitle: 'Alpage entouré de forêts d’épicéas',
    x: -640,
    z: -260,
    radius: 32,
    plateauRadius: 82,
    difficulty: 'Moyen',
  },
  col: {
    id: 'col',
    name: 'Col des Aigles',
    subtitle: 'Terrasse d’altitude surplombant les falaises',
    x: 780,
    z: -480,
    radius: 28,
    plateauRadius: 72,
    difficulty: 'Expert',
  },
};

export const DROPZONE_LIST = [DROPZONES.lac, DROPZONES.sapins, DROPZONES.col];

export const GAME_MODES = {
  free: {
    id: 'free',
    label: 'Saut Libre',
    shortLabel: 'Libre',
    description: 'Chute libre et pilotage sans contrainte',
  },
  precision: {
    id: 'precision',
    label: 'Défi de Précision',
    shortLabel: 'Précision',
    description: 'Vise le centre exact de la cible DZ',
  },
  race: {
    id: 'race',
    label: 'Course Aérienne',
    shortLabel: 'Course',
    description: '8 portails contre 5 parachutistes IA',
  },
  explore: {
    id: 'explore',
    label: 'Mode Exploration',
    shortLabel: 'Exploration',
    description: 'Finesse accrue et courants thermiques',
  },
};

export const GAME_MODE_LIST = [
  GAME_MODES.free,
  GAME_MODES.precision,
  GAME_MODES.race,
  GAME_MODES.explore,
];

export const WEATHER_PRESETS = {
  sunny: {
    id: 'sunny',
    label: 'Grand Soleil',
    sunElevationDeg: 38,
    sunAzimuthDeg: 132,
    sunColor: 0xfff5e0,
    sunIntensity: 2.55,
    hemiSkyColor: 0x93c5f7,
    hemiGroundColor: 0x4b5c49,
    hemiIntensity: 1.05,
    skyZenith: 0x12478f,
    skyHorizon: 0xb7dcf7,
    skyGround: 0x3b4d5c,
    fogColor: 0xb7d6ed,
    fogDensity: 0.000145,
    windX: 3.4,
    windZ: 1.8,
    gustStrength: 1.8,
    cloudOpacity: 0.88,
    cloudTint: 0xf7faff,
  },
  fog: {
    id: 'fog',
    label: 'Brume de Vallée',
    sunElevationDeg: 26,
    sunAzimuthDeg: 112,
    sunColor: 0xe6edf5,
    sunIntensity: 1.5,
    hemiSkyColor: 0xbccad6,
    hemiGroundColor: 0x5c6668,
    hemiIntensity: 1.25,
    skyZenith: 0x5d7a94,
    skyHorizon: 0xd0dbe4,
    skyGround: 0x627079,
    fogColor: 0xc5d2dd,
    fogDensity: 0.00054,
    windX: 2.1,
    windZ: -1.1,
    gustStrength: 1.1,
    cloudOpacity: 0.94,
    cloudTint: 0xe2e8f0,
  },
  windy: {
    id: 'windy',
    label: 'Vent de Sommet',
    sunElevationDeg: 33,
    sunAzimuthDeg: 162,
    sunColor: 0xebf4ff,
    sunIntensity: 2.15,
    hemiSkyColor: 0x8cb8e8,
    hemiGroundColor: 0x43515e,
    hemiIntensity: 1.0,
    skyZenith: 0x16396b,
    skyHorizon: 0xa7c5de,
    skyGround: 0x394856,
    fogColor: 0xa9c1d4,
    fogDensity: 0.00024,
    windX: 8.8,
    windZ: 4.5,
    gustStrength: 4.8,
    cloudOpacity: 0.92,
    cloudTint: 0xe6edf5,
  },
  sunset: {
    id: 'sunset',
    label: 'Crépuscule Doré',
    sunElevationDeg: 11,
    sunAzimuthDeg: 248,
    sunColor: 0xff9f5a,
    sunIntensity: 2.4,
    hemiSkyColor: 0x9aa4cf,
    hemiGroundColor: 0x4e3c3c,
    hemiIntensity: 0.9,
    skyZenith: 0x16244f,
    skyHorizon: 0xf4a270,
    skyGround: 0x3a2e38,
    fogColor: 0xd99b7c,
    fogDensity: 0.0002,
    windX: 2.6,
    windZ: -1.6,
    gustStrength: 1.4,
    cloudOpacity: 0.9,
    cloudTint: 0xffd7ba,
  },
};

export const WEATHER_LIST = [
  WEATHER_PRESETS.sunny,
  WEATHER_PRESETS.fog,
  WEATHER_PRESETS.windy,
  WEATHER_PRESETS.sunset,
];

// 8 portails aériens descendants pour le mode Course Aérienne
export const RACE_GATES = [
  { x: -120, y: 1580, z: -760, radius: 34, yaw: 0.05 },
  { x: -240, y: 1320, z: -610, radius: 32, yaw: -0.25 },
  { x: -330, y: 1080, z: -390, radius: 30, yaw: 0.12 },
  { x: -180, y: 860, z: -210, radius: 28, yaw: 0.55 },
  { x: 40, y: 660, z: -120, radius: 27, yaw: 0.48 },
  { x: 165, y: 470, z: 30, radius: 26, yaw: -0.42 },
  { x: 40, y: 280, z: 160, radius: 24, yaw: -1.05 },
  { x: -85, y: 115, z: 195, radius: 23, yaw: -1.45 },
];

// Colonnes thermiques ascendantes en bord de falaises ensoleillées (mode Exploration)
export const THERMAL_COLUMNS = [
  { x: -720, z: 80, radius: 68, maxY: 1450, lift: 5.2 },
  { x: 660, z: 40, radius: 72, maxY: 1520, lift: 5.0 },
  { x: 240, z: -780, radius: 75, maxY: 1650, lift: 5.4 },
  { x: -560, z: -680, radius: 70, maxY: 1580, lift: 4.9 },
  { x: 420, z: 540, radius: 68, maxY: 1380, lift: 4.6 },
  { x: -280, z: 680, radius: 65, maxY: 1320, lift: 4.4 },
];
