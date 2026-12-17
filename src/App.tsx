/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { SoundEngine } from './audio/soundEngine';
import { BossDraftModal } from './components/BossDraftModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingCallout, GameHud } from './components/GameHud';
import { ActiveMenuModal, MenuModals } from './components/MenuModals';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { auth } from './firebase';
import {
  signInWithGoogle,
  signOutCommander,
  subscribeLeaderboard,
  syncBaseUpgradeToCloud,
  syncCallsignToCloud,
  syncProfileOnLogin,
  syncRunToCloud,
} from './game/cloudService';
import { BIOMES } from './game/config';
import { getDict } from './game/i18n';
import {
  applyDraftCard,
  buildHudSnapshot,
  createInitialSimulation,
  rerollDraft,
  stepSimulation,
  triggerSupportStrike,
} from './game/rules';
import {
  loadProfile,
  purchaseBaseUpgrade,
  recordCompletedRun,
  saveProfile,
} from './game/storage';
import {
  BaseUpgradeKey,
  GamePhase,
  GameSimulation,
  HudSnapshot,
  LeaderboardEntry,
  PlayerProfile,
  RunRecord,
  SettingsState,
} from './game/types';
import { BattlefieldEngine } from './three/BattlefieldEngine';

function mapPhaseToBodyState(phase: GamePhase): string {
  if (phase === 'draft') return 'paused';
  return phase;
}

function GatefrontGame() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [activeModal, setActiveModal] = useState<ActiveMenuModal>(null);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(createInitialSimulation(loadProfile(), 1337)),
  );
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);
  const calloutSeqRef = useRef(1);

  // Firebase Auth & Live Cloud Leaderboard State (Zero fake data!)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattlefieldEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const profileRef = useRef<PlayerProfile>(profile);
  const phaseRef = useRef<GamePhase>(phase);
  const modalRef = useRef<ActiveMenuModal>(activeModal);
  const authUserRef = useRef<User | null>(authUser);
  const runRecordedRef = useRef(false);
  const hudTimerRef = useRef(0);
  const bannerTimerRef = useRef<number | null>(null);

  // Unified input state (zero allocations per frame)
  const keysRef = useRef<Set<string>>(new Set());
  const pointerDraggingRef = useRef(false);
  const pointerWorldXRef = useRef<number | null>(null);
  const supportQueuedRef = useRef(false);

  profileRef.current = profile;
  phaseRef.current = phase;
  modalRef.current = activeModal;
  authUserRef.current = authUser;

  // Firebase Auth Readiness Gate + Automatic Cloud Profile Sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void syncProfileOnLogin(user, profileRef.current)
          .then((merged) => {
            saveProfile(merged);
            setProfile(merged);
          })
          .catch((err) => {
            console.error('Cloud profile sync failed:', err);
          });
      }
    });
    return unsubscribe;
  }, []);

  // Subscribe to Real Live Server Leaderboard (Firestore /leaderboard)
  useEffect(() => {
    if (!authReady) return;
    setLeaderboardLoading(true);
    const uid = authUser?.uid ?? null;
    const unsubscribe = subscribeLeaderboard(
      uid,
      (entries) => {
        setLeaderboard(entries);
        setLeaderboardLoading(false);
      },
      () => {
        setLeaderboard([]);
        setLeaderboardLoading(false);
      },
    );
    return unsubscribe;
  }, [authReady, authUser?.uid]);

  const handleSignIn = useCallback(async () => {
    if (authBusy) return;
    soundRef.current?.playUiClick();
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in aborted or failed:', err);
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy]);

  const handleSignOut = useCallback(async () => {
    if (authBusy) return;
    soundRef.current?.playUiClick();
    setAuthBusy(true);
    try {
      await signOutCommander();
    } catch (err) {
      console.error('Sign-out failed:', err);
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy]);

  const flashBanner = useCallback((text: string) => {
    setBannerText(text);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => setBannerText(null), 1700);
  }, []);

  const pushCallout = useCallback((text: string, color: string) => {
    const id = calloutSeqRef.current++;
    setCallouts((prev) => [...prev.slice(-2), { id, text, color }]);
    window.setTimeout(() => {
      setCallouts((prev) => prev.filter((c) => c.id !== id));
    }, 1050);
  }, []);

  // Sync body dataset.state immediately on phase change
  useEffect(() => {
    document.body.dataset.state = mapPhaseToBodyState(phase);
  }, [phase]);

  // Keep sound engine and 3D renderer preferences in sync
  useEffect(() => {
    soundRef.current?.configure(profile.settings.muted, profile.settings.volume);
    engineRef.current?.setPreferences(profile.settings.language, profile.settings.screenShake);
  }, [profile.settings]);

  const startNewRun = useCallback((fromUserGesture = true) => {
    if (fromUserGesture) {
      soundRef.current?.unlock();
      soundRef.current?.playUiClick();
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    keysRef.current.clear();
    pointerDraggingRef.current = false;
    pointerWorldXRef.current = null;
    supportQueuedRef.current = false;
    runRecordedRef.current = false;

    const freshSim = createInitialSimulation(profileRef.current, Date.now() & 0xffffff);
    simRef.current = freshSim;
    setActiveModal(null);
    setCallouts([]);
    setPhase('playing');
    document.body.dataset.state = 'playing';
    setHud(buildHudSnapshot(freshSim));
    engineRef.current?.renderImmediate(freshSim);
  }, []);

  const handlePauseToggle = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    if (sim.phase === 'playing') {
      sim.phase = 'paused';
      keysRef.current.clear();
      pointerDraggingRef.current = false;
      pointerWorldXRef.current = null;
      setPhase('paused');
      setHud(buildHudSnapshot(sim));
    } else if (sim.phase === 'paused') {
      sim.phase = 'playing';
      setPhase('playing');
      setHud(buildHudSnapshot(sim));
    }
  }, []);

  const handleReturnHome = useCallback(() => {
    soundRef.current?.playUiClick();
    keysRef.current.clear();
    pointerDraggingRef.current = false;
    pointerWorldXRef.current = null;
    simRef.current = null;
    setActiveModal(null);
    setPhase('title');
  }, []);

  const handleSelectDraft = useCallback((idx: number) => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'draft') return;
    soundRef.current?.playUiClick();
    if (applyDraftCard(sim, idx)) {
      setPhase('playing');
      setHud(buildHudSnapshot(sim));
    }
  }, []);

  const handleRerollDraft = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'draft') return;
    const totalAvail = profileRef.current.credits + sim.creditsEarned;
    const res = rerollDraft(sim, totalAvail);
    if (res.rerolled) {
      soundRef.current?.playUiClick();
      if (res.costPaid > 0) {
        if (sim.creditsEarned >= res.costPaid) {
          sim.creditsEarned -= res.costPaid;
        } else {
          const remainder = res.costPaid - sim.creditsEarned;
          sim.creditsEarned = 0;
          setProfile((prev) => {
            const next = { ...prev, credits: Math.max(0, prev.credits - remainder) };
            saveProfile(next);
            if (authUserRef.current) {
              void syncBaseUpgradeToCloud(authUserRef.current, next).catch(() => undefined);
            }
            return next;
          });
        }
      }
      setHud(buildHudSnapshot(sim));
    }
  }, []);

  const handleTriggerSupport = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'playing') return;
    soundRef.current?.unlock();
    if (triggerSupportStrike(sim)) {
      soundRef.current?.processEvents(sim.events);
      setHud(buildHudSnapshot(sim));
    }
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<SettingsState>) => {
    soundRef.current?.playUiClick();
    setProfile((prev) => {
      const next: PlayerProfile = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      saveProfile(next);
      return next;
    });
  }, []);

  const handleToggleLanguage = useCallback(() => {
    handleUpdateSettings({
      language: profileRef.current.settings.language === 'zh' ? 'en' : 'zh',
    });
  }, [handleUpdateSettings]);

  const handleToggleMute = useCallback(() => {
    handleUpdateSettings({ muted: !profileRef.current.settings.muted });
  }, [handleUpdateSettings]);

  const handleBuyUpgrade = useCallback((key: BaseUpgradeKey) => {
    setProfile((prev) => {
      const res = purchaseBaseUpgrade(prev, key);
      if (res.purchased) {
        soundRef.current?.playUiClick();
        if (authUserRef.current) {
          void syncBaseUpgradeToCloud(authUserRef.current, res.profile).catch(() => undefined);
        }
      }
      return res.profile;
    });
  }, []);

  const handleUpdateCallsign = useCallback((name: string) => {
    soundRef.current?.playUiClick();
    setProfile((prev) => {
      const next = { ...prev, callsign: name };
      saveProfile(next);
      if (authUserRef.current && name.trim()) {
        void syncCallsignToCloud(authUserRef.current, name).catch(() => undefined);
      }
      return next;
    });
  }, []);

  // Mount WebGL BattlefieldEngine ONCE (never torn down on HUD state updates!)
  useEffect(() => {
    const sound = new SoundEngine();
    sound.configure(profileRef.current.settings.muted, profileRef.current.settings.volume);
    soundRef.current = sound;

    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new BattlefieldEngine(
      mount,
      (dt) => {
        const sim = simRef.current;
        if (!sim) return null;

        if (sim.phase === 'playing') {
          let moveAxis = 0;
          if (keysRef.current.has('KeyA') || keysRef.current.has('ArrowLeft')) moveAxis -= 1;
          if (keysRef.current.has('KeyD') || keysRef.current.has('ArrowRight')) moveAxis += 1;

          const triggerSupport = supportQueuedRef.current;
          supportQueuedRef.current = false;

          stepSimulation(
            sim,
            {
              moveAxis,
              pointerTargetX: pointerDraggingRef.current ? pointerWorldXRef.current : null,
              triggerSupport,
            },
            dt,
            profileRef.current.personalBest,
          );

          // Process audio & exciting gameplay callout banners
          if (sim.events.length > 0) {
            sound.processEvents(sim.events);
            const dict = getDict(profileRef.current.settings.language);
            for (const ev of sim.events) {
              if (ev.type === 'gate_flip') {
                flashBanner(dict.gateFlip);
                pushCallout(dict.gateFlip, '#38bdf8');
              } else if (ev.type === 'field_clear') {
                flashBanner(dict.fieldClear);
                pushCallout(dict.fieldClear, '#facc15');
              } else if (ev.type === 'gate_pass' && ev.label) {
                pushCallout(ev.label, ev.color ?? '#34d399');
              } else if (ev.type === 'boss_kill') {
                pushCallout('BOSS DESTROYED!', '#facc15');
              }
            }
          }

          // Detect phase transitions (Boss Draft or Game Over)
          const postStepPhase = sim.phase as GamePhase;
          if (postStepPhase !== phaseRef.current) {
            setPhase(postStepPhase);
            setHud(buildHudSnapshot(sim));

            if (postStepPhase === 'gameover' && sim.runStats && !runRecordedRef.current) {
              runRecordedRef.current = true;
              const stats = sim.runStats;
              const runRecord: RunRecord = {
                id: `run_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
                score: stats.score,
                distance: stats.distance,
                bosses: stats.bossesDefeated,
                kills: stats.totalKills,
                weaponId: stats.weaponId,
                biome: stats.biome,
                creditsEarned: stats.creditsEarned,
                timestamp: Date.now(),
              };

              setProfile((prev) => {
                const updated = recordCompletedRun(prev, runRecord);
                if (authUserRef.current) {
                  void syncRunToCloud(authUserRef.current, updated, runRecord).catch((err) => {
                    console.error('Failed to sync run to cloud:', err);
                  });
                }
                return updated;
              });
            }
          } else {
            // Throttle React HUD updates to ~10Hz
            hudTimerRef.current += dt;
            if (hudTimerRef.current >= 0.1) {
              hudTimerRef.current = 0;
              setHud(buildHudSnapshot(sim));
            }
          }
        }
        return sim;
      },
      (normX) => {
        if (backdropRef.current) {
          backdropRef.current.style.transform = `translate3d(${(-normX * 26).toFixed(1)}px, 0, 0) scale(1.06)`;
        }
      },
    );

    engine.setPreferences(profileRef.current.settings.language, profileRef.current.settings.screenShake);
    engineRef.current = engine;

    // Support ?autostart=1 for instant gameplay boot without triggering AudioContext warning
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startNewRun(false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [flashBanner, pushCallout, startNewRun]);

  // Unified Keyboard & Focus-Loss Hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (phaseRef.current === 'title') {
        if (modalRef.current) {
          if (e.code === 'Escape') setActiveModal(null);
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startNewRun();
        }
        return;
      }

      if (phaseRef.current === 'draft') {
        if (e.code === 'Digit1') handleSelectDraft(0);
        else if (e.code === 'Digit2') handleSelectDraft(1);
        else if (e.code === 'Digit3') handleSelectDraft(2);
        else if (e.code === 'KeyR') handleRerollDraft();
        return;
      }

      if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          handlePauseToggle();
          return;
        }
      }

      if (phaseRef.current === 'playing') {
        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) {
            supportQueuedRef.current = true;
          }
          return;
        }
        if (
          e.code === 'KeyA' ||
          e.code === 'KeyD' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight'
        ) {
          keysRef.current.add(e.code);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const clearInputs = () => {
      keysRef.current.clear();
      pointerDraggingRef.current = false;
      pointerWorldXRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
    };
  }, [handlePauseToggle, handleRerollDraft, handleSelectDraft, handleToggleMute, startNewRun]);

  // Direct pointer/touch drag steering on gameplay viewport
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'playing') return;
    soundRef.current?.unlock();
    pointerDraggingRef.current = true;
    pointerWorldXRef.current = engineRef.current?.screenXToWorldX(e.clientX) ?? 0;
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerDraggingRef.current || phaseRef.current !== 'playing') return;
    pointerWorldXRef.current = engineRef.current?.screenXToWorldX(e.clientX) ?? 0;
  };
  const onPointerUp = () => {
    pointerDraggingRef.current = false;
    pointerWorldXRef.current = null;
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#08183b]">
      {/* Panoramic Clash-Royale Sci-Fi Biome Vista Backdrop Layer */}
      <div
        ref={backdropRef}
        className="fixed inset-0 z-0 pointer-events-none transition-transform duration-150 ease-out"
        style={{ transform: 'scale(1.06)' }}
      >
        {BIOMES.map((b) => (
          <img
            key={b.id}
            src={b.backdropUrl}
            alt={b.id}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ${
              hud.biome === b.id ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        {/* Atmospheric horizon scrim */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,24,59,0.12) 0%, rgba(8,24,59,0.02) 48%, rgba(8,24,59,0.62) 100%)',
          }}
        />
      </div>

      {/* Isolated Three.js WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        data-testid="battlefield-canvas-container"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="fixed inset-0 z-[5] cursor-ew-resize"
      />

      {/* Title Screen */}
      {phase === 'title' && (
        <TitleScreen
          profile={profile}
          leaderboard={leaderboard}
          leaderboardLoading={leaderboardLoading}
          isSignedIn={Boolean(authUser)}
          authBusy={authBusy}
          onStart={() => startNewRun(true)}
          onSignIn={() => void handleSignIn()}
          onOpenModal={(m) => {
            soundRef.current?.playUiClick();
            setActiveModal(m);
          }}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {phase !== 'title' && (
        <GameHud
          hud={hud}
          language={profile.settings.language}
          muted={profile.settings.muted}
          bannerText={bannerText}
          callouts={callouts}
          onToggleMute={handleToggleMute}
          onPause={handlePauseToggle}
          onTriggerSupport={handleTriggerSupport}
        />
      )}

      {/* Boss Tactical Chest 3-Card Draft */}
      {phase === 'draft' && (
        <BossDraftModal
          cards={hud.draftCards}
          language={profile.settings.language}
          availableCredits={profile.credits + hud.creditsEarned}
          rerollCost={hud.rerollCost}
          freeRerolls={hud.freeRerolls}
          onSelect={handleSelectDraft}
          onReroll={handleRerollDraft}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <PauseModal
          hud={hud}
          language={profile.settings.language}
          onResume={handlePauseToggle}
          onRestart={() => startNewRun(true)}
          onHome={handleReturnHome}
        />
      )}

      {/* Game Over Modal */}
      {phase === 'gameover' && hud.runStats && (
        <GameOverModal
          stats={hud.runStats}
          language={profile.settings.language}
          isSignedIn={Boolean(authUser)}
          authBusy={authBusy}
          onSignIn={() => void handleSignIn()}
          onPlayAgain={() => startNewRun(true)}
          onOpenBase={() => {
            soundRef.current?.playUiClick();
            setActiveModal('base');
          }}
          onHome={handleReturnHome}
        />
      )}

      {/* Menu Modals (Base / Guide / Live Rankings / History / Settings / Callsign) */}
      <MenuModals
        modal={activeModal}
        profile={profile}
        leaderboard={leaderboard}
        leaderboardLoading={leaderboardLoading}
        isSignedIn={Boolean(authUser)}
        authEmail={authUser?.email ?? null}
        authBusy={authBusy}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onClose={() => setActiveModal(null)}
        onBuyUpgrade={handleBuyUpgrade}
        onUpdateSettings={handleUpdateSettings}
        onUpdateCallsign={handleUpdateCallsign}
      />
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GatefrontGame />
    </ErrorBoundary>
  );
}
