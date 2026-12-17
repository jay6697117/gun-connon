import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesSource = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_WEAPONS = new Set([
  'blue_falcon',
  'nova_shotgun',
  'ion_beam',
  'vulcan_gatling',
  'homing_pod',
]);
const VALID_BIOMES = new Set(['harbor', 'foundry', 'orbital']);

function validateLeaderboardCreate(
  auth: { uid: string; emailVerified: boolean } | null,
  docId: string,
  payload: Record<string, unknown>,
  serverTime: number,
): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== docId) return false;
  if (!VALID_ID_RE.test(docId)) return false;

  const allowedKeys = [
    'userId',
    'callsign',
    'score',
    'bosses',
    'distance',
    'weaponId',
    'biome',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(payload);
  if (keys.length !== allowedKeys.length || !allowedKeys.every((k) => keys.includes(k))) {
    return false;
  }
  if (payload.userId !== docId) return false;
  if (typeof payload.callsign !== 'string' || payload.callsign.length < 1 || payload.callsign.length > 24) {
    return false;
  }
  if (!Number.isInteger(payload.score) || (payload.score as number) <= 0 || (payload.score as number) > 99999999) {
    return false;
  }
  if (!Number.isInteger(payload.bosses) || (payload.bosses as number) < 0 || (payload.bosses as number) > 999) {
    return false;
  }
  if (!Number.isInteger(payload.distance) || (payload.distance as number) < 0 || (payload.distance as number) > 999999) {
    return false;
  }
  if (!VALID_WEAPONS.has(String(payload.weaponId)) || !VALID_BIOMES.has(String(payload.biome))) {
    return false;
  }
  if (payload.createdAt !== serverTime || payload.updatedAt !== serverTime) {
    return false;
  }
  return true;
}

test('firestore.rules includes default deny and all three blueprint collections', () => {
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /match \/leaderboard\/\{userId\}/);
  assert.match(rulesSource, /match \/users\/\{userId\}/);
  assert.match(rulesSource, /match \/runs\/\{runId\}/);
  assert.match(rulesSource, /allow list: if resource\.data\.score > 0;/);
  assert.match(rulesSource, /allow list: if false;/);
  assert.equal(Object.keys(blueprint.firestore).length, 3);
});

test('adversarial payloads are rejected by schema and auth constraints', () => {
  const now = 1700000000;
  const auth = { uid: 'player_1', emailVerified: true };
  const good = {
    userId: 'player_1',
    callsign: 'SkyCommander',
    score: 14500,
    bosses: 2,
    distance: 720,
    weaponId: 'blue_falcon',
    biome: 'harbor',
    createdAt: now,
    updatedAt: now,
  };

  assert.equal(validateLeaderboardCreate(auth, 'player_1', good, now), true);
  assert.equal(validateLeaderboardCreate(null, 'player_1', good, now), false);
  assert.equal(validateLeaderboardCreate({ uid: 'player_1', emailVerified: false }, 'player_1', good, now), false);
  assert.equal(validateLeaderboardCreate({ uid: 'other_user', emailVerified: true }, 'player_1', good, now), false);
  assert.equal(validateLeaderboardCreate(auth, 'player_1', { ...good, isAdmin: true }, now), false);
  assert.equal(validateLeaderboardCreate(auth, 'player_1', { ...good, score: 0 }, now), false);
  assert.equal(validateLeaderboardCreate(auth, 'player_1', { ...good, createdAt: 999 }, now), false);
  assert.equal(
    validateLeaderboardCreate({ uid: 'bad$id', emailVerified: true }, 'bad$id', { ...good, userId: 'bad$id' }, now),
    false,
  );
  assert.equal(validateLeaderboardCreate(auth, 'player_1', { ...good, callsign: 'X'.repeat(40) }, now), false);
  assert.equal(validateLeaderboardCreate(auth, 'player_1', { ...good, weaponId: 'invalid_gun' }, now), false);
});
