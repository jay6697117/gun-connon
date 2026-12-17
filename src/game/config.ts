import { BaseUpgradeKey, BiomeId, BossArchetype, WeaponId } from './types';

export const ROAD_HALF_WIDTH = 5.4;
export const PLAYER_CLAMP_X = 4.45;
export const PLAYER_Z = 0;
export const SPAWN_Z = -66;
export const DESPAWN_Z = 10;
export const BASE_FORWARD_SPEED = 11.5; // m/s visual & distance progression
export const KILLS_PER_CLEAR = 30;
export const PRESSURE_LIMIT = 10;
export const MAX_VISIBLE_SQUAD = 24;

export interface WeaponSpec {
  id: WeaponId;
  color: string;
  hex: number;
  damageMult: number;
  fireRateBase: number; // shots per second
  projectileSpeed: number;
  spreadRad: number;
  basePierce: number;
  baseBounce: number;
  pellets: number;
  homing?: boolean;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  blue_falcon: {
    id: 'blue_falcon',
    color: '#38bdf8',
    hex: 0x38bdf8,
    damageMult: 1.0,
    fireRateBase: 4.4,
    projectileSpeed: 54,
    spreadRad: 0.035,
    basePierce: 0,
    baseBounce: 0,
    pellets: 1,
  },
  nova_shotgun: {
    id: 'nova_shotgun',
    color: '#fb923c',
    hex: 0xfb923c,
    damageMult: 0.62,
    fireRateBase: 2.5,
    projectileSpeed: 48,
    spreadRad: 0.24,
    basePierce: 1,
    baseBounce: 0,
    pellets: 3,
  },
  ion_beam: {
    id: 'ion_beam',
    color: '#22d3ee',
    hex: 0x22d3ee,
    damageMult: 1.45,
    fireRateBase: 3.1,
    projectileSpeed: 74,
    spreadRad: 0.015,
    basePierce: 2,
    baseBounce: 0,
    pellets: 1,
  },
  vulcan_gatling: {
    id: 'vulcan_gatling',
    color: '#facc15',
    hex: 0xfacc15,
    damageMult: 0.72,
    fireRateBase: 7.4,
    projectileSpeed: 58,
    spreadRad: 0.085,
    basePierce: 0,
    baseBounce: 0,
    pellets: 1,
  },
  homing_pod: {
    id: 'homing_pod',
    color: '#c084fc',
    hex: 0xc084fc,
    damageMult: 1.35,
    fireRateBase: 2.8,
    projectileSpeed: 44,
    spreadRad: 0.16,
    basePierce: 0,
    baseBounce: 1,
    pellets: 2,
    homing: true,
  },
};

export const WEAPON_LIST: WeaponId[] = [
  'blue_falcon',
  'nova_shotgun',
  'ion_beam',
  'vulcan_gatling',
  'homing_pod',
];

export interface BiomeConfig {
  id: BiomeId;
  backdropUrl: string;
  skyTop: number;
  fogColor: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  roadTint: number;
  railAccent: number;
}

export const BIOMES: BiomeConfig[] = [
  {
    id: 'harbor',
    backdropUrl: '/src/assets/images/royal_biome_citadel_1797496891344.jpg',
    skyTop: 0x38bdf8,
    fogColor: 0x7dd3fc,
    sunColor: 0xfff7dc,
    sunIntensity: 2.35,
    hemiSky: 0x93c5fd,
    hemiGround: 0x1d4ed8,
    roadTint: 0x2a4576,
    railAccent: 0x22d3ee,
  },
  {
    id: 'foundry',
    backdropUrl: '/src/assets/images/royal_biome_reactor_1797496893877.jpg',
    skyTop: 0xf97316,
    fogColor: 0xfdba74,
    sunColor: 0xffe1b0,
    sunIntensity: 2.45,
    hemiSky: 0xfed7aa,
    hemiGround: 0x7c2d12,
    roadTint: 0x453538,
    railAccent: 0xfacc15,
  },
  {
    id: 'orbital',
    backdropUrl: '/src/assets/images/royal_biome_nebula_1797496895016.jpg',
    skyTop: 0x2563eb,
    fogColor: 0x38bdf8,
    sunColor: 0xe0f2fe,
    sunIntensity: 2.3,
    hemiSky: 0x818cf8,
    hemiGround: 0x0f172a,
    roadTint: 0x1e2e5c,
    railAccent: 0x38bdf8,
  },
];

export const TITLE_KEY_ART_URL = '/src/assets/images/royal_sci_fi_hero_art_1797496890893.jpg';

export interface BaseUpgradeSpec {
  key: BaseUpgradeKey;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  formatValue: (level: number) => string;
}

export const BASE_UPGRADE_SPECS: BaseUpgradeSpec[] = [
  {
    key: 'startingShots',
    maxLevel: 3,
    baseCost: 175,
    costStep: 220,
    formatValue: (lvl) => `${1 + lvl}`,
  },
  {
    key: 'captainHp',
    maxLevel: 8,
    baseCost: 55,
    costStep: 45,
    formatValue: (lvl) => `${100 + lvl * 12}`,
  },
  {
    key: 'basePower',
    maxLevel: 10,
    baseCost: 55,
    costStep: 50,
    formatValue: (lvl) => `${100 + lvl * 8}%`,
  },
  {
    key: 'startingArmor',
    maxLevel: 4,
    baseCost: 80,
    costStep: 95,
    formatValue: (lvl) => `${lvl}×`,
  },
  {
    key: 'supportEnergy',
    maxLevel: 6,
    baseCost: 55,
    costStep: 50,
    formatValue: (lvl) => `${15 + lvl * 12}%`,
  },
];

export function getBaseUpgradeCost(key: BaseUpgradeKey, currentLevel: number): number {
  const spec = BASE_UPGRADE_SPECS.find((s) => s.key === key)!;
  return spec.baseCost + currentLevel * spec.costStep;
}

export const BOSS_ORDER: BossArchetype[] = ['titan', 'pyro', 'aegis', 'hyperion'];
