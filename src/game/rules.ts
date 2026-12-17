import {
  BASE_FORWARD_SPEED,
  BIOMES,
  BOSS_ORDER,
  DESPAWN_Z,
  KILLS_PER_CLEAR,
  MAX_VISIBLE_SQUAD,
  PLAYER_CLAMP_X,
  PLAYER_Z,
  PRESSURE_LIMIT,
  SPAWN_Z,
  WEAPON_LIST,
  WEAPONS,
} from './config';
import {
  BossEntity,
  DraftCard,
  EnemyArchetype,
  EnemyEntity,
  GameSimulation,
  GateEntity,
  GateKind,
  HudSnapshot,
  InputState,
  PlayerProfile,
  ProjectileEntity,
  WeaponId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nextRand(sim: GameSimulation): number {
  // Mulberry32 deterministic PRNG step
  let t = (sim.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randRange(sim: GameSimulation, min: number, max: number): number {
  return min + nextRand(sim) * (max - min);
}

function randChoice<T>(sim: GameSimulation, arr: T[]): T {
  return arr[Math.min(arr.length - 1, Math.floor(nextRand(sim) * arr.length))];
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 40) return 4;
  if (combo >= 20) return 3;
  if (combo >= 8) return 2;
  return 1;
}

export function getEffectiveShotsPerSec(sim: GameSimulation): number {
  const spec = WEAPONS[sim.primaryWeapon];
  const odBoost = sim.overdriveTimer > 0 ? 1.32 : 1;
  return spec.fireRateBase * sim.fireRateMult * odBoost;
}

export function getSquadFireBonus(sim: GameSimulation): number {
  // Sub-linear squad scaling + capped rank bonus so full squads feel punchy without breaking late bosses
  const countBonus = 1 + Math.pow(sim.squadCount, 0.78) * 0.14 + (sim.squadRank - 1) * 0.24;
  const soloBonus = !sim.everRecruited ? 1.24 : 1;
  return countBonus * soloBonus;
}

export function applyDiminishedPower(current: number, rawDelta: number): number {
  if (rawDelta <= 0) return Math.max(0.55, current + rawDelta);
  const damp = 1 + Math.max(0, current - 1.65) * 0.65;
  return clamp(current + rawDelta / damp, 0.55, 4.8);
}

export function applyDiminishedFireRate(current: number, rawDelta: number): number {
  if (rawDelta <= 0) return Math.max(0.6, current + rawDelta);
  const damp = 1 + Math.max(0, current - 1.5) * 0.75;
  return clamp(current + rawDelta / damp, 0.6, 3.0);
}

export function estimatePlayerDps(sim: GameSimulation): number {
  const spec = WEAPONS[sim.primaryWeapon];
  const weaponBonus = Math.min(26, (sim.weaponLevel - 1) * 2.2);
  const perShot = (12 + weaponBonus) * spec.damageMult * sim.powerMult * getSquadFireBonus(sim);
  const primaryDps = perShot * sim.shotsCount * (spec.fireRateBase * sim.fireRateMult);
  const fusedFactor = sim.fusedWeapons.length > 0 ? 1.28 : 1;
  return primaryDps * fusedFactor;
}

export function createInitialSimulation(profile: PlayerProfile, seed = 1337): GameSimulation {
  const up = profile.baseUpgrades;
  const maxHp = 100 + up.captainHp * 12;
  const startArmor = up.startingArmor;
  const startEnergy = clamp(15 + up.supportEnergy * 12, 0, 100);

  const sim: GameSimulation = {
    phase: 'playing',
    time: 0,
    distance: 0,
    biomeIndex: 0,
    biome: BIOMES[0].id,
    playerX: 0,
    playerVx: 0,
    hp: maxHp,
    maxHp,
    armor: startArmor,
    maxArmor: Math.max(5, startArmor + 3),
    squadCount: 0,
    totalRecruited: 0,
    squadRank: 1,
    everRecruited: false,
    primaryWeapon: 'blue_falcon',
    weaponLevel: 1,
    fusedWeapons: [],
    shotsCount: 1 + up.startingShots,
    powerMult: 1 + up.basePower * 0.08,
    fireRateMult: 1,
    rangeMeters: 22,
    pierceCount: 0,
    bounceCount: 0,
    critCoreBonus: 0,
    overdriveHealLevel: 0,
    fireCooldown: 0.05,
    fusionCycleIndex: 0,
    supportEnergy: startEnergy,
    supportCooldown: 0,
    supportMaxCooldown: 16,
    supportLevel: 1,
    supportJetTimer: 0,
    autoAirRaidLevel: 0,
    autoAirRaidTimer: 9,
    overdriveTimer: 0,
    invulnTimer: 0,
    hitstopTimer: 0,
    cameraTrauma: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    peakSquad: 0,
    perfectGates: 0,
    gatesPassed: 0,
    killsInCycle: 0,
    totalKills: 0,
    creditsEarned: 0,
    starCores: 0,
    freeRerolls: 0,
    leftPressure: 0,
    rightPressure: 0,
    breachSide: null,
    breachTimer: 0,
    breachHoldSec: 0,
    breachKills: 0,
    counterWarnSide: null,
    counterWarnTimer: 0,
    bossesDefeated: 0,
    nextBossDistance: 210,
    bossWarningTimer: 0,
    gateSpawnTimer: 1.5,
    waveSpawnTimer: 0.7,
    nextEntityId: 1,
    nextPairId: 1,
    gates: [],
    enemies: [],
    boss: null,
    projectiles: [],
    pickups: [],
    draftCards: [],
    rerollCost: 25,
    upgradeCounts: {},
    events: [],
    runStats: null,
    rngState: seed >>> 0 || 1337,
  };

  // Immediate joyful opening scene: first choice gate pair at z=-27 plus vanguard drones in front
  // so player gets instant explosions, sparks & combo right on second 1!
  spawnOpeningPair(sim, -27);
  spawnGatePair(sim, -52);
  spawnOpeningWave(sim);

  return sim;
}

function spawnOpeningPair(sim: GameSimulation, z: number): void {
  const pairId = sim.nextPairId++;
  sim.gates.push(
    {
      id: sim.nextEntityId++,
      pairId,
      lane: 'left',
      x: -2.45,
      z,
      width: 4.5,
      kind: 'squad',
      value: 6,
      baseValue: 6,
      isMultiplier: false,
      shootProgress: 0,
      hitsRequiredPerStep: 5,
      passed: false,
      hitFlash: 0,
      movingAmp: 0,
      movingPhase: 0,
    },
    {
      id: sim.nextEntityId++,
      pairId,
      lane: 'right',
      x: 2.45,
      z,
      width: 4.5,
      kind: 'shots',
      value: 1,
      baseValue: 1,
      isMultiplier: false,
      shootProgress: 0,
      hitsRequiredPerStep: 8,
      passed: false,
      hitFlash: 0,
      movingAmp: 0,
      movingPhase: 0,
    },
  );
}

function spawnOpeningWave(sim: GameSimulation): void {
  // Immediate front-of-gate vanguard + rear pack for instant visceral explosions & sparks
  const positions = [
    { x: 0.0, z: -15.5 },
    { x: -1.7, z: -18.5 },
    { x: 1.8, z: -19.5 },
    { x: -1.2, z: -36 },
    { x: 1.5, z: -39 },
  ];
  for (const p of positions) {
    const enemy = createEnemy(sim, 'swarmer', p.x, p.z, false);
    if (p.z > -22) {
      enemy.hp = 12;
      enemy.maxHp = 12;
      enemy.vz = 4.8;
    }
    sim.enemies.push(enemy);
  }
}

export function spawnGatePair(sim: GameSimulation, z = SPAWN_Z): void {
  const pairId = sim.nextPairId++;
  const stage = sim.bossesDefeated;
  const early = sim.gatesPassed < 3;

  // Decide left and right gate roles
  const offerWeapon = sim.gatesPassed > 0 && sim.gatesPassed % 4 === 2;
  const makeGate = (lane: 'left' | 'right', forcePositive: boolean, isWeaponSlot: boolean): GateEntity => {
    const x = lane === 'left' ? -2.45 : 2.45;
    if (isWeaponSlot) {
      const candidates = WEAPON_LIST.filter((w) => w !== sim.primaryWeapon);
      const weaponId = randChoice(sim, candidates);
      return {
        id: sim.nextEntityId++,
        pairId,
        lane,
        x,
        z,
        width: 4.5,
        kind: 'weapon',
        value: 1,
        baseValue: 1,
        isMultiplier: false,
        weaponId,
        shootProgress: 0,
        hitsRequiredPerStep: 10,
        passed: false,
        hitFlash: 0,
        movingAmp: 0,
        movingPhase: 0,
      };
    }

    const roll = nextRand(sim);
    let kind: GateKind = 'squad';
    let value = 4;
    let isMultiplier = false;
    let hitsRequired = 4;

    if (forcePositive) {
      if (roll < 0.28) {
        kind = 'squad';
        value = Math.min(8, Math.round(3 + stage * 0.55 + nextRand(sim) * 3));
        hitsRequired = 5;
      } else if (roll < 0.48) {
        kind = 'power';
        value = Math.min(20, Math.round(10 + stage * 1.5 + nextRand(sim) * 7));
        hitsRequired = 5;
      } else if (roll < 0.66) {
        kind = 'firerate';
        value = Math.min(18, Math.round(8 + nextRand(sim) * 8));
        hitsRequired = 6;
      } else if (roll < 0.77) {
        kind = 'shots';
        value = 1;
        hitsRequired = 11;
      } else if (roll < 0.87) {
        kind = 'hp';
        value = Math.round(18 + stage * 5);
        hitsRequired = 5;
      } else if (roll < 0.94) {
        kind = 'armor';
        value = 1;
        hitsRequired = 10;
      } else {
        kind = nextRand(sim) < 0.5 ? 'pierce' : 'bounce';
        value = 1;
        hitsRequired = 10;
      }
    } else {
      // Shootable red penalty gate that can be reversed into a positive bonus with focused fire
      if (roll < 0.36) {
        kind = 'squad';
        value = -Math.min(12, Math.round(4 + nextRand(sim) * 4 + stage * 1.4));
        hitsRequired = 4;
      } else if (roll < 0.66) {
        kind = 'power';
        value = -Math.min(28, Math.round(12 + nextRand(sim) * 10 + stage * 2));
        hitsRequired = 4;
      } else if (roll < 0.84) {
        kind = 'firerate';
        value = -Math.min(24, Math.round(10 + nextRand(sim) * 9 + stage * 1.5));
        hitsRequired = 4;
      } else {
        kind = 'squad';
        value = -2; // ÷2 multiplier gate that flips into ×2!
        isMultiplier = true;
        hitsRequired = 9;
      }
    }

    // Scale gate shot durability with current player volley volume so late-game gates cannot be instant-maxed
    const volleyScale = Math.max(1, (getEffectiveShotsPerSec(sim) * sim.shotsCount) / 6.5);
    const scaledHitsRequired = Math.max(hitsRequired, Math.round(hitsRequired * Math.pow(volleyScale, 0.78)));
    const movingChance = early ? 0 : Math.min(0.45, 0.16 + stage * 0.08);
    const movingAmp = stage >= 1 && nextRand(sim) < movingChance ? 0.95 : 0;

    return {
      id: sim.nextEntityId++,
      pairId,
      lane,
      x,
      z,
      width: 4.5,
      kind,
      value,
      baseValue: value,
      isMultiplier,
      shootProgress: 0,
      hitsRequiredPerStep: scaledHitsRequired,
      passed: false,
      hitFlash: 0,
      movingAmp,
      movingPhase: nextRand(sim) * Math.PI * 2,
    };
  };

  if (offerWeapon) {
    const weaponOnLeft = nextRand(sim) < 0.5;
    sim.gates.push(
      makeGate('left', !weaponOnLeft, weaponOnLeft),
      makeGate('right', weaponOnLeft, !weaponOnLeft),
    );
  } else {
    const redOnLeft = nextRand(sim) < 0.5;
    // Stage 2+ occasionally spawns a tense dual-red gauntlet where you must focus-fire one lane to flip it!
    const dualRed = stage >= 2 && nextRand(sim) < Math.min(0.32, 0.12 + (stage - 2) * 0.07);
    const bothPositive = !dualRed && early && nextRand(sim) < 0.45;
    sim.gates.push(
      makeGate('left', !dualRed && (bothPositive || !redOnLeft), false),
      makeGate('right', !dualRed && (bothPositive || redOnLeft), false),
    );
  }
}

function createEnemy(
  sim: GameSimulation,
  archetype: EnemyArchetype,
  x: number,
  z: number,
  isElite: boolean,
): EnemyEntity {
  // Exponential stage scaling + distance curve so Stage 2+ enemies match late-game builds
  const expStage = Math.pow(1.64, sim.bossesDefeated);
  const distFactor = 1 + sim.distance / 430;
  // Gentle adaptive floor in Stage 2+ prevents runaway power builds from trivializing waves
  const adaptiveFactor =
    sim.bossesDefeated >= 2
      ? Math.max(1, Math.pow(estimatePlayerDps(sim) / (190 * Math.pow(1.55, sim.bossesDefeated - 1)), 0.38))
      : 1;
  const stageScale = expStage * distFactor * adaptiveFactor;
  const speedScale = 1 + Math.min(0.68, sim.bossesDefeated * 0.1 + sim.distance / 3200);
  const eliteMult = isElite ? 2.35 + sim.bossesDefeated * 0.15 : 1;

  let baseHp = 22;
  let vz = 6.2;
  let radius = 0.68;

  switch (archetype) {
    case 'swarmer':
      baseHp = 18;
      vz = 7.4;
      radius = 0.62;
      break;
    case 'shield':
      baseHp = 66;
      vz = 4.6;
      radius = 0.92;
      break;
    case 'repair':
      baseHp = 38;
      vz = 5.0;
      radius = 0.72;
      break;
    case 'relay':
      baseHp = 58;
      vz = 3.9;
      radius = 0.88;
      break;
    case 'charger':
      baseHp = 40;
      vz = 6.2;
      radius = 0.76;
      break;
    case 'barrel':
      baseHp = 20;
      vz = BASE_FORWARD_SPEED * 0.72;
      radius = 0.78;
      break;
  }

  const maxHp =
    archetype === 'barrel'
      ? Math.round(baseHp * Math.min(4.5, 1 + sim.bossesDefeated * 0.45))
      : Math.round(baseHp * stageScale * eliteMult);
  const finalVz = archetype === 'barrel' ? vz : vz * speedScale;
  return {
    id: sim.nextEntityId++,
    archetype,
    x: clamp(x, -PLAYER_CLAMP_X + 0.3, PLAYER_CLAMP_X - 0.3),
    z,
    vx: 0,
    vz: finalVz,
    hp: maxHp,
    maxHp,
    radius,
    lane: x < 0 ? 'left' : 'right',
    hitFlash: 0,
    dead: false,
    koTimer: 0,
    koVx: 0,
    koVz: 0,
    actionTimer: randRange(sim, 1.3, 2.5),
    telegraphTimer: 0,
    charging: false,
    isElite,
  };
}

function spawnWave(sim: GameSimulation): void {
  const stage = sim.bossesDefeated;
  const budget = Math.min(14, Math.round(3 + sim.distance / 100 + stage * 1.7));
  const laneSign = nextRand(sim) < 0.5 ? -1 : 1;
  const clusterX = laneSign * randRange(sim, 0.8, 3.2);
  // Stage 2+ introduces dual-lane pincer waves so both sides require active lane control!
  const isPincer = stage >= 2 && nextRand(sim) < Math.min(0.6, 0.25 + (stage - 2) * 0.12);

  // Occasional explosive barrel right in front of the pack!
  if (nextRand(sim) < 0.28) {
    sim.enemies.push(createEnemy(sim, 'barrel', clusterX, SPAWN_Z + 5, false));
  }

  for (let i = 0; i < budget; i++) {
    const roll = nextRand(sim);
    let arch: EnemyArchetype = 'swarmer';
    const specialistBoost = Math.min(0.18, stage * 0.04);
    if (sim.distance > 45 && roll > 0.88 - specialistBoost * 0.6) arch = 'charger';
    else if (sim.distance > 75 && roll > 0.78 - specialistBoost * 0.8) arch = 'repair';
    else if (sim.distance > 110 && roll > 0.71 - specialistBoost) arch = 'relay';
    else if (sim.distance > 30 && roll > 0.58 - specialistBoost * 0.8) arch = 'shield';

    const waveCenter = isPincer && i % 2 === 1 ? -clusterX : clusterX;
    const spreadX = waveCenter + randRange(sim, -2.0, 2.0);
    const spreadZ = SPAWN_Z - i * 1.7 + randRange(sim, -1.1, 1.1);
    const eliteChance = Math.min(0.65, 0.24 + stage * 0.09);
    const isElite = (i === 0 || (stage >= 3 && i === 3)) && sim.distance > 65 && nextRand(sim) < eliteChance;
    sim.enemies.push(createEnemy(sim, arch, spreadX, spreadZ, isElite));
  }
}

export function spawnBoss(sim: GameSimulation): void {
  const tier = sim.bossesDefeated + 1;
  const archetype = BOSS_ORDER[(tier - 1) % BOSS_ORDER.length];
  const baseHp = Math.round(820 * Math.pow(1.94, tier - 1) * (1 + (tier - 1) * 0.18));
  // Adaptive combat floor guarantees every Boss fight delivers a tense multi-second showdown
  const estDps = estimatePlayerDps(sim);
  const targetFightSec = 7.5 + Math.min(7.5, (tier - 1) * 1.35);
  const maxHp = Math.round(Math.max(baseHp, estDps * targetFightSec));

  const boss: BossEntity = {
    id: sim.nextEntityId++,
    archetype,
    tier,
    x: 0,
    targetX: 0,
    z: -48,
    hp: maxHp,
    maxHp,
    coreOpen: false,
    coreTimer: 3.0,
    attackTimer: Math.max(1.6, 2.6 - tier * 0.12),
    hitFlash: 0,
    coreHitFlash: 0,
    dead: false,
    koTimer: 0,
    dangerZones: [],
  };
  sim.boss = boss;
  sim.bossWarningTimer = 2.4;
  sim.events.push({ type: 'boss_spawn', x: 0, z: -26, value: tier, heavy: true });
}

export function generateDraftCards(sim: GameSimulation): DraftCard[] {
  const pool: DraftCard[] = [];

  // Offer a weapon fusion card
  const unfused = WEAPON_LIST.filter((w) => w !== sim.primaryWeapon && !sim.fusedWeapons.includes(w));
  const weaponPick = unfused.length > 0 ? randChoice(sim, unfused) : randChoice(sim, WEAPON_LIST);
  pool.push({
    id: `card-${sim.nextEntityId++}`,
    kind: 'weapon_fusion',
    weaponId: weaponPick,
    rarity: 'epic',
    value: 1,
  });

  if (sim.supportMaxCooldown > 10) {
    pool.push({
      id: `card-${sim.nextEntityId++}`,
      kind: 'support_cd',
      rarity: 'rare',
      value: 2,
    });
  }

  pool.push(
    { id: `card-${sim.nextEntityId++}`, kind: 'auto_airraid', rarity: 'epic', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'pierce', rarity: 'rare', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'bounce', rarity: 'rare', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'armor_pack', rarity: 'common', value: 2 },
    { id: `card-${sim.nextEntityId++}`, kind: 'overdrive_heal', rarity: 'rare', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'crit_core', rarity: 'rare', value: 25 },
    { id: `card-${sim.nextEntityId++}`, kind: 'squad_drop', rarity: 'common', value: 6 + sim.bossesDefeated * 2 },
    { id: `card-${sim.nextEntityId++}`, kind: 'power_surge', rarity: 'common', value: 24 },
    { id: `card-${sim.nextEntityId++}`, kind: 'rapid_core', rarity: 'common', value: 18 },
  );

  // Pick 3 distinct cards
  const chosen: DraftCard[] = [];
  const available = [...pool];
  while (chosen.length < 3 && available.length > 0) {
    const idx = Math.floor(nextRand(sim) * available.length);
    chosen.push(available.splice(idx, 1)[0]);
  }
  return chosen;
}

export function applyDraftCard(sim: GameSimulation, cardIndex: number): boolean {
  if (sim.phase !== 'draft') return false;
  const card = sim.draftCards[cardIndex];
  if (!card) return false;

  const track = (key: string) => {
    sim.upgradeCounts[key] = (sim.upgradeCounts[key] ?? 0) + 1;
  };

  switch (card.kind) {
    case 'weapon_fusion': {
      const wid = card.weaponId ?? 'ion_beam';
      if (wid !== sim.primaryWeapon && !sim.fusedWeapons.includes(wid)) {
        sim.fusedWeapons.push(wid);
      }
      sim.weaponLevel += 1;
      sim.powerMult = applyDiminishedPower(sim.powerMult, 0.1);
      track(`weapon_${wid}`);
      break;
    }
    case 'support_cd':
      sim.supportMaxCooldown = Math.max(9, sim.supportMaxCooldown - card.value);
      sim.supportLevel += 1;
      sim.supportEnergy = clamp(sim.supportEnergy + 30, 0, 100);
      track('support_cd');
      break;
    case 'auto_airraid':
      sim.autoAirRaidLevel = Math.min(3, sim.autoAirRaidLevel + 1);
      sim.autoAirRaidTimer = Math.min(sim.autoAirRaidTimer, 2.5);
      track('auto_airraid');
      break;
    case 'pierce':
      sim.pierceCount = Math.min(3, sim.pierceCount + card.value);
      track('pierce');
      break;
    case 'bounce':
      sim.bounceCount = Math.min(3, sim.bounceCount + card.value);
      track('bounce');
      break;
    case 'armor_pack':
      sim.armor = Math.min(sim.maxArmor, sim.armor + card.value);
      sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + sim.maxHp * 0.22));
      track('armor_pack');
      break;
    case 'overdrive_heal':
      sim.overdriveHealLevel = Math.min(3, sim.overdriveHealLevel + 1);
      sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + sim.maxHp * 0.18));
      track('overdrive_heal');
      break;
    case 'crit_core':
      sim.critCoreBonus = Math.min(0.75, sim.critCoreBonus + card.value / 100);
      track('crit_core');
      break;
    case 'squad_drop':
      recruitSquad(sim, Math.min(8, card.value));
      track('squad_drop');
      break;
    case 'power_surge':
      sim.powerMult = applyDiminishedPower(sim.powerMult, card.value / 100);
      track('power_surge');
      break;
    case 'rapid_core':
      sim.fireRateMult = applyDiminishedFireRate(sim.fireRateMult, card.value / 100);
      sim.rangeMeters = Math.min(38, sim.rangeMeters + 2);
      track('rapid_core');
      break;
  }

  // Advance biome smoothly after drafting!
  sim.biomeIndex = sim.bossesDefeated % BIOMES.length;
  sim.biome = BIOMES[sim.biomeIndex].id;
  sim.draftCards = [];
  sim.phase = 'playing';
  sim.overdriveTimer = Math.max(sim.overdriveTimer, 2.0);
  sim.events.push({ type: 'overdrive', x: sim.playerX, z: PLAYER_Z, label: 'EVOLVED!' });
  return true;
}

export function rerollDraft(
  sim: GameSimulation,
  availableCredits: number,
): { rerolled: boolean; costPaid: number } {
  if (sim.phase !== 'draft') return { rerolled: false, costPaid: 0 };
  if (sim.freeRerolls > 0) {
    sim.freeRerolls -= 1;
    sim.draftCards = generateDraftCards(sim);
    return { rerolled: true, costPaid: 0 };
  }
  if (availableCredits < sim.rerollCost) {
    return { rerolled: false, costPaid: 0 };
  }
  const cost = sim.rerollCost;
  sim.rerollCost += 15;
  sim.draftCards = generateDraftCards(sim);
  return { rerolled: true, costPaid: cost };
}

function recruitSquad(sim: GameSimulation, delta: number): void {
  if (delta > 0) {
    sim.everRecruited = true;
    sim.totalRecruited += delta;
    sim.squadCount = clamp(sim.squadCount + delta, 0, MAX_VISIBLE_SQUAD);
    // Cap squadRank at 5 so late-game recruitment cannot scale DPS infinitely
    sim.squadRank = Math.min(5, 1 + Math.floor(sim.totalRecruited / 15));
    sim.peakSquad = Math.max(sim.peakSquad, sim.squadCount);
  } else if (delta < 0) {
    sim.squadCount = Math.max(0, sim.squadCount + delta);
  }
}

export function shootGate(sim: GameSimulation, gate: GateEntity, power: number): void {
  gate.hitFlash = 0.1;
  if (gate.kind === 'weapon') return;

  const wasNegative = gate.value < 0;
  // Once a gate is already positive, upgrading it further costs extra focus fire
  const progressFactor = wasNegative ? 1 : 0.65;
  gate.shootProgress += (power * progressFactor) / gate.hitsRequiredPerStep;

  if (gate.shootProgress >= 1) {
    const steps = Math.floor(gate.shootProgress);
    gate.shootProgress -= steps;

    if (gate.isMultiplier) {
      if (gate.value < 0) {
        gate.value = 2; // Flipped from ÷2 to ×2!
      } else {
        gate.value = Math.min(2, gate.value); // Cap multiplier gate at ×2
      }
    } else {
      const stepAmt =
        gate.kind === 'power' || gate.kind === 'firerate'
          ? 2
          : gate.kind === 'hp'
            ? 4
            : 1;
      gate.value += steps * stepAmt;
      if (gate.value === 0) gate.value = stepAmt;
      const cap =
        gate.kind === 'shots' || gate.kind === 'armor' || gate.kind === 'pierce' || gate.kind === 'bounce'
          ? 2
          : gate.kind === 'squad'
            ? 10
            : 26;
      gate.value = Math.min(cap, gate.value);
    }

    if (wasNegative && gate.value > 0) {
      sim.events.push({
        type: 'gate_flip',
        x: gate.x,
        z: gate.z,
        value: gate.value,
        label: 'FLIP!',
        heavy: true,
      });
      sim.score += 250 * getComboMultiplier(sim.combo);
      sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.18);
    } else {
      sim.events.push({ type: 'gate_hit', x: gate.x, z: gate.z, value: gate.value });
    }
  } else {
    sim.events.push({ type: 'gate_hit', x: gate.x, z: gate.z });
  }
}

export function applyGatePass(sim: GameSimulation, gate: GateEntity): void {
  gate.passed = true;
  // Also mark sibling gate in same pair as passed so player cannot double-dip both lanes
  for (const other of sim.gates) {
    if (other.pairId === gate.pairId) {
      other.passed = true;
    }
  }

  sim.gatesPassed += 1;
  const isPositive = gate.kind === 'weapon' || gate.value > 0;
  const wasFlipped = gate.baseValue < 0 && gate.value > 0;

  if (isPositive) {
    sim.combo += wasFlipped ? 3 : 1;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    sim.perfectGates += 1;
    sim.creditsEarned += wasFlipped ? 4 : 2;
    sim.score += (wasFlipped ? 600 : 250) * getComboMultiplier(sim.combo);
    sim.supportEnergy = clamp(sim.supportEnergy + (wasFlipped ? 12 : 6), 0, 100);

    // Opening 3 gates grant a juicy short Overdrive burst!
    if (sim.gatesPassed <= 3 || wasFlipped) {
      triggerOverdrive(sim, wasFlipped ? 2.4 : 1.5);
    }

    // Solo mastery armor regen every 6 perfect gates
    if (!sim.everRecruited && sim.perfectGates % 6 === 0) {
      sim.armor = Math.min(sim.maxArmor, sim.armor + 1);
    }
  } else {
    sim.combo = 0;
  }

  let label = '';
  switch (gate.kind) {
    case 'squad': {
      if (gate.isMultiplier) {
        if (gate.value > 0) {
          const added = Math.min(10, Math.max(2, Math.round(sim.squadCount * 0.6)));
          recruitSquad(sim, added);
          label = `×${gate.value} SQUAD`;
        } else {
          const loss = Math.ceil(sim.squadCount / 2);
          recruitSquad(sim, -loss);
          label = `÷2 SQUAD`;
        }
      } else {
        recruitSquad(sim, gate.value);
        label = `${gate.value > 0 ? '+' : ''}${gate.value} SQUAD`;
      }
      break;
    }
    case 'shots':
      sim.shotsCount = clamp(sim.shotsCount + gate.value, 1, 5);
      label = `${gate.value > 0 ? '+' : ''}${gate.value} SHOTS`;
      break;
    case 'power':
      sim.powerMult = applyDiminishedPower(sim.powerMult, gate.value / 100);
      label = `${gate.value > 0 ? '+' : ''}${gate.value}% PWR`;
      break;
    case 'firerate':
      sim.fireRateMult = applyDiminishedFireRate(sim.fireRateMult, gate.value / 100);
      label = `${gate.value > 0 ? '+' : ''}${gate.value}% RATE`;
      break;
    case 'range':
      sim.rangeMeters = clamp(sim.rangeMeters + gate.value, 14, 38);
      label = `+${gate.value}m RNG`;
      break;
    case 'hp':
      if (gate.value > 0) {
        sim.maxHp += Math.round(gate.value * 0.35);
        sim.hp = Math.min(sim.maxHp, sim.hp + gate.value);
      } else {
        applyPlayerDamage(sim, Math.abs(gate.value), false);
      }
      label = `${gate.value > 0 ? '+' : ''}${gate.value} HP`;
      break;
    case 'armor':
      sim.armor = clamp(sim.armor + gate.value, 0, sim.maxArmor);
      label = `+${gate.value} ARMOR`;
      break;
    case 'pierce':
      sim.pierceCount = Math.min(3, sim.pierceCount + gate.value);
      label = `+${gate.value} PIERCE`;
      break;
    case 'bounce':
      sim.bounceCount = Math.min(3, sim.bounceCount + gate.value);
      label = `+${gate.value} BOUNCE`;
      break;
    case 'weapon': {
      const wid = gate.weaponId ?? 'nova_shotgun';
      if (sim.primaryWeapon === 'blue_falcon' && sim.weaponLevel === 1) {
        sim.primaryWeapon = wid;
      } else if (wid !== sim.primaryWeapon && !sim.fusedWeapons.includes(wid)) {
        sim.fusedWeapons.push(wid);
      }
      sim.weaponLevel += 1;
      sim.powerMult = applyDiminishedPower(sim.powerMult, 0.08);
      label = wid.toUpperCase();
      break;
    }
  }

  sim.events.push({
    type: 'gate_pass',
    x: gate.x,
    z: PLAYER_Z,
    value: gate.value,
    label,
    color: isPositive ? '#38bdf8' : '#ef4444',
    heavy: wasFlipped || gate.kind === 'weapon',
  });
}

function triggerOverdrive(sim: GameSimulation, duration: number): void {
  const extra = sim.overdriveHealLevel * 0.4;
  sim.overdriveTimer = Math.max(sim.overdriveTimer, duration + extra);
  if (sim.overdriveHealLevel > 0) {
    sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + (sim.maxHp - sim.hp) * 0.08 * sim.overdriveHealLevel));
  }
  sim.events.push({ type: 'overdrive', x: sim.playerX, z: PLAYER_Z });
}

export function triggerSupportStrike(sim: GameSimulation): boolean {
  if (sim.phase !== 'playing') return false;
  if (sim.supportEnergy < 100 || sim.supportCooldown > 0) return false;

  sim.supportEnergy = 0;
  sim.supportCooldown = sim.supportMaxCooldown;
  sim.supportJetTimer = 1.8;
  sim.hitstopTimer = 0.055;
  sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.65);

  // Massive orbital carpet-bomb across bridge
  const strikeDmg = Math.round((135 + sim.bossesDefeated * 85) * sim.powerMult * (1 + sim.supportLevel * 0.2));
  for (const e of sim.enemies) {
    if (!e.dead && e.z > SPAWN_Z && e.z < PLAYER_Z + 4) {
      damageEnemy(sim, e, strikeDmg, true);
    }
  }
  if (sim.boss && !sim.boss.dead) {
    damageBoss(sim, strikeDmg * 1.4, true);
  }
  sim.supportEnergy = 0;
  // Relieve lane pressure & clear active danger zones
  sim.leftPressure = Math.max(0, sim.leftPressure - 4);
  sim.rightPressure = Math.max(0, sim.rightPressure - 4);
  if (sim.breachSide) {
    sim.breachSide = null;
    sim.breachTimer = 0;
  }
  if (sim.supportLevel >= 3) {
    sim.armor = Math.min(sim.maxArmor, sim.armor + 1);
  }

  sim.events.push({
    type: 'support_strike',
    x: 0,
    z: -16,
    value: strikeDmg,
    heavy: true,
  });
  return true;
}

export function applyPlayerDamage(sim: GameSimulation, rawAmount: number, isHeavyDanger: boolean): void {
  if (sim.phase !== 'playing' || sim.invulnTimer > 0) return;

  // Armor absorbs hits first!
  const armorCost = isHeavyDanger && sim.bossesDefeated >= 5 ? 2 : 1;
  if (sim.armor > 0) {
    sim.armor = Math.max(0, sim.armor - armorCost);
    sim.invulnTimer = 0.55;
    sim.hitstopTimer = 0.04;
    sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.45);
    sim.events.push({ type: 'armor_break', x: sim.playerX, z: PLAYER_Z, heavy: true });
    return;
  }

  // Squad shares a portion of incoming non-lethal damage
  const squadMitigation = sim.squadCount > 0 ? Math.max(0.55, 1 - sim.squadCount * 0.02) : 1;
  let finalDmg = Math.max(4, Math.round(rawAmount * squadMitigation));
  if (!sim.everRecruited && !isHeavyDanger) {
    finalDmg = Math.min(finalDmg, Math.ceil(sim.maxHp * 0.8));
  }

  sim.hp = Math.max(0, sim.hp - finalDmg);
  sim.combo = Math.floor(sim.combo * 0.5);
  sim.invulnTimer = 0.45;
  sim.hitstopTimer = 0.045;
  sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.55);

  if (sim.squadCount > 0 && rawAmount >= 14) {
    recruitSquad(sim, -1);
  }

  sim.events.push({
    type: 'player_hurt',
    x: sim.playerX,
    z: PLAYER_Z,
    value: finalDmg,
    heavy: true,
  });

  if (sim.hp <= 0) {
    finalizeGameOver(sim, 0);
  }
}

export function finalizeGameOver(sim: GameSimulation, previousBest: number): void {
  sim.phase = 'gameover';
  const finalCredits = Math.max(
    10,
    sim.creditsEarned + Math.floor(sim.totalKills / 6) + sim.bossesDefeated * 25,
  );
  sim.creditsEarned = finalCredits;
  sim.runStats = {
    score: Math.round(sim.score),
    bestScore: Math.max(previousBest, Math.round(sim.score)),
    isNewBest: Math.round(sim.score) > previousBest,
    distance: Math.round(sim.distance),
    bossesDefeated: sim.bossesDefeated,
    totalKills: sim.totalKills,
    perfectGates: sim.perfectGates,
    creditsEarned: finalCredits,
    weaponId: sim.primaryWeapon,
    biome: sim.biome,
    maxCombo: sim.maxCombo,
    peakSquad: sim.peakSquad,
  };
}

function fireVolley(sim: GameSimulation): void {
  const activeWeapons: WeaponId[] = [sim.primaryWeapon];
  if (sim.fusedWeapons.length > 0) {
    const fused = sim.fusedWeapons[sim.fusionCycleIndex % sim.fusedWeapons.length];
    activeWeapons.push(fused);
    sim.fusionCycleIndex += 1;
  }

  const squadMult = getSquadFireBonus(sim);
  const odDamage = sim.overdriveTimer > 0 ? 1.2 : 1;
  const earlyPierce = sim.gatesPassed < 3 ? 1 : 0;

  for (let wi = 0; wi < activeWeapons.length; wi++) {
    const wid = activeWeapons[wi];
    const spec = WEAPONS[wid];
    const isSecondary = wi > 0;
    const totalStreams = isSecondary ? Math.max(1, Math.floor(sim.shotsCount * 0.45)) : sim.shotsCount;
    const weaponLevelBonus = Math.min(26, (sim.weaponLevel - 1) * 2.2);
    const perShotDamage =
      (12 + weaponLevelBonus) *
      spec.damageMult *
      sim.powerMult *
      squadMult *
      odDamage *
      (isSecondary ? 0.55 : 1);

    for (let s = 0; s < totalStreams; s++) {
      const lateralOffset = totalStreams === 1 ? 0 : (s - (totalStreams - 1) / 2) * 0.36;
      for (let p = 0; p < spec.pellets; p++) {
        const pelletAngle =
          spec.pellets === 1
            ? (nextRand(sim) - 0.5) * spec.spreadRad
            : ((p / (spec.pellets - 1)) - 0.5) * spec.spreadRad;

        const proj: ProjectileEntity = {
          id: sim.nextEntityId++,
          x: clamp(sim.playerX + lateralOffset, -PLAYER_CLAMP_X, PLAYER_CLAMP_X),
          y: 0.95,
          z: PLAYER_Z - 1.1,
          vx: Math.sin(pelletAngle) * spec.projectileSpeed,
          vz: -Math.cos(pelletAngle) * spec.projectileSpeed,
          damage: perShotDamage / spec.pellets,
          weaponId: wid,
          pierceLeft: spec.basePierce + sim.pierceCount + earlyPierce,
          bounceLeft: spec.baseBounce + sim.bounceCount,
          life: 1.5,
          maxRangeZ: sim.rangeMeters + 12,
          originZ: PLAYER_Z - 1.1,
          homing: Boolean(spec.homing),
          hitIds: [],
        };
        sim.projectiles.push(proj);
      }
    }
  }

  sim.events.push({
    type: 'shot',
    x: sim.playerX,
    z: PLAYER_Z - 1.0,
    weaponId: sim.primaryWeapon,
  });
}

function damageEnemy(sim: GameSimulation, enemy: EnemyEntity, rawDmg: number, ignoreShield = false): void {
  if (enemy.dead) return;
  let dmg = rawDmg;
  if (enemy.archetype === 'shield' && !ignoreShield) {
    const shieldResist = sim.bossesDefeated >= 3 ? 0.48 : 0.56;
    dmg *= shieldResist;
  }
  enemy.hp -= dmg;
  enemy.hitFlash = 0.08;

  if (enemy.hp <= 0) {
    enemy.dead = true;
    enemy.koTimer = 0.34;
    enemy.koVx = (enemy.x - sim.playerX) * 1.4 + (nextRand(sim) - 0.5) * 3.5;
    enemy.koVz = -7.5;

    if (enemy.archetype === 'barrel') {
      detonateBarrel(sim, enemy);
      return;
    }

    sim.totalKills += 1;
    sim.killsInCycle += 1;
    sim.combo += 1;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    const mult = getComboMultiplier(sim.combo);
    const basePts = enemy.isElite ? 320 : enemy.archetype === 'shield' || enemy.archetype === 'relay' ? 180 : 100;
    sim.score += basePts * mult;
    sim.supportEnergy = clamp(sim.supportEnergy + (enemy.isElite ? 6 : 2.2), 0, 100);

    // Relieve lane pressure on enemy's side!
    const relief = enemy.isElite ? 3 : 1;
    if (enemy.lane === 'left') {
      sim.leftPressure = Math.max(0, sim.leftPressure - relief);
    } else {
      sim.rightPressure = Math.max(0, sim.rightPressure - relief);
    }

    // Check breach clear by kills
    if (sim.breachSide === enemy.lane) {
      sim.breachKills += enemy.isElite ? 3 : 1;
      if (sim.breachKills >= 3) {
        clearBreach(sim);
      }
    }

    // Field clear bonus every 30 kills!
    if (sim.killsInCycle >= KILLS_PER_CLEAR) {
      sim.killsInCycle -= KILLS_PER_CLEAR;
      sim.creditsEarned += 4;
      triggerOverdrive(sim, 1.8);
      sim.events.push({ type: 'field_clear', x: sim.playerX, z: PLAYER_Z - 4, heavy: true });
    }

    // Elite Star Core drop chance
    if (enemy.isElite && nextRand(sim) < 0.38) {
      sim.pickups.push({
        id: sim.nextEntityId++,
        kind: 'star_core',
        x: enemy.x,
        z: enemy.z,
        collected: false,
      });
    }

    sim.events.push({
      type: 'enemy_kill',
      x: enemy.x,
      z: enemy.z,
      value: basePts * mult,
      heavy: enemy.isElite,
    });
  } else {
    sim.events.push({ type: 'enemy_hit', x: enemy.x, z: enemy.z, value: Math.round(dmg) });
  }
}

function detonateBarrel(sim: GameSimulation, barrel: EnemyEntity): void {
  const blastRadius = 5.4;
  const blastDmg = Math.round((85 + sim.bossesDefeated * 45) * sim.powerMult);
  sim.hitstopTimer = Math.max(sim.hitstopTimer, 0.035);
  sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.38);
  sim.events.push({
    type: 'barrel_explode',
    x: barrel.x,
    z: barrel.z,
    value: blastDmg,
    heavy: true,
  });

  for (const other of sim.enemies) {
    if (other.dead || other.id === barrel.id) continue;
    const dx = other.x - barrel.x;
    const dz = other.z - barrel.z;
    if (dx * dx + dz * dz <= blastRadius * blastRadius) {
      damageEnemy(sim, other, blastDmg, true);
    }
  }
  if (sim.boss && !sim.boss.dead) {
    const dx = sim.boss.x - barrel.x;
    const dz = sim.boss.z - barrel.z;
    if (dx * dx + dz * dz <= (blastRadius + 3) * (blastRadius + 3)) {
      damageBoss(sim, blastDmg, false);
    }
  }
}

function damageBoss(sim: GameSimulation, rawDmg: number, hitCore: boolean): void {
  const boss = sim.boss;
  if (!boss || boss.dead) return;
  const critMult = hitCore && boss.coreOpen ? 1.6 + sim.critCoreBonus : 1.0;
  const dmg = rawDmg * critMult;
  boss.hp -= dmg;
  boss.hitFlash = 0.07;
  if (hitCore && boss.coreOpen) {
    boss.coreHitFlash = 0.12;
    sim.events.push({ type: 'boss_crit', x: boss.x, z: boss.z, value: Math.round(dmg) });
  } else {
    sim.events.push({ type: 'enemy_hit', x: boss.x, z: boss.z, value: Math.round(dmg) });
  }

  sim.supportEnergy = clamp(sim.supportEnergy + 0.35, 0, 100);

  if (boss.hp <= 0) {
    boss.hp = 0;
    boss.dead = true;
    boss.koTimer = 1.0;
    boss.dangerZones = [];

    sim.bossesDefeated += 1;
    sim.creditsEarned += 20 + sim.bossesDefeated * 6;
    sim.score += (3500 + sim.bossesDefeated * 1800) * getComboMultiplier(sim.combo);
    sim.nextBossDistance = sim.distance + 230 + sim.bossesDefeated * 35;
    sim.hitstopTimer = 0.075;
    sim.cameraTrauma = 0.9;

    // Heal a bit & drop Gold Boss Chest on the road!
    sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + sim.maxHp * 0.18));
    sim.supportEnergy = 100;
    sim.supportCooldown = 0;

    sim.pickups.push({
      id: sim.nextEntityId++,
      kind: 'boss_chest',
      x: clamp(boss.x, -2.5, 2.5),
      z: Math.max(-22, boss.z),
      collected: false,
    });

    sim.events.push({
      type: 'boss_kill',
      x: boss.x,
      z: boss.z,
      value: sim.bossesDefeated,
      heavy: true,
    });
  }
}

function clearBreach(sim: GameSimulation): void {
  if (sim.breachSide === 'left') sim.leftPressure = 0;
  if (sim.breachSide === 'right') sim.rightPressure = 0;
  sim.breachSide = null;
  sim.breachTimer = 0;
  sim.breachHoldSec = 0;
  sim.breachKills = 0;
  sim.events.push({ type: 'breach_clear', x: sim.playerX, z: PLAYER_Z });
}

export function stepSimulation(
  sim: GameSimulation,
  input: InputState,
  rawDt: number,
  previousBest = 0,
): void {
  sim.events.length = 0;
  if (sim.phase !== 'playing') return;

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return;

  // Decay camera trauma in real time even during hitstop
  sim.cameraTrauma = Math.max(0, sim.cameraTrauma - dt * 1.9);

  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    return;
  }

  sim.time += dt;
  const forwardSpeed = BASE_FORWARD_SPEED * (sim.overdriveTimer > 0 ? 1.14 : 1);
  if (!sim.boss || sim.boss.dead) {
    sim.distance += forwardSpeed * dt;
  } else {
    sim.distance += forwardSpeed * 0.25 * dt;
  }

  // Decay timers
  if (sim.overdriveTimer > 0) sim.overdriveTimer = Math.max(0, sim.overdriveTimer - dt);
  if (sim.invulnTimer > 0) sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
  if (sim.supportCooldown > 0) sim.supportCooldown = Math.max(0, sim.supportCooldown - dt);
  if (sim.supportJetTimer > 0) sim.supportJetTimer = Math.max(0, sim.supportJetTimer - dt);
  if (sim.bossWarningTimer > 0) sim.bossWarningTimer = Math.max(0, sim.bossWarningTimer - dt);

  // Passive support charge trickle
  sim.supportEnergy = clamp(sim.supportEnergy + dt * 1.4, 0, 100);

  // Manual Support Trigger
  if (input.triggerSupport) {
    triggerSupportStrike(sim);
  }

  // Auto Air-Raid Bomber perk (scaled for crowd clear without erasing bosses)
  if (sim.autoAirRaidLevel > 0) {
    sim.autoAirRaidTimer -= dt;
    if (sim.autoAirRaidTimer <= 0) {
      sim.autoAirRaidTimer = Math.max(5.8, 10.2 - sim.autoAirRaidLevel * 1.1);
      sim.supportJetTimer = Math.max(sim.supportJetTimer, 1.3);
      const raidDmg = Math.round((70 + sim.bossesDefeated * 38) * Math.min(3.0, sim.powerMult) * (0.85 + sim.autoAirRaidLevel * 0.45));
      for (const e of sim.enemies) {
        if (!e.dead && e.z > -44 && e.z < -4) {
          damageEnemy(sim, e, raidDmg, true);
        }
      }
      if (sim.boss && !sim.boss.dead) {
        damageBoss(sim, raidDmg * 0.55, false);
      }
      sim.events.push({ type: 'airraid_strike', x: 0, z: -20, value: raidDmg, heavy: true });
    }
  }

  // Player horizontal movement (snappy damped strafe or direct pointer follow)
  if (input.pointerTargetX !== null) {
    const targetX = clamp(input.pointerTargetX, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
    const prevX = sim.playerX;
    const alpha = 1 - Math.exp(-16 * dt);
    sim.playerX += (targetX - sim.playerX) * alpha;
    sim.playerVx = (sim.playerX - prevX) / dt;
  } else {
    const targetVx = clamp(input.moveAxis, -1, 1) * 11.2;
    const alpha = 1 - Math.exp(-18 * dt);
    sim.playerVx += (targetVx - sim.playerVx) * alpha;
    sim.playerX = clamp(sim.playerX + sim.playerVx * dt, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
  }

  // Auto-fire weapon volley
  sim.fireCooldown -= dt;
  if (sim.fireCooldown <= 0) {
    const rate = getEffectiveShotsPerSec(sim);
    sim.fireCooldown = 1 / Math.max(1.2, rate);
    fireVolley(sim);
  }

  // Boss Spawning Check
  if (!sim.boss && sim.distance >= sim.nextBossDistance) {
    spawnBoss(sim);
  }

  // Gate & Wave Spawners (paused while boss is alive, resume after boss chest)
  if (!sim.boss) {
    sim.gateSpawnTimer -= dt;
    if (sim.gateSpawnTimer <= 0) {
      sim.gateSpawnTimer = Math.max(3.8, 5.2 - sim.bossesDefeated * 0.12);
      spawnGatePair(sim, SPAWN_Z);
    }

    sim.waveSpawnTimer -= dt;
    if (sim.waveSpawnTimer <= 0) {
      sim.waveSpawnTimer = Math.max(1.15, 2.95 - sim.bossesDefeated * 0.24);
      spawnWave(sim);
    }
  }

  // Update Gates
  for (let i = sim.gates.length - 1; i >= 0; i--) {
    const g = sim.gates[i];
    if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt);
    g.z += forwardSpeed * 0.78 * dt;
    if (g.movingAmp > 0) {
      g.movingPhase += dt * 1.9;
      const base = g.lane === 'left' ? -2.45 : 2.45;
      g.x = base + Math.sin(g.movingPhase) * g.movingAmp;
    }

    // Check pass-through at player Z
    if (!g.passed && g.z >= PLAYER_Z - 0.65 && g.z <= PLAYER_Z + 1.1) {
      if (Math.abs(sim.playerX - g.x) <= g.width * 0.52) {
        applyGatePass(sim, g);
      }
    }
    if (g.z > DESPAWN_Z || g.passed) {
      sim.gates.splice(i, 1);
    }
  }

  // Update Projectiles & Hit Detection
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const p = sim.projectiles[i];
    p.life -= dt;

    // Soft homing steer for Homing Pod
    if (p.homing) {
      let nearestX: number | null = null;
      let bestDistSq = 180;
      for (const e of sim.enemies) {
        if (e.dead || p.hitIds.includes(e.id) || e.z > p.z) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          nearestX = e.x;
        }
      }
      if (nearestX === null && sim.boss && !sim.boss.dead) {
        nearestX = sim.boss.x;
      }
      if (nearestX !== null) {
        p.vx += clamp((nearestX - p.x) * 28, -32, 32) * dt;
      }
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;

    const traveled = Math.abs(p.z - p.originZ);
    if (p.life <= 0 || traveled > p.maxRangeZ || p.z < SPAWN_Z - 6 || Math.abs(p.x) > 7.5) {
      sim.projectiles.splice(i, 1);
      continue;
    }

    let consumed = false;

    // 1. Check Shootable Gates (shootable before player passes them)
    for (const g of sim.gates) {
      if (g.passed || g.kind === 'weapon') continue;
      if (Math.abs(p.z - g.z) < 1.15 && Math.abs(p.x - g.x) <= g.width * 0.48) {
        // Only shoot negative gates OR shootable positive gates up to cap
        shootGate(sim, g, 1);
        consumed = true;
        break;
      }
    }
    if (consumed) {
      sim.projectiles.splice(i, 1);
      continue;
    }

    // 2. Check Boss Hit
    if (sim.boss && !sim.boss.dead) {
      const b = sim.boss;
      if (Math.abs(p.z - b.z) < 2.6 && Math.abs(p.x - b.x) < 3.4) {
        const hitCore = Math.abs(p.x - b.x) < 1.25;
        damageBoss(sim, p.damage, hitCore);
        sim.projectiles.splice(i, 1);
        continue;
      }
    }

    // 3. Check Enemy Hits
    for (const e of sim.enemies) {
      if (e.dead || p.hitIds.includes(e.id)) continue;
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const hitR = e.radius + 0.34;
      if (dx * dx + dz * dz <= hitR * hitR) {
        p.hitIds.push(e.id);
        damageEnemy(sim, e, p.damage);

        if (p.pierceLeft > 0) {
          p.pierceLeft -= 1;
          p.damage *= 0.72;
        } else if (p.bounceLeft > 0) {
          p.bounceLeft -= 1;
          p.damage *= 0.75;
          // Ricochet toward nearest other live enemy
          let target: EnemyEntity | null = null;
          let bestD2 = 144;
          for (const cand of sim.enemies) {
            if (cand.dead || p.hitIds.includes(cand.id)) continue;
            const d2 = (cand.x - p.x) ** 2 + (cand.z - p.z) ** 2;
            if (d2 < bestD2) {
              bestD2 = d2;
              target = cand;
            }
          }
          if (target) {
            const dx2 = target.x - p.x;
            const dz2 = target.z - p.z;
            const len = Math.hypot(dx2, dz2) || 1;
            const spd = Math.hypot(p.vx, p.vz) || 48;
            p.vx = (dx2 / len) * spd;
            p.vz = (dz2 / len) * spd;
          } else {
            consumed = true;
            break;
          }
        } else {
          consumed = true;
          break;
        }
      }
    }
    if (consumed) {
      sim.projectiles.splice(i, 1);
    }
  }

  // Update Enemies (distinct archetype behaviors!)
  for (let i = sim.enemies.length - 1; i >= 0; i--) {
    const e = sim.enemies[i];
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.dead) {
      e.koTimer -= dt;
      e.x += e.koVx * dt;
      e.z += e.koVz * dt;
      if (e.koTimer <= 0) {
        sim.enemies.splice(i, 1);
      }
      continue;
    }

    // Distinct AI behaviors by archetype
    switch (e.archetype) {
      case 'swarmer': {
        // Weaves subtly toward player lane when close
        if (e.z > -20) {
          const desiredVx = clamp((sim.playerX - e.x) * 0.9, -2.1, 2.1);
          e.vx += (desiredVx - e.vx) * Math.min(1, dt * 3);
        }
        e.x = clamp(e.x + e.vx * dt, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
        e.z += e.vz * dt;
        break;
      }
      case 'shield': {
        // Steady implacable march
        e.z += e.vz * dt;
        break;
      }
      case 'repair': {
        // Sinusoidal hover strafe + periodic AOE heal pulse to nearby enemies
        e.x = clamp(e.x + Math.sin(sim.time * 2.4 + e.id) * 1.9 * dt, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
        e.z += e.vz * dt;
        e.actionTimer -= dt;
        if (e.actionTimer <= 0) {
          e.actionTimer = 2.6;
          for (const ally of sim.enemies) {
            if (ally.dead || ally.id === e.id || ally.archetype === 'barrel') continue;
            const d2 = (ally.x - e.x) ** 2 + (ally.z - e.z) ** 2;
            if (d2 < 64) {
              ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.14);
            }
          }
        }
        break;
      }
      case 'relay': {
        // Slow hovering beacon that drops fresh swarmer pods
        e.z += e.vz * dt;
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && e.z > -48 && e.z < -12 && sim.enemies.length < 36) {
          e.actionTimer = 3.6;
          sim.enemies.push(createEnemy(sim, 'swarmer', e.x + randRange(sim, -1.2, 1.2), e.z + 1.8, false));
        }
        break;
      }
      case 'charger': {
        // Telegraphs 0.65s red danger lane before rocketing down the highway!
        if (!e.charging && e.telegraphTimer <= 0 && e.z > -36 && e.z < -16) {
          e.telegraphTimer = 0.65;
          e.vx = 0;
        }
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.z += e.vz * 0.25 * dt;
          if (e.telegraphTimer <= 0) {
            e.charging = true;
          }
        } else if (e.charging) {
          e.z += e.vz * 3.1 * dt;
        } else {
          e.z += e.vz * dt;
        }
        break;
      }
      case 'barrel': {
        e.z += e.vz * dt;
        break;
      }
    }

    e.lane = e.x < 0 ? 'left' : 'right';

    // Collision with Captain/Squad
    if (e.z >= PLAYER_Z - 0.85 && e.z <= PLAYER_Z + 1.25) {
      const squadHalfW = 0.72 + Math.min(1.4, sim.squadCount * 0.055);
      if (Math.abs(e.x - sim.playerX) <= e.radius + squadHalfW) {
        if (e.archetype === 'barrel') {
          detonateBarrel(sim, e);
          e.dead = true;
          e.koTimer = 0.05;
        } else {
          const baseHitDmg = e.archetype === 'charger' ? 24 : e.isElite ? 22 : 12;
          const hitDmg = Math.round(baseHitDmg * (1 + sim.bossesDefeated * 0.22));
          applyPlayerDamage(sim, hitDmg, e.archetype === 'charger' || (e.isElite && sim.bossesDefeated >= 2));
          if (sim.bossesDefeated >= 3 && (e.isElite || e.archetype === 'charger') && sim.squadCount > 0) {
            recruitSquad(sim, -1);
          }
          e.dead = true;
          e.koTimer = 0.2;
          e.koVx = (e.x - sim.playerX) * 3;
          e.koVz = -4;
        }
        continue;
      }
    }

    // Enemy leaked past player -> build two-lane defense pressure!
    if (e.z > PLAYER_Z + 2.4) {
      if (e.archetype !== 'barrel') {
        const pressureGain = e.isElite ? 3 : 1;
        if (e.lane === 'left') {
          sim.leftPressure = Math.min(PRESSURE_LIMIT, sim.leftPressure + pressureGain);
          if (sim.leftPressure >= PRESSURE_LIMIT && !sim.breachSide) {
            sim.breachSide = 'left';
            sim.breachTimer = 4.5;
            sim.breachHoldSec = 0;
            sim.breachKills = 0;
            sim.events.push({ type: 'breach_warn', x: -2.4, z: PLAYER_Z, heavy: true });
          }
        } else {
          sim.rightPressure = Math.min(PRESSURE_LIMIT, sim.rightPressure + pressureGain);
          if (sim.rightPressure >= PRESSURE_LIMIT && !sim.breachSide) {
            sim.breachSide = 'right';
            sim.breachTimer = 4.5;
            sim.breachHoldSec = 0;
            sim.breachKills = 0;
            sim.events.push({ type: 'breach_warn', x: 2.4, z: PLAYER_Z, heavy: true });
          }
        }
      }
      sim.enemies.splice(i, 1);
    }
  }

  // Two-lane Breach Rescue & Counter Barrage
  if (sim.breachSide) {
    sim.breachTimer -= dt;
    const onBreachLane =
      (sim.breachSide === 'left' && sim.playerX < -0.2) ||
      (sim.breachSide === 'right' && sim.playerX > 0.2);
    if (onBreachLane) {
      sim.breachHoldSec += dt;
      if (sim.breachHoldSec >= 1.1) {
        clearBreach(sim);
      }
    }
    if (sim.breachSide && sim.breachTimer <= 0) {
      // Failed to clear breach -> trigger 1.8s counter-barrage telegraph (safe green corridor on breached side!)
      sim.counterWarnSide = sim.breachSide;
      sim.counterWarnTimer = 1.8;
      if (sim.breachSide === 'left') sim.leftPressure = Math.floor(PRESSURE_LIMIT / 2);
      if (sim.breachSide === 'right') sim.rightPressure = Math.floor(PRESSURE_LIMIT / 2);
      sim.breachSide = null;
      sim.breachTimer = 0;
      sim.events.push({ type: 'counter_barrage', x: 0, z: PLAYER_Z, heavy: true });
    }
  }

  if (sim.counterWarnSide) {
    sim.counterWarnTimer -= dt;
    if (sim.counterWarnTimer <= 0) {
      const inSafeGreenLane =
        (sim.counterWarnSide === 'left' && sim.playerX < 0) ||
        (sim.counterWarnSide === 'right' && sim.playerX > 0);
      if (!inSafeGreenLane) {
        applyPlayerDamage(sim, 22, true);
      } else if (sim.overdriveHealLevel > 0) {
        sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + (sim.maxHp - sim.hp) * 0.08));
      }
      sim.counterWarnSide = null;
    }
  }

  // Update Boss Encounter
  if (sim.boss) {
    const b = sim.boss;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.coreHitFlash > 0) b.coreHitFlash = Math.max(0, b.coreHitFlash - dt);

    if (b.dead) {
      b.koTimer -= dt;
      if (b.koTimer <= 0) {
        sim.boss = null;
      }
    } else {
      // Glide into arena combat position z = -22
      if (b.z < -22) {
        b.z = Math.min(-22, b.z + 11 * dt);
      } else {
        // Horizontal patrol sway speeds up at higher boss tiers
        const patrolFreq = 0.72 + Math.min(0.5, (b.tier - 1) * 0.1);
        b.targetX = Math.sin(sim.time * patrolFreq) * 2.75;
        b.x += (b.targetX - b.x) * (1 - Math.exp(-3.8 * dt));

        // Core exposure cycle tightens slightly at higher tiers
        b.coreTimer -= dt;
        if (b.coreTimer <= 0) {
          b.coreOpen = !b.coreOpen;
          b.coreTimer = b.coreOpen ? Math.max(2.9, 4.1 - (b.tier - 1) * 0.2) : 3.2;
        }

        // Telegraphed Boss Attacks (Tier 2+ fires twin offset danger lanes + faster windup!)
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.attackTimer = Math.max(1.55, 3.1 - b.tier * 0.24);
          const windup = Math.max(0.72, 1.05 - (b.tier - 1) * 0.06);
          const laserX = clamp(sim.playerX + randRange(sim, -0.5, 0.5), -3.2, 3.2);
          b.dangerZones.push({
            id: sim.nextEntityId++,
            x: laserX,
            width: Math.min(3.5, 3.0 + (b.tier - 1) * 0.12),
            zStart: b.z + 2,
            zEnd: PLAYER_Z + 3,
            windup,
            maxWindup: windup,
            activeTimer: 0.34,
            triggered: false,
            kind: nextRand(sim) < 0.65 ? 'laser' : 'missile',
          });

          // Tier 2+ adds a second offset hazard beam (leaving a clear dodgeable safe corridor!)
          if (b.tier >= 2) {
            const secondX = laserX >= 0 ? -2.95 : 2.95;
            b.dangerZones.push({
              id: sim.nextEntityId++,
              x: secondX,
              width: 2.35,
              zStart: b.z + 2,
              zEnd: PLAYER_Z + 3,
              windup: windup + 0.18,
              maxWindup: windup + 0.18,
              activeTimer: 0.34,
              triggered: false,
              kind: 'missile',
            });
          }

          // Summon escorts (Tier 3+ includes armored/charger vanguard!)
          if (sim.enemies.length < 10 && nextRand(sim) < 0.55 + Math.min(0.25, b.tier * 0.06)) {
            const escortArch: EnemyArchetype = b.tier >= 3 && nextRand(sim) < 0.45 ? 'charger' : 'swarmer';
            sim.enemies.push(
              createEnemy(sim, escortArch, clamp(b.x - 2.3, -4, 4), b.z + 3, false),
              createEnemy(sim, 'swarmer', clamp(b.x + 2.3, -4, 4), b.z + 3, b.tier >= 4),
            );
          }
        }

        // Tick Boss Danger Zones
        for (let di = b.dangerZones.length - 1; di >= 0; di--) {
          const dz = b.dangerZones[di];
          if (dz.windup > 0) {
            dz.windup -= dt;
          } else {
            if (!dz.triggered) {
              dz.triggered = true;
              sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.35);
              if (Math.abs(sim.playerX - dz.x) <= dz.width * 0.5) {
                applyPlayerDamage(sim, 22 + b.tier * 5, true);
              } else if (sim.overdriveHealLevel > 0) {
                // Dodged heavy hit -> heal 6% missing HP!
                sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + (sim.maxHp - sim.hp) * 0.06));
              }
            }
            dz.activeTimer -= dt;
            if (dz.activeTimer <= 0) {
              b.dangerZones.splice(di, 1);
            }
          }
        }
      }
    }
  }

  // Update Pickups (Gold Boss Chest & Star Cores)
  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const pk = sim.pickups[i];
    pk.z += forwardSpeed * 0.72 * dt;

    if (!pk.collected && pk.z >= PLAYER_Z - 1.3 && pk.z <= PLAYER_Z + 1.6) {
      const catchWidth = pk.kind === 'boss_chest' ? 3.2 : 1.75;
      if (Math.abs(pk.x - sim.playerX) <= catchWidth || pk.kind === 'boss_chest') {
        pk.collected = true;
        if (pk.kind === 'boss_chest') {
          sim.draftCards = generateDraftCards(sim);
          sim.phase = 'draft';
          sim.events.push({ type: 'chest_open', x: pk.x, z: PLAYER_Z, heavy: true });
        } else {
          sim.starCores += 1;
          sim.creditsEarned += 8;
          triggerOverdrive(sim, 2.0);
          if (sim.starCores >= 2) {
            sim.starCores -= 2;
            sim.freeRerolls += 1;
          }
          sim.events.push({ type: 'star_core', x: pk.x, z: PLAYER_Z, heavy: true });
        }
      }
    }
    if (pk.collected || pk.z > DESPAWN_Z) {
      sim.pickups.splice(i, 1);
    }
  }

  // Final check if HP reached 0 during frame
  const currentPhase: string = sim.phase;
  if (sim.hp <= 0 && currentPhase !== 'gameover') {
    finalizeGameOver(sim, previousBest);
  }
}

export function buildHudSnapshot(sim: GameSimulation): HudSnapshot {
  const upgradeLog = Object.entries(sim.upgradeCounts).map(([label, level]) => ({
    label,
    level,
  }));

  return {
    phase: sim.phase,
    hp: Math.round(sim.hp),
    maxHp: Math.round(sim.maxHp),
    armor: sim.armor,
    maxArmor: sim.maxArmor,
    squadCount: sim.squadCount,
    squadRank: sim.squadRank,
    isSolo: !sim.everRecruited,
    score: Math.round(sim.score),
    distance: Math.round(sim.distance),
    biome: sim.biome,
    bossesDefeated: sim.bossesDefeated,
    leftPressure: sim.leftPressure,
    rightPressure: sim.rightPressure,
    pressureLimit: PRESSURE_LIMIT,
    breachSide: sim.breachSide,
    breachTimer: sim.breachTimer,
    counterWarnSide: sim.counterWarnSide,
    counterWarnTimer: sim.counterWarnTimer,
    killsInCycle: sim.killsInCycle,
    killsPerClear: KILLS_PER_CLEAR,
    totalKills: sim.totalKills,
    combo: sim.combo,
    comboMult: getComboMultiplier(sim.combo),
    overdriveTimer: sim.overdriveTimer,
    powerPct: Math.round(sim.powerMult * 100),
    fireRatePct: Math.round(sim.fireRateMult * 100),
    shotsPerSec: Number(getEffectiveShotsPerSec(sim).toFixed(1)),
    rangeMeters: Math.round(sim.rangeMeters),
    shotsCount: sim.shotsCount,
    pierceCount: sim.pierceCount,
    bounceCount: sim.bounceCount,
    primaryWeapon: sim.primaryWeapon,
    weaponLevel: sim.weaponLevel,
    fusedWeapons: [...sim.fusedWeapons],
    supportEnergy: Math.round(sim.supportEnergy),
    supportCooldown: Number(sim.supportCooldown.toFixed(1)),
    supportMaxCooldown: sim.supportMaxCooldown,
    autoAirRaidLevel: sim.autoAirRaidLevel,
    starCores: sim.starCores,
    freeRerolls: sim.freeRerolls,
    creditsEarned: sim.creditsEarned,
    perfectGates: sim.perfectGates,
    boss: sim.boss
      ? {
          archetype: sim.boss.archetype,
          tier: sim.boss.tier,
          hp: Math.round(sim.boss.hp),
          maxHp: Math.round(sim.boss.maxHp),
          coreOpen: sim.boss.coreOpen,
        }
      : null,
    bossWarningTimer: sim.bossWarningTimer,
    draftCards: sim.draftCards,
    rerollCost: sim.rerollCost,
    upgradeLog,
    runStats: sim.runStats,
  };
}
