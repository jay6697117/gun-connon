import React from 'react';
import { Cloud, LogIn } from 'lucide-react';
import { getDict } from '../game/i18n';
import { HudSnapshot, Language, RunStats } from '../game/types';
import { CreditsStarSvg, RoyalCrownSvg, WeaponIconSvg } from './TacticalIcons';

interface PauseModalProps {
  hud: HudSnapshot;
  language: Language;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  language,
  onResume,
  onRestart,
  onHome,
}) => {
  const dict = getDict(language);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-30 bg-[#050d24]/84 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[450px] rounded-3xl royal-panel overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-b from-[#2a5ec2] to-[#193b82] border-b-[3px] border-[#061026] text-center">
          <h2
            id="pause-modal-title"
            className="font-display font-black text-2xl text-white royal-text-stroke"
          >
            {dict.pauseTitle}
          </h2>
        </div>

        <div className="p-5">
          {/* Live run telemetry */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-2.5 rounded-2xl royal-slot">
              <div className="text-[11px] font-bold text-sky-300">{dict.score}</div>
              <div className="mt-0.5 font-mono-num font-black text-sm text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="p-2.5 rounded-2xl royal-slot">
              <div className="text-[11px] font-bold text-sky-300">{dict.distance}</div>
              <div className="mt-0.5 font-mono-num font-black text-sm text-white">
                {hud.distance} m
              </div>
            </div>
            <div className="p-2.5 rounded-2xl royal-slot">
              <div className="text-[11px] font-bold text-sky-300">{dict.bossesDefeated}</div>
              <div className="mt-0.5 font-mono-num font-black text-sm text-amber-300">
                {hud.bossesDefeated}
              </div>
            </div>
          </div>

          {/* Active Build Summary */}
          <div className="mt-4 p-3.5 rounded-2xl royal-slot">
            <div className="text-xs font-black text-sky-300 mb-2">{dict.currentBuild}</div>
            <div className="flex items-center gap-3 pb-2.5 border-b border-sky-400/20">
              <WeaponIconSvg weaponId={hud.primaryWeapon} className="w-11 h-7 shrink-0" />
              <div className="text-xs">
                <div className="font-black text-amber-300">
                  {dict.weapons[hud.primaryWeapon].name} Lv.{hud.weaponLevel}
                </div>
                <div className="text-sky-100/90 font-mono-num">
                  ×{hud.shotsCount} · {dict.power} {hud.powerPct}% · {dict.fireRate}{' '}
                  {hud.shotsPerSec}/s
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-sky-100/85 leading-relaxed">
              {hud.fusedWeapons.length > 0 ||
              hud.pierceCount > 0 ||
              hud.bounceCount > 0 ||
              hud.autoAirRaidLevel > 0 ? (
                <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono-num font-bold">
                  {hud.fusedWeapons.map((w) => (
                    <span key={w} className="text-amber-300">
                      + {dict.weapons[w].name}
                    </span>
                  ))}
                  {hud.pierceCount > 0 && <span className="text-cyan-300">Pierce +{hud.pierceCount}</span>}
                  {hud.bounceCount > 0 && <span className="text-purple-300">Bounce +{hud.bounceCount}</span>}
                  {hud.autoAirRaidLevel > 0 && (
                    <span className="text-sky-300">AirRaid Lv.{hud.autoAirRaidLevel}</span>
                  )}
                </div>
              ) : (
                <span>{dict.noUpgradesYet}</span>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="w-full h-13 rounded-2xl royal-btn-gold royal-gloss-strip text-white font-display font-black text-lg royal-text-stroke cursor-pointer"
            >
              {dict.resume}
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onRestart}
                className="h-11 rounded-xl royal-btn-cobalt text-sm font-black text-white royal-text-stroke-sm cursor-pointer"
              >
                {dict.restart}
              </button>
              <button
                type="button"
                onClick={onHome}
                className="h-11 rounded-xl royal-btn-slate text-sm font-black text-sky-100 royal-text-stroke-sm cursor-pointer"
              >
                {dict.backHome}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  stats: RunStats;
  language: Language;
  isSignedIn: boolean;
  authBusy: boolean;
  onSignIn: () => void;
  onPlayAgain: () => void;
  onOpenBase: () => void;
  onHome: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  stats,
  language,
  isSignedIn,
  authBusy,
  onSignIn,
  onPlayAgain,
  onOpenBase,
  onHome,
}) => {
  const dict = getDict(language);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-modal-title"
      className="fixed inset-0 z-30 bg-[#050d24]/86 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[470px] rounded-3xl royal-panel-gold overflow-hidden">
        {/* Header Ribbon */}
        <div className="px-6 py-4 bg-gradient-to-b from-[#2b62cb] to-[#1a3f8c] border-b-[3px] border-[#061026] text-center">
          <div className="flex items-center justify-center gap-2">
            <RoyalCrownSvg className="w-6 h-5" />
            <h2
              id="gameover-modal-title"
              className="font-display font-black text-2xl sm:text-3xl text-white royal-text-stroke"
            >
              {dict.gameOverTitle}
            </h2>
            <RoyalCrownSvg className="w-6 h-5" />
          </div>
          {stats.isNewBest && (
            <div className="mt-1 text-xs font-display font-black tracking-widest text-amber-300 royal-text-stroke-sm uppercase">
              ★ {dict.newRecord} ★
            </div>
          )}
        </div>

        <div className="p-5">
          {/* Hero Score Readout */}
          <div className="py-4 px-4 rounded-2xl royal-slot text-center">
            <div className="text-xs font-bold text-sky-300">{dict.score}</div>
            <div className="mt-1 font-mono-num font-black text-4xl text-amber-300 royal-text-stroke">
              {stats.score.toLocaleString()}
            </div>
            <div className="mt-1 text-xs font-mono-num font-bold text-sky-100/85">
              {dict.bestScore}: {stats.bestScore.toLocaleString()} · {dict.biomes[stats.biome]}
            </div>
          </div>

          {/* Progress-Toward-Goal Stat Tiles */}
          <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
            <div className="p-2.5 rounded-2xl royal-slot">
              <div className="text-[11px] font-bold text-sky-300">{dict.distance}</div>
              <div className="mt-0.5 font-mono-num font-black text-base text-white">
                {stats.distance} m
              </div>
            </div>
            <div className="p-2.5 rounded-2xl royal-slot">
              <div className="text-[11px] font-bold text-sky-300">{dict.bossesDefeated}</div>
              <div className="mt-0.5 font-mono-num font-black text-base text-amber-300">
                {stats.bossesDefeated}
              </div>
            </div>
            <div className="p-2.5 rounded-2xl royal-slot">
              <div className="text-[11px] font-bold text-sky-300">{dict.totalKills}</div>
              <div className="mt-0.5 font-mono-num font-black text-base text-cyan-300">
                {stats.totalKills}
              </div>
            </div>
          </div>

          {/* Credits Reward Strip */}
          <div className="mt-3 px-4 py-2.5 rounded-2xl bg-[#13326b] border-2 border-[#061026] flex items-center justify-between">
            <span className="text-xs font-black text-amber-100">{dict.creditsAwarded}</span>
            <span className="flex items-center gap-1.5 font-mono-num font-black text-base text-amber-300 royal-text-stroke-sm">
              <CreditsStarSvg className="w-4 h-4" />+{stats.creditsEarned}
            </span>
          </div>

          {/* Cloud Leaderboard Sync Status / Sign-In Prompt */}
          {isSignedIn ? (
            <div className="mt-2.5 flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-300">
              <Cloud className="w-3.5 h-3.5" />
              <span>{dict.cloudSynced}</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="mt-3 w-full h-10 rounded-xl royal-btn-cobalt royal-gloss-strip text-xs font-black text-white royal-text-stroke-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{dict.signInToRank}</span>
            </button>
          )}

          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="w-full h-14 rounded-2xl royal-btn-gold royal-gloss-strip text-white font-display font-black text-2xl royal-text-stroke cursor-pointer"
            >
              {dict.playAgain} »
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onOpenBase}
                className="h-11 rounded-xl royal-btn-emerald text-sm font-black text-white royal-text-stroke-sm cursor-pointer"
              >
                {dict.base}
              </button>
              <button
                type="button"
                onClick={onHome}
                className="h-11 rounded-xl royal-btn-slate text-sm font-black text-sky-100 royal-text-stroke-sm cursor-pointer"
              >
                {dict.backHome}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
