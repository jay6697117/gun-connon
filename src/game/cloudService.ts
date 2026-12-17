import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { BaseUpgrades, BiomeId, LeaderboardEntry, PlayerProfile, RunRecord, WeaponId } from './types';

const VALID_WEAPONS: Set<WeaponId> = new Set([
  'blue_falcon',
  'nova_shotgun',
  'ion_beam',
  'vulcan_gatling',
  'homing_pod',
]);

const VALID_BIOMES: Set<BiomeId> = new Set(['harbor', 'foundry', 'orbital']);

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeCallsign(raw: string, fallback = 'Commander'): string {
  const trimmed = raw.trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : fallback.slice(0, 24);
}

function sanitizeWeapon(w: unknown): WeaponId {
  return typeof w === 'string' && VALID_WEAPONS.has(w as WeaponId) ? (w as WeaponId) : 'blue_falcon';
}

function sanitizeBiome(b: unknown): BiomeId {
  return typeof b === 'string' && VALID_BIOMES.has(b as BiomeId) ? (b as BiomeId) : 'harbor';
}

function sanitizeBaseUpgrades(u: Partial<BaseUpgrades> | undefined): BaseUpgrades {
  return {
    startingShots: clampInt(u?.startingShots ?? 0, 0, 3),
    captainHp: clampInt(u?.captainHp ?? 0, 0, 8),
    basePower: clampInt(u?.basePower ?? 0, 0, 10),
    startingArmor: clampInt(u?.startingArmor ?? 0, 0, 4),
    supportEnergy: clampInt(u?.supportEnergy ?? 0, 0, 6),
  };
}

function sanitizeRunId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `run_${Date.now()}`;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutCommander(): Promise<void> {
  await signOut(auth);
}

/**
 * Subscribe to the real live Firestore leaderboard (bounded to Top 20, zero mock data).
 */
export function subscribeLeaderboard(
  currentUid: string | null,
  onData: (entries: LeaderboardEntry[]) => void,
  onError?: (err: Error) => void,
): () => void {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('score', '>', 0),
    orderBy('score', 'desc'),
    limit(20),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: LeaderboardEntry[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        entries.push({
          id: docSnap.id,
          name: typeof d.callsign === 'string' && d.callsign.trim() ? d.callsign : 'Commander',
          score: typeof d.score === 'number' ? Math.round(d.score) : 0,
          bosses: typeof d.bosses === 'number' ? Math.round(d.bosses) : 0,
          distance: typeof d.distance === 'number' ? Math.round(d.distance) : 0,
          isPlayer: currentUid !== null && docSnap.id === currentUid,
        });
      });
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Load and merge cloud commander profile & recent runs on sign-in,
 * and upload local high score to /leaderboard/{uid} if present.
 */
export async function syncProfileOnLogin(
  user: User,
  localProfile: PlayerProfile,
): Promise<PlayerProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let merged: PlayerProfile = { ...localProfile };
  const fallbackName = sanitizeCallsign(
    localProfile.callsign || user.displayName || 'Commander',
    'Commander',
  );

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const safeUpgrades = sanitizeBaseUpgrades(localProfile.baseUpgrades);
      merged = {
        ...localProfile,
        callsign: fallbackName,
        credits: clampInt(localProfile.credits, 0, 99999999),
        totalCreditsEarned: clampInt(localProfile.totalCreditsEarned, 0, 99999999),
        runsCompleted: clampInt(localProfile.runsCompleted, 0, 999999),
        personalBest: clampInt(localProfile.personalBest, 0, 99999999),
        baseUpgrades: safeUpgrades,
      };
      await setDoc(userRef, {
        userId: uid,
        callsign: merged.callsign,
        credits: merged.credits,
        totalCreditsEarned: merged.totalCreditsEarned,
        runsCompleted: merged.runsCompleted,
        personalBest: merged.personalBest,
        baseUpgrades: safeUpgrades,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const cloud = snap.data();
      const cloudUpgrades = sanitizeBaseUpgrades(cloud.baseUpgrades as Partial<BaseUpgrades>);
      const localUpgrades = sanitizeBaseUpgrades(localProfile.baseUpgrades);
      const mergedUpgrades: BaseUpgrades = {
        startingShots: Math.max(cloudUpgrades.startingShots, localUpgrades.startingShots),
        captainHp: Math.max(cloudUpgrades.captainHp, localUpgrades.captainHp),
        basePower: Math.max(cloudUpgrades.basePower, localUpgrades.basePower),
        startingArmor: Math.max(cloudUpgrades.startingArmor, localUpgrades.startingArmor),
        supportEnergy: Math.max(cloudUpgrades.supportEnergy, localUpgrades.supportEnergy),
      };

      const cloudCallsign =
        typeof cloud.callsign === 'string' && cloud.callsign.trim() ? cloud.callsign.trim() : '';
      const mergedCallsign = sanitizeCallsign(
        cloudCallsign || localProfile.callsign || user.displayName || 'Commander',
        'Commander',
      );
      const mergedCredits = Math.max(
        clampInt(typeof cloud.credits === 'number' ? cloud.credits : 0, 0, 99999999),
        clampInt(localProfile.credits, 0, 99999999),
      );
      const mergedTotalCredits = Math.max(
        clampInt(typeof cloud.totalCreditsEarned === 'number' ? cloud.totalCreditsEarned : 0, 0, 99999999),
        clampInt(localProfile.totalCreditsEarned, 0, 99999999),
      );
      const mergedRuns = Math.max(
        clampInt(typeof cloud.runsCompleted === 'number' ? cloud.runsCompleted : 0, 0, 999999),
        clampInt(localProfile.runsCompleted, 0, 999999),
      );
      const mergedBest = Math.max(
        clampInt(typeof cloud.personalBest === 'number' ? cloud.personalBest : 0, 0, 99999999),
        clampInt(localProfile.personalBest, 0, 99999999),
      );

      merged = {
        ...localProfile,
        callsign: mergedCallsign,
        credits: mergedCredits,
        totalCreditsEarned: mergedTotalCredits,
        runsCompleted: mergedRuns,
        personalBest: mergedBest,
        baseUpgrades: mergedUpgrades,
      };

      const needsCloudUpdate =
        mergedCallsign !== cloudCallsign ||
        mergedCredits !== cloud.credits ||
        mergedTotalCredits !== cloud.totalCreditsEarned ||
        mergedRuns !== cloud.runsCompleted ||
        mergedBest !== cloud.personalBest ||
        JSON.stringify(mergedUpgrades) !== JSON.stringify(cloudUpgrades);

      if (needsCloudUpdate) {
        await updateDoc(userRef, {
          callsign: mergedCallsign,
          credits: mergedCredits,
          totalCreditsEarned: mergedTotalCredits,
          runsCompleted: mergedRuns,
          personalBest: mergedBest,
          baseUpgrades: mergedUpgrades,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // Fetch recent cloud runs (bounded to 20)
  const runsPath = `users/${uid}/runs`;
  try {
    const runsQuery = query(
      collection(db, runsPath),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const runsSnap = await getDocs(runsQuery);
    const cloudRuns: RunRecord[] = [];
    runsSnap.forEach((docSnap) => {
      const r = docSnap.data();
      const createdAt = r.createdAt instanceof Timestamp ? r.createdAt.toMillis() : Date.now();
      cloudRuns.push({
        id: docSnap.id,
        score: clampInt(typeof r.score === 'number' ? r.score : 0, 0, 99999999),
        distance: clampInt(typeof r.distance === 'number' ? r.distance : 0, 0, 999999),
        bosses: clampInt(typeof r.bosses === 'number' ? r.bosses : 0, 0, 999),
        kills: clampInt(typeof r.kills === 'number' ? r.kills : 0, 0, 999999),
        weaponId: sanitizeWeapon(r.weaponId),
        biome: sanitizeBiome(r.biome),
        creditsEarned: clampInt(typeof r.creditsEarned === 'number' ? r.creditsEarned : 0, 0, 999999),
        timestamp: createdAt,
      });
    });

    if (cloudRuns.length > 0) {
      const existingIds = new Set(cloudRuns.map((r) => r.id));
      const combined = [
        ...cloudRuns,
        ...localProfile.history.filter((r) => !existingIds.has(r.id)),
      ]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 25);
      merged = { ...merged, history: combined };
    }
  } catch {
    // Runs history index/read fallback: keep local history cleanly without blocking sign-in
  }

  // If the commander has a positive personal best, ensure their leaderboard entry is synced
  if (merged.personalBest > 0) {
    const bestRun = merged.history.reduce<RunRecord | null>(
      (best, cur) => (!best || cur.score > best.score ? cur : best),
      null,
    );
    await upsertLeaderboardScore(uid, {
      callsign: merged.callsign,
      score: merged.personalBest,
      bosses: bestRun?.bosses ?? 0,
      distance: bestRun?.distance ?? 0,
      weaponId: bestRun?.weaponId ?? 'blue_falcon',
      biome: bestRun?.biome ?? 'harbor',
    });
  }

  return merged;
}

/**
 * Create or improve a commander's public leaderboard entry in /leaderboard/{uid}.
 */
export async function upsertLeaderboardScore(
  uid: string,
  entry: {
    callsign: string;
    score: number;
    bosses: number;
    distance: number;
    weaponId: WeaponId;
    biome: BiomeId;
  },
): Promise<void> {
  const safeScore = clampInt(entry.score, 0, 99999999);
  if (safeScore <= 0) return;

  const path = `leaderboard/${uid}`;
  const ref = doc(db, 'leaderboard', uid);
  const safeCallsign = sanitizeCallsign(entry.callsign, 'Commander');
  const safeBosses = clampInt(entry.bosses, 0, 999);
  const safeDistance = clampInt(entry.distance, 0, 999999);
  const safeWeapon = sanitizeWeapon(entry.weaponId);
  const safeBiome = sanitizeBiome(entry.biome);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        callsign: safeCallsign,
        score: safeScore,
        bosses: safeBosses,
        distance: safeDistance,
        weaponId: safeWeapon,
        biome: safeBiome,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = snap.data();
      const prevScore = typeof prev.score === 'number' ? prev.score : 0;
      if (safeScore >= prevScore) {
        await updateDoc(ref, {
          callsign: safeCallsign,
          score: safeScore,
          bosses: safeBosses,
          distance: safeDistance,
          weaponId: safeWeapon,
          biome: safeBiome,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Sync a newly finished run, updated profile stats, and leaderboard record to Firestore.
 */
export async function syncRunToCloud(
  user: User,
  updatedProfile: PlayerProfile,
  run: RunRecord,
): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const safeUpgrades = sanitizeBaseUpgrades(updatedProfile.baseUpgrades);
  const safeCallsign = sanitizeCallsign(
    updatedProfile.callsign || user.displayName || 'Commander',
    'Commander',
  );

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        userId: uid,
        callsign: safeCallsign,
        credits: clampInt(updatedProfile.credits, 0, 99999999),
        totalCreditsEarned: clampInt(updatedProfile.totalCreditsEarned, 0, 99999999),
        runsCompleted: clampInt(updatedProfile.runsCompleted, 0, 999999),
        personalBest: clampInt(updatedProfile.personalBest, 0, 99999999),
        baseUpgrades: safeUpgrades,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        callsign: safeCallsign,
        credits: clampInt(updatedProfile.credits, 0, 99999999),
        totalCreditsEarned: clampInt(updatedProfile.totalCreditsEarned, 0, 99999999),
        runsCompleted: clampInt(updatedProfile.runsCompleted, 0, 999999),
        personalBest: clampInt(updatedProfile.personalBest, 0, 99999999),
        baseUpgrades: safeUpgrades,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // Append immutable battle log under /users/{uid}/runs/{runId}
  const runId = sanitizeRunId(run.id);
  const runPath = `users/${uid}/runs/${runId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'runs', runId), {
      runId,
      userId: uid,
      score: clampInt(run.score, 0, 99999999),
      distance: clampInt(run.distance, 0, 999999),
      bosses: clampInt(run.bosses, 0, 999),
      kills: clampInt(run.kills, 0, 999999),
      weaponId: sanitizeWeapon(run.weaponId),
      biome: sanitizeBiome(run.biome),
      creditsEarned: clampInt(run.creditsEarned, 0, 999999),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, runPath);
  }

  // Update public cloud leaderboard if score > 0
  if (run.score > 0) {
    await upsertLeaderboardScore(uid, {
      callsign: safeCallsign,
      score: run.score,
      bosses: run.bosses,
      distance: run.distance,
      weaponId: run.weaponId,
      biome: run.biome,
    });
  }
}

export async function syncBaseUpgradeToCloud(
  user: User,
  updatedProfile: PlayerProfile,
): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const safeUpgrades = sanitizeBaseUpgrades(updatedProfile.baseUpgrades);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      await updateDoc(userRef, {
        credits: clampInt(updatedProfile.credits, 0, 99999999),
        baseUpgrades: safeUpgrades,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function syncCallsignToCloud(user: User, callsign: string): Promise<void> {
  const uid = user.uid;
  const safeCallsign = sanitizeCallsign(callsign, user.displayName || 'Commander');

  const userPath = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      await updateDoc(userRef, {
        callsign: safeCallsign,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  const lbPath = `leaderboard/${uid}`;
  try {
    const lbRef = doc(db, 'leaderboard', uid);
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      await updateDoc(lbRef, {
        callsign: safeCallsign,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, lbPath);
  }
}
