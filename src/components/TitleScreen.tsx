import React, { useState } from 'react';
import { BookOpen, Cloud, Globe, LogIn, Settings, Trophy, Volume2, VolumeX } from 'lucide-react';
import { TITLE_KEY_ART_URL } from '../game/config';
import { getDict } from '../game/i18n';
import { LeaderboardEntry, PlayerProfile } from '../game/types';
import {
  CaptainAvatarSvg,
  CreditsStarSvg,
  GatefrontLogoSvg,
  RoyalCrownSvg,
} from './TacticalIcons';

interface TitleScreenProps {
  profile: PlayerProfile;
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  isSignedIn: boolean;
  authBusy: boolean;
  onStart: () => void;
  onSignIn: () => void;
  onOpenModal: (modal: 'base' | 'history' | 'guide' | 'settings' | 'rankings' | 'callsign') => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  leaderboard,
  leaderboardLoading,
  isSignedIn,
  authBusy,
  onStart,
  onSignIn,
  onOpenModal,
  onToggleLanguage,
  onToggleMute,
}) => {
  const dict = getDict(profile.settings.language);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({ x: -nx * 12, y: -ny * 7 });
  };

  const top10 = leaderboard.slice(0, 10);
  const playerRankIdx = leaderboard.findIndex((e) => e.isPlayer);

  return (
    <div
      onPointerMove={handlePointerMove}
      className="fixed inset-0 z-20 overflow-hidden bg-[#0a1d4a] text-white"
    >
      {/* Full-bleed Supercell-style Sci-Fi Cartoon 3D Key Art */}
      <div
        className="absolute inset-[-18px] transition-transform duration-200 ease-out"
        style={{
          transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.03)`,
        }}
      >
        {!imgFailed ? (
          <img
            src={TITLE_KEY_ART_URL}
            alt="枪火军团 GATEFRONT 未来皇室战争卡通海报"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#133b8c] via-[#0c2561] to-[#061233]" />
        )}
      </div>

      {/* Measured contrast gradient framing the left negative space & right rank dock */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(6, 18, 50, 0.86) 0%, rgba(8, 25, 68, 0.55) 33%, rgba(8, 25, 68, 0.05) 56%, rgba(6, 18, 50, 0.48) 100%)',
        }}
      />

      {/* TOP PERIMETER UTILITY BAR */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-7 pt-3.5 sm:pt-5 gap-2">
        {/* Top-Left: Royal Commander Plaque + Cloud Sign-In */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onOpenModal('callsign')}
            className="royal-panel rounded-2xl px-3 py-1.5 flex items-center gap-2.5 hover:brightness-110 transition-all cursor-pointer"
          >
            <CaptainAvatarSvg className="w-10 h-10 shrink-0" />
            <div className="text-left leading-tight min-w-0">
              <div className="text-sm font-black text-white royal-text-stroke-sm truncate max-w-[130px]">
                {profile.callsign.trim() || dict.enterName}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-mono-num font-bold text-amber-300 mt-0.5">
                <CreditsStarSvg className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {profile.credits.toLocaleString()} {dict.credits}
                </span>
              </div>
            </div>
          </button>

          {isSignedIn ? (
            <button
              type="button"
              onClick={() => onOpenModal('callsign')}
              className="hidden sm:flex items-center gap-1.5 h-10 px-3.5 rounded-xl royal-btn-emerald text-xs font-black text-[#061026] whitespace-nowrap cursor-pointer"
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>{dict.cloudSynced}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="hidden sm:flex items-center gap-1.5 h-10 px-3.5 rounded-xl royal-btn-cobalt text-xs font-black text-white royal-text-stroke-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{dict.signInGoogle}</span>
            </button>
          )}
        </div>

        {/* Top-Right: Tactile Sculpted Utility Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={dict.languageLabel}
            className="h-10 px-3 rounded-xl royal-btn-slate text-xs font-black text-white royal-text-stroke-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Globe className="w-4 h-4 text-sky-300" />
            <span>{profile.settings.language === 'zh' ? '中文' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('guide')}
            className="h-10 px-3.5 rounded-xl royal-btn-slate text-xs font-black text-white royal-text-stroke-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">{dict.guide}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={profile.settings.muted ? dict.unmute : dict.mute}
            className="w-10 h-10 rounded-xl royal-btn-slate flex items-center justify-center cursor-pointer"
          >
            {profile.settings.muted ? (
              <VolumeX className="w-4 h-4 text-slate-300" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-300" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            aria-label={dict.settings}
            className="w-10 h-10 rounded-xl royal-btn-slate flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4 text-sky-300" />
          </button>
        </div>
      </div>

      {/* MAIN ASYMMETRIC HERO ARENA */}
      <div className="relative z-10 h-[calc(100%-122px)] flex items-center justify-between px-5 sm:px-9 lg:px-12">
        {/* Left Third: Royal-Tech Emblem + Chunky Crown-Gold Play CTA + Base / History */}
        <div className="w-full max-w-[404px] flex flex-col items-center sm:items-start">
          <GatefrontLogoSvg className="w-[310px] sm:w-[395px] h-auto drop-shadow-[0_10px_22px_rgba(3,10,28,0.72)]" />

          <div className="mt-4 w-full flex flex-col gap-3.5">
            {/* Primary Chunky 3D Battle CTA */}
            <div>
              <div className="mb-1.5 text-center text-xs font-black tracking-widest text-sky-200 royal-text-stroke-sm">
                {dict.endlessSolo}
              </div>
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="w-full h-[68px] rounded-2xl royal-btn-gold royal-gloss-strip text-white font-display font-black text-3xl tracking-wider cursor-pointer flex items-center justify-center gap-2.5 whitespace-nowrap"
              >
                <span className="royal-text-stroke">{dict.play}</span>
                <span aria-hidden="true" className="text-2xl royal-text-stroke">
                  »
                </span>
              </button>
            </div>

            {/* Secondary Chunky 3D Actions: History & Base */}
            <div className="grid grid-cols-2 gap-3 mt-1">
              <button
                type="button"
                onClick={() => onOpenModal('history')}
                className="h-13 px-4 rounded-2xl royal-btn-cobalt royal-gloss-strip text-sm font-black text-white royal-text-stroke-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{dict.history}</span>
                <span className="text-xs font-mono-num text-sky-100">({profile.runsCompleted})</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenModal('base')}
                className="h-13 px-4 rounded-2xl royal-btn-emerald royal-gloss-strip text-sm font-black text-white royal-text-stroke-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{dict.base}</span>
                <span className="text-xs font-mono-num text-amber-200">★ {profile.credits}</span>
              </button>
            </div>

            {/* Mobile-only Rankings & Cloud Sign-In row */}
            <div className="flex lg:hidden gap-2.5 mt-0.5">
              <button
                type="button"
                onClick={() => onOpenModal('rankings')}
                className="flex-1 h-11 px-4 rounded-xl royal-btn-slate text-sm font-black text-amber-300 royal-text-stroke-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-amber-300" />
                <span>{dict.rankings}</span>
              </button>
              {!isSignedIn && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignIn}
                  className="h-11 px-3.5 rounded-xl royal-btn-cobalt text-xs font-black text-white royal-text-stroke-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Google</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Flank: Real Live Server Cloud Leaderboard Card (Desktop) */}
        <div className="hidden lg:flex flex-col w-[306px] rounded-3xl royal-panel-gold overflow-hidden">
          {/* Crown Gold Ribbon Header */}
          <button
            type="button"
            onClick={() => onOpenModal('rankings')}
            className="w-full px-4 py-3 bg-gradient-to-b from-[#2a5ec2] to-[#193b82] border-b-[3px] border-[#061026] flex items-center justify-between cursor-pointer hover:brightness-110 transition-all"
          >
            <div className="flex items-center gap-2">
              <RoyalCrownSvg className="w-6 h-6 shrink-0" />
              <span className="font-display font-black text-lg text-white royal-text-stroke-sm">
                {dict.rankings}
              </span>
            </div>
            <span className="text-[11px] font-black tracking-wider text-amber-300 royal-text-stroke-sm">
              {dict.liveBoard}
            </span>
          </button>

          {/* Live Firestore Rankings Body */}
          <div className="p-3.5 flex flex-col gap-1.5">
            {leaderboardLoading ? (
              <div className="py-12 text-center text-xs font-bold text-sky-200">
                {dict.loadingBoard}
              </div>
            ) : top10.length === 0 ? (
              <div className="py-6 px-3 rounded-2xl royal-slot text-center flex flex-col items-center gap-2.5">
                <RoyalCrownSvg className="w-11 h-11" />
                <div className="font-display font-black text-base text-amber-300 royal-text-stroke-sm">
                  {dict.emptyBoardTitle}
                </div>
                <p className="text-xs text-sky-100/90 leading-relaxed">{dict.emptyBoardHint}</p>
                {!isSignedIn && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignIn}
                    className="mt-1 w-full h-10 rounded-xl royal-btn-cobalt royal-gloss-strip text-xs font-black text-white royal-text-stroke-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{dict.signInToRank}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {top10.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs border-2 ${
                      entry.isPlayer
                        ? 'bg-[#1d4ed8]/65 border-amber-400 text-amber-200 font-black'
                        : 'bg-[#081636]/88 border-[#1b3a78] text-white font-bold'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 flex items-center justify-center font-mono-num font-black">
                        {idx === 0 ? (
                          <RoyalCrownSvg color="#FACC15" className="w-5 h-4" />
                        ) : idx === 1 ? (
                          <RoyalCrownSvg color="#E2E8F0" className="w-4 h-3.5" />
                        ) : idx === 2 ? (
                          <RoyalCrownSvg color="#FB923C" className="w-4 h-3.5" />
                        ) : (
                          <span className="text-sky-300">{idx + 1}</span>
                        )}
                      </span>
                      <span className="truncate max-w-[138px]">{entry.name}</span>
                    </div>
                    <span className="font-mono-num font-black text-amber-300">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Footer: Personal Server Rank + Full Board CTA */}
            <button
              type="button"
              onClick={() => onOpenModal('rankings')}
              className="mt-1.5 pt-2.5 border-t-2 border-sky-400/20 text-[11px] font-bold text-sky-200 hover:text-amber-300 flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>
                {playerRankIdx >= 0
                  ? `${dict.yourRank} #${playerRankIdx + 1}`
                  : dict.fullBoard}
              </span>
              <span aria-hidden="true">»</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single Flat Borderless Bottom Control Hint */}
      <div className="relative z-10 px-6 pb-4 text-center text-xs sm:text-sm font-bold text-sky-100 royal-text-stroke-sm pointer-events-none">
        {dict.controlHint}
      </div>
    </div>
  );
};
