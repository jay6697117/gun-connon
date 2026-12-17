# GATEFRONT Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **No PII on Public Leaderboard**: `/leaderboard/{userId}` stores only public gameplay metrics (`userId`, `callsign`, `score`, `bosses`, `distance`, `weaponId`, `biome`, `createdAt`, `updatedAt`). Emails, tokens, and private account details are never stored.
2. **Strict Owner Binding**: A commander can create or update `/leaderboard/{userId}` and `/users/{userId}` ONLY when `request.auth != null`, `request.auth.token.email_verified == true`, `request.auth.uid == userId`, and `incoming().userId == request.auth.uid`.
3. **Monotonic Leaderboard Integrity**: Score updates on `/leaderboard/{userId}` must never decrease an existing score (`incoming().score >= existing().score`), and `userId` and `createdAt` are immutable after creation.
4. **Master Gate on Subcollections**: Creating `/users/{userId}/runs/{runId}` requires verifying the parent `/users/{userId}` document exists and belongs to `request.auth.uid`. Run records are append-only (no client update/delete).
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.
6. **Strict Schema & Bounds**: Every string length, integer range, enum value, map key allowlist (`hasAll` + `hasOnly`), and document ID regex (`^[a-zA-Z0-9_\-]+$`, `<= 128`) is validated in standalone `isValid*` helpers on both `create` and `update`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Leaderboard Forge**: Anonymous client attempts `create` on `/leaderboard/attacker1`.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempts `create` on `/leaderboard/uid1`.
3. **Cross-User Identity Hijack**: User `uidA` attempts `update` on `/leaderboard/uidB`.
4. **Shadow Field Injection**: User `uidA` includes ghost field `isAdmin: true` in `/users/uidA` update.
5. **Leaderboard Score Downgrade / Tamper**: User `uidA` attempts to overwrite `score: 50000` with `score: 100` or negative score `-10`.
6. **Client Timestamp Spoofing**: User sends backdated `createdAt: "2020-01-01"` instead of `request.time`.
7. **ID Poisoning**: Client writes to `/leaderboard/invalid$id!with*spaces` or a 200-char doc ID.
8. **String Oversize DoS**: User submits a 500-char `callsign` exceeding `maxLength: 24`.
9. **Invalid Enum Injection**: Client writes `weaponId: "nuke_hack"` or `biome: "secret_map"`.
10. **Base Upgrade Overflow**: Client sets `baseUpgrades.startingShots: 99` (exceeds max `3`).
11. **Private Profile Enumeration**: User `uidA` attempts `list` on `/users` or `get` on `/users/uidB`.
12. **Orphaned or Mutated Run Log**: User creates `/users/uidA/runs/run1` before `/users/uidA` exists, or attempts `update`/`delete` on an existing run log.
