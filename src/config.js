export const SAVE_VERSION = 1;
export const SAVE_KEY = 'ink_factory_save_v1';
export const AUTOSAVE_INTERVAL_SEC = 5;

export const OFFLINE_CAP_SEC = 2 * 60 * 60; // 2 hours
export const OFFLINE_RATE = 0.5; // 50% of base DPS
export const OFFLINE_MIN_SEC = 10; // trigger modal after 10s away

export const MANUAL_SPEED_MULT = 3.0;
export const PERFECT_BONUS_MULT = 0.5; // +50% tip
export const PERFECT_ZONE_MIN = 0.72;
export const PERFECT_ZONE_MAX = 0.90;

export const CLEANING_DURATION_SEC = 1.8;
export const READY_AUTO_COLLECT_SEC = 0.65;
export const SPAWN_INTERVAL_MIN = 1.4;
export const SPAWN_INTERVAL_MAX = 2.6;

export const HARD_CLIENT_FIRST_SEC = 24;
export const HARD_CLIENT_INTERVAL_MIN = 45;
export const HARD_CLIENT_INTERVAL_MAX = 60;
export const HARD_CLIENT_PATIENCE_MIN = 15;
export const HARD_CLIENT_PATIENCE_MAX = 20;
export const HARD_CLIENT_CHECK_MULT = 3.0;
export const INSTANT_VIP_CHECK_MULT = 4.0;

export const BOOST_X2_DURATION_SEC = 180; // 3 min
export const FEVER_DURATION_SEC = 30;
export const FEVER_SPEED_MULT = 2.0;
export const FEVER_CHECK_MULT = 1.5;

export const PRESTIGE_BASE_TARGET = 10000;
export const PRESTIGE_TARGET_SCALE = 2.5;

export const COLORS = {
  floorA: '#2D313A',
  floorB: '#353A45',
  wallLight: '#464C59',
  wallShadow: '#393E4A',
  wallCap: '#5B6272',
  metal: '#1E2128',
  chairCushion: '#E8ECF2',
  chairFrame: '#232730',
  wood: '#C89B6E',
  steel: '#A6B1C2',
  padAvailable: '#38BDF8',
  padLocked: '#64748B',
  padUpgrade: '#FACC15',
  money: '#22C55E',
  gold: '#FACC15',
  perfect: '#38BDF8',
  urgency: '#F43F5E',
  vip: '#A855F7',
};

export const THEMES = [
  {
    id: 'loft',
    name: 'Industrial Loft',
    bg: 0x1e2128,
    floorA: '#2D313A',
    floorB: '#353A45',
    wallLight: 0x464c59,
    wallShadow: 0x393e4a,
    wallCap: 0x5b6272,
    metal: 0x1e2128,
    neonA: 0x38bdf8,
    neonB: 0xf43f5e,
    hemiSky: 0xdbeafe,
    hemiGround: 0x1f2937,
    dirColor: 0xfff7ed,
    coneColor: 0xfff2cc,
    accentProp: 0xc89b6e,
  },
  {
    id: 'tokyo',
    name: 'Neon Tokyo',
    bg: 0x141326,
    floorA: '#21203A',
    floorB: '#2A2848',
    wallLight: 0x353257,
    wallShadow: 0x262340,
    wallCap: 0x514c82,
    metal: 0x141226,
    neonA: 0x22d3ee,
    neonB: 0xf472b6,
    hemiSky: 0xc4b5fd,
    hemiGround: 0x17142e,
    dirColor: 0xe0e7ff,
    coneColor: 0x67e8f9,
    accentProp: 0x6366f1,
  },
  {
    id: 'tropical',
    name: 'Tropical Studio',
    bg: 0x15272b,
    floorA: '#263F40',
    floorB: '#2F4D4E',
    wallLight: 0x4c6b66,
    wallShadow: 0x39524e,
    wallCap: 0x739c93,
    metal: 0x1d2c2e,
    neonA: 0x4ade80,
    neonB: 0xfacc15,
    hemiSky: 0xfef3c7,
    hemiGround: 0x134e4a,
    dirColor: 0xfffbeb,
    coneColor: 0xfef08a,
    accentProp: 0xd99b66,
  },
];

export const STYLES = [
  {
    id: 'minimal',
    name: 'Minimal',
    baseCheck: 10,
    duration: 4.0,
    cost: 0,
    repCost: 0,
    repReward: 0,
    critAllowed: false,
    color: '#94a3b8',
    inkColor: 0x1e293b,
  },
  {
    id: 'fineline',
    name: 'Fine Line',
    baseCheck: 25,
    duration: 5.0,
    cost: 300,
    repCost: 1,
    repReward: 0,
    critAllowed: true,
    color: '#38bdf8',
    inkColor: 0x38bdf8,
  },
  {
    id: 'blackwork',
    name: 'Blackwork',
    baseCheck: 60,
    duration: 7.5,
    cost: 1200,
    repCost: 3,
    repReward: 1,
    critAllowed: true,
    color: '#facc15',
    inkColor: 0x0f172a,
  },
  {
    id: 'neotrad',
    name: 'Neo-Trad',
    baseCheck: 150,
    duration: 9.0,
    cost: 5000,
    repCost: 10,
    repReward: 2,
    critAllowed: true,
    color: '#f43f5e',
    inkColor: 0xf43f5e,
  },
];

export const PIGMENTS = [
  {
    id: 'standard',
    name: 'Classic Ink',
    shortDesc: 'Базовый пигмент',
    speedMult: 1.0,
    checkMult: 1.0,
    alwaysCrit: false,
    color: '#94a3b8',
  },
  {
    id: 'carbon',
    name: 'Carbon Black',
    shortDesc: '×1.5 скорость',
    speedMult: 1.5,
    checkMult: 1.0,
    alwaysCrit: false,
    color: '#475569',
  },
  {
    id: 'neon',
    name: 'Neon UV',
    shortDesc: '×2.5 чек',
    speedMult: 1.0,
    checkMult: 2.5,
    alwaysCrit: false,
    color: '#a855f7',
  },
  {
    id: 'gold',
    name: 'Gold Foil',
    shortDesc: '100% крит-чаевые',
    speedMult: 1.0,
    checkMult: 1.0,
    alwaysCrit: true,
    color: '#facc15',
  },
];

export const CHAIR_SLOTS = [
  {
    index: 0,
    name: 'Кресло 1',
    cost: 0,
    pos: { x: -3.2, z: -0.9 },
    artistCost: 120,
    artistName: 'Авто-мастер 1',
  },
  {
    index: 1,
    name: 'Кресло 2',
    cost: 50,
    pos: { x: 0.0, z: -0.9 },
    artistCost: 450,
    artistName: 'Авто-мастер 2',
  },
  {
    index: 2,
    name: 'Кресло 3',
    cost: 800,
    pos: { x: 3.2, z: -0.9 },
    artistCost: 1600,
    artistName: 'Авто-мастер 3',
  },
];

export const UPGRADES = {
  light: {
    id: 'light',
    name: 'Свет',
    baseCost: 15,
    speedPerLevel: 0.25,
    maxLevel: 15,
    shortDesc: '+25% скорость',
  },
  sterilizer: {
    id: 'sterilizer',
    name: 'Авто-стерилизатор',
    baseCost: 220,
    shortDesc: 'Убирает мойку',
  },
  vipZone: {
    id: 'vipZone',
    name: 'VIP-зона',
    baseCost: 2500,
    repCost: 5,
    shortDesc: 'Слот пигментов',
  },
};

export const QUEUE_POSITIONS = [
  { x: -1.6, z: 3.3 },
  { x: -0.4, z: 3.3 },
  { x: 0.8, z: 3.3 },
  { x: 2.0, z: 3.3 },
];

export const DOOR_POSITION = { x: -4.8, z: 3.9 };
export const RECEPTION_POSITION = { x: -3.2, z: 3.1 };
export const VIP_ZONE_POSITION = { x: 4.1, z: 2.4 };
