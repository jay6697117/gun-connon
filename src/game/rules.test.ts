import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDiminishedFireRate,
  applyDiminishedPower,
  applyDraftCard,
  applyGatePass,
  applyPlayerDamage,
  createInitialSimulation,
  estimatePlayerDps,
  getSquadFireBonus,
  rerollDraft,
  shootGate,
  spawnBoss,
  spawnGatePair,
  stepSimulation,
  triggerSupportStrike,
} from './rules';
import { createDefaultProfile, purchaseBaseUpgrade } from './storage';
import { GateEntity, InputState } from './types';

const IDLE_INPUT: InputState = {
  moveAxis: 0,
  pointerTargetX: null,
  triggerSupport: false,
};

test('Base upgrades scale costs and apply to initial simulation stats', () => {
  let profile = createDefaultProfile();
  profile.credits = 500;

  const r1 = purchaseBaseUpgrade(profile, 'startingShots');
  assert.equal(r1.purchased, true);
  assert.equal(r1.profile.baseUpgrades.startingShots, 1);

  const r2 = purchaseBaseUpgrade(r1.profile, 'captainHp');
  assert.equal(r2.purchased, true);
  assert.equal(r2.profile.baseUpgrades.captainHp, 1);

  const r3 = purchaseBaseUpgrade(r2.profile, 'startingArmor');
  assert.equal(r3.purchased, true);

  const sim = createInitialSimulation(r3.profile, 42);
  assert.equal(sim.shotsCount, 2);
  assert.equal(sim.maxHp, 112);
  assert.equal(sim.armor, 1);
});

test('Opening seconds survive cleanly with zero input and active auto-fire', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 101);
  let shotsFired = 0;
  for (let i = 0; i < 180; i++) {
    stepSimulation(sim, IDLE_INPUT, 1 / 60);
    if (sim.events.some((e) => e.type === 'shot')) shotsFired++;
  }
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.hp > 0, true);
  assert.equal(shotsFired > 5, true);
  assert.equal(sim.distance > 25, true);
});

test('Shooting a red negative gate reverses it into a positive bonus gate', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 202);
  const redGate: GateEntity = {
    id: 999,
    pairId: 99,
    lane: 'left',
    x: -2.45,
    z: -20,
    width: 4.5,
    kind: 'squad',
    value: -4,
    baseValue: -4,
    isMultiplier: false,
    shootProgress: 0,
    hitsRequiredPerStep: 2,
    passed: false,
    hitFlash: 0,
    movingAmp: 0,
    movingPhase: 0,
  };

  let flipped = false;
  for (let i = 0; i < 14; i++) {
    sim.events.length = 0;
    shootGate(sim, redGate, 1);
    if (sim.events.some((e) => e.type === 'gate_flip')) flipped = true;
  }

  assert.equal(redGate.value > 0, true);
  assert.equal(flipped, true);

  applyGatePass(sim, redGate);
  assert.equal(sim.squadCount, redGate.value);
  assert.equal(sim.combo >= 3, true);
  assert.equal(sim.overdriveTimer > 0, true);
});

test('Armor absorbs incoming hits before HP drops, and HP 0 triggers gameover with frozen stats', () => {
  const profile = createDefaultProfile();
  profile.baseUpgrades.startingArmor = 1;
  const sim = createInitialSimulation(profile, 303);

  assert.equal(sim.armor, 1);
  applyPlayerDamage(sim, 35, false);
  assert.equal(sim.armor, 0);
  assert.equal(sim.hp, sim.maxHp);

  // Clear invuln and deal lethal damage
  sim.invulnTimer = 0;
  applyPlayerDamage(sim, 500, true);
  assert.equal(sim.hp, 0);
  assert.equal(sim.phase, 'gameover');
  assert.notEqual(sim.runStats, null);
  assert.equal((sim.runStats?.creditsEarned ?? 0) >= 10, true);
});

test('Boss spawn, core critical hits, Boss kill -> Gold Chest -> Draft & Reroll loop', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 404);
  spawnBoss(sim);
  assert.notEqual(sim.boss, null);

  // Trigger Orbital Support strike at 100% energy
  sim.supportEnergy = 100;
  sim.supportCooldown = 0;
  const struck = triggerSupportStrike(sim);
  assert.equal(struck, true);
  assert.equal(sim.supportEnergy, 0);
  assert.equal(sim.supportCooldown > 0, true);

  // Defeat boss cleanly via simulation steps with high power
  sim.powerMult = 25;
  sim.shotsCount = 4;
  for (let i = 0; i < 600 && sim.phase === 'playing'; i++) {
    stepSimulation(sim, IDLE_INPUT, 1 / 60);
  }

  assert.equal(sim.bossesDefeated >= 1, true);
  assert.equal(sim.phase, 'draft');
  assert.equal(sim.draftCards.length, 3);

  // Test reroll with credits
  const reroll = rerollDraft(sim, 100);
  assert.equal(reroll.rerolled, true);
  assert.equal(reroll.costPaid > 0, true);

  // Apply first draft card -> returns to playing and advances biome!
  const applied = applyDraftCard(sim, 0);
  assert.equal(applied, true);
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.biome, 'foundry');
});

test('Late-game anti-snowball: diminishing returns cap power/firerate/squadRank and Tier 4 Boss survives sustained DPS', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 505);

  // Simulate passing 30 positive gates in a runaway build
  for (let i = 0; i < 30; i++) {
    sim.powerMult = applyDiminishedPower(sim.powerMult, 0.25);
    sim.fireRateMult = applyDiminishedFireRate(sim.fireRateMult, 0.2);
  }
  assert.equal(sim.powerMult <= 4.8, true);
  assert.equal(sim.fireRateMult <= 3.0, true);

  // Pass 15 squad gates to verify squadRank caps cleanly at 5
  for (let i = 0; i < 15; i++) {
    applyGatePass(sim, {
      id: 1000 + i,
      pairId: 500 + i,
      lane: 'left',
      x: -2.45,
      z: 0,
      width: 4.5,
      kind: 'squad',
      value: 8,
      baseValue: 8,
      isMultiplier: false,
      shootProgress: 0,
      hitsRequiredPerStep: 5,
      passed: false,
      hitFlash: 0,
      movingAmp: 0,
      movingPhase: 0,
    });
  }
  assert.equal(sim.squadRank, 5);
  assert.equal(getSquadFireBonus(sim) < 4.5, true);

  // Late-game gates scale their hit durability with player volley volume
  sim.shotsCount = 5;
  sim.gates = [];
  spawnGatePair(sim, -40);
  assert.equal(sim.gates[0].hitsRequiredPerStep >= 10, true);

  // Tier 4 Boss scales exponentially + adaptively so it cannot be melted in < 4 seconds
  sim.bossesDefeated = 3;
  sim.distance = 980;
  spawnBoss(sim);
  assert.notEqual(sim.boss, null);
  const estDps = estimatePlayerDps(sim);
  assert.equal((sim.boss?.maxHp ?? 0) >= estDps * 10, true);
});

