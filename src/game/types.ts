export type GamePhase = 'title' | 'playing' | 'paused' | 'draft' | 'gameover';

export type Language = 'zh' | 'en';

export type BiomeId = 'harbor' | 'foundry' | 'orbital';

export type WeaponId =
  | 'blue_falcon'
  | 'nova_shotgun'
  | 'ion_beam'
  | 'vulcan_gatling'
  | 'homing_pod';

export type EnemyArchetype =
  | 'swarmer'
  | 'shield'
  | 'repair'
  | 'relay'
  | 'charger'
  | 'barrel';

export type BossArchetype = 'titan' | 'pyro' | 'aegis' | 'hyperion';

export type GateKind =
  | 'squad'
  | 'shots'
  | 'power'
  | 'firerate'
  | 'range'
  | 'hp'
  | 'armor'
  | 'pierce'
  | 'bounce'
  | 'weapon';

export type BaseUpgradeKey =
  | 'startingShots'
  | 'captainHp'
  | 'basePower'
  | 'startingArmor'
  | 'supportEnergy';

export interface BaseUpgrades {
  startingShots: number;
  captainHp: number;
  basePower: number;
  startingArmor: number;
  supportEnergy: number;
}

export interface SettingsState {
  language: Language;
  muted: boolean;
  volume: number;
  screenShake: boolean;
}

export interface RunRecord {
  id: string;
  score: number;
  distance: number;
  bosses: number;
  kills: number;
  weaponId: WeaponId;
  biome: BiomeId;
  creditsEarned: number;
  timestamp: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  bosses: number;
  distance: number;
  isPlayer?: boolean;
}

export interface PlayerProfile {
  callsign: string;
  credits: number;
  totalCreditsEarned: number;
  runsCompleted: number;
  personalBest: number;
  baseUpgrades: BaseUpgrades;
  history: RunRecord[];
  settings: SettingsState;
}

export interface GateEntity {
  id: number;
  pairId: number;
  lane: 'left' | 'right';
  x: number;
  z: number;
  width: number;
  kind: GateKind;
  value: number;
  baseValue: number;
  isMultiplier: boolean; // e.g., ÷2 or ×2
  weaponId?: WeaponId;
  shootProgress: number; // 0..1 progress to next tick increment
  hitsRequiredPerStep: number;
  passed: boolean;
  hitFlash: number;
  movingAmp: number;
  movingPhase: number;
}

export interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  radius: number;
  lane: 'left' | 'right';
  hitFlash: number;
  dead: boolean;
  koTimer: number; // > 0 during KO knockback/topple animation
  koVx: number;
  koVz: number;
  // Archetype-specific timers
  actionTimer: number;
  telegraphTimer: number; // > 0 means charger windup active
  charging: boolean;
  isElite: boolean;
}

export interface BossDangerZone {
  id: number;
  x: number;
  width: number;
  zStart: number;
  zEnd: number;
  windup: number;
  maxWindup: number;
  activeTimer: number;
  triggered: boolean;
  kind: 'laser' | 'missile';
}

export interface BossEntity {
  id: number;
  archetype: BossArchetype;
  tier: number; // 1, 2, 3...
  x: number;
  targetX: number;
  z: number;
  hp: number;
  maxHp: number;
  coreOpen: boolean;
  coreTimer: number;
  attackTimer: number;
  hitFlash: number;
  coreHitFlash: number;
  dead: boolean;
  koTimer: number;
  dangerZones: BossDangerZone[];
}

export interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  weaponId: WeaponId;
  pierceLeft: number;
  bounceLeft: number;
  life: number;
  maxRangeZ: number;
  originZ: number;
  homing: boolean;
  hitIds: number[];
}

export interface PickupEntity {
  id: number;
  kind: 'boss_chest' | 'star_core';
  x: number;
  z: number;
  collected: boolean;
}

export interface DraftCard {
  id: string;
  kind:
    | 'weapon_fusion'
    | 'support_cd'
    | 'auto_airraid'
    | 'pierce'
    | 'bounce'
    | 'armor_pack'
    | 'overdrive_heal'
    | 'crit_core'
    | 'squad_drop'
    | 'power_surge'
    | 'rapid_core';
  weaponId?: WeaponId;
  rarity: 'common' | 'rare' | 'epic';
  value: number;
}

export interface SimEvent {
  type:
    | 'shot'
    | 'gate_hit'
    | 'gate_flip'
    | 'gate_pass'
    | 'enemy_hit'
    | 'enemy_kill'
    | 'barrel_explode'
    | 'boss_spawn'
    | 'boss_crit'
    | 'boss_kill'
    | 'player_hurt'
    | 'armor_break'
    | 'support_strike'
    | 'airraid_strike'
    | 'field_clear'
    | 'overdrive'
    | 'chest_open'
    | 'star_core'
    | 'breach_warn'
    | 'breach_clear'
    | 'counter_barrage';
  x: number;
  z: number;
  value?: number;
  label?: string;
  color?: string;
  weaponId?: WeaponId;
  heavy?: boolean;
}

export interface InputState {
  moveAxis: number; // -1..1 from A/D or Arrows
  pointerTargetX: number | null; // world X if dragging pointer
  triggerSupport: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  squadCount: number;
  squadRank: number;
  isSolo: boolean;
  score: number;
  distance: number;
  biome: BiomeId;
  bossesDefeated: number;
  leftPressure: number;
  rightPressure: number;
  pressureLimit: number;
  breachSide: 'left' | 'right' | null;
  breachTimer: number;
  counterWarnSide: 'left' | 'right' | null;
  counterWarnTimer: number;
  killsInCycle: number;
  killsPerClear: number;
  totalKills: number;
  combo: number;
  comboMult: number;
  overdriveTimer: number;
  powerPct: number;
  fireRatePct: number;
  shotsPerSec: number;
  rangeMeters: number;
  shotsCount: number;
  pierceCount: number;
  bounceCount: number;
  primaryWeapon: WeaponId;
  weaponLevel: number;
  fusedWeapons: WeaponId[];
  supportEnergy: number; // 0..100
  supportCooldown: number;
  supportMaxCooldown: number;
  autoAirRaidLevel: number;
  starCores: number;
  freeRerolls: number;
  creditsEarned: number;
  perfectGates: number;
  boss: {
    archetype: BossArchetype;
    tier: number;
    hp: number;
    maxHp: number;
    coreOpen: boolean;
  } | null;
  bossWarningTimer: number;
  draftCards: DraftCard[];
  rerollCost: number;
  upgradeLog: { label: string; level: number }[];
  runStats: RunStats | null;
}

export interface RunStats {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  distance: number;
  bossesDefeated: number;
  totalKills: number;
  perfectGates: number;
  creditsEarned: number;
  weaponId: WeaponId;
  biome: BiomeId;
  maxCombo: number;
  peakSquad: number;
}

export interface GameSimulation {
  phase: GamePhase;
  time: number;
  distance: number;
  biomeIndex: number;
  biome: BiomeId;
  // Player & Squad
  playerX: number;
  playerVx: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  squadCount: number;
  totalRecruited: number;
  squadRank: number;
  everRecruited: boolean;
  // Combat Stats
  primaryWeapon: WeaponId;
  weaponLevel: number;
  fusedWeapons: WeaponId[];
  shotsCount: number;
  powerMult: number;
  fireRateMult: number;
  rangeMeters: number;
  pierceCount: number;
  bounceCount: number;
  critCoreBonus: number;
  overdriveHealLevel: number;
  fireCooldown: number;
  fusionCycleIndex: number;
  // Support & Special
  supportEnergy: number;
  supportCooldown: number;
  supportMaxCooldown: number;
  supportLevel: number;
  supportJetTimer: number;
  autoAirRaidLevel: number;
  autoAirRaidTimer: number;
  overdriveTimer: number;
  invulnTimer: number;
  hitstopTimer: number;
  cameraTrauma: number;
  // Score, Combo & Defense Pressure
  score: number;
  combo: number;
  maxCombo: number;
  peakSquad: number;
  perfectGates: number;
  gatesPassed: number;
  killsInCycle: number;
  totalKills: number;
  creditsEarned: number;
  starCores: number;
  freeRerolls: number;
  leftPressure: number;
  rightPressure: number;
  breachSide: 'left' | 'right' | null;
  breachTimer: number;
  breachHoldSec: number;
  breachKills: number;
  counterWarnSide: 'left' | 'right' | null;
  counterWarnTimer: number;
  // Progression & Spawners
  bossesDefeated: number;
  nextBossDistance: number;
  bossWarningTimer: number;
  gateSpawnTimer: number;
  waveSpawnTimer: number;
  nextEntityId: number;
  nextPairId: number;
  // World Entities
  gates: GateEntity[];
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  projectiles: ProjectileEntity[];
  pickups: PickupEntity[];
  // Draft & Logs
  draftCards: DraftCard[];
  rerollCost: number;
  upgradeCounts: Record<string, number>;
  // Transient per-frame events
  events: SimEvent[];
  // Frozen end stats
  runStats: RunStats | null;
  // Deterministic PRNG state
  rngState: number;
}
