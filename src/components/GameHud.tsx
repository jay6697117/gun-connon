import React, { useEffect, useState } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { getDict } from '../game/i18n';
import { HudSnapshot, Language } from '../game/types';
import {
  ArmorPipSvg,
  CaptainAvatarSvg,
  CreditsStarSvg,
  RoyalCrownSvg,
  SupportJetSvg,
  WeaponIconSvg,
} from './TacticalIcons';

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
}

interface GameHudProps {
  hud: HudSnapshot;
  language: Language;
  muted: boolean;
  bannerText: string | null;
  callouts: FloatingCallout[];
  onToggleMute: () => void;
  onPause: () => void;
  onTriggerSupport: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  language,
  muted,
  bannerText,
  callouts,
  onToggleMute,
  onPause,
  onTriggerSupport,
}) => {
  const dict = getDict(language);
  const [ghostHpPct, setGhostHpPct] = useState(100);

  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  useEffect(() => {
    const id = window.setTimeout(() => setGhostHpPct(hpPct), 240);
    return () => window.clearTimeout(id);
  }, [hpPct]);

  const supportReady = hud.supportEnergy >= 100 && hud.supportCooldown <= 0;
  const ringCircumference = 2 * Math.PI * 33;
  const ringDashOffset = ringCircumference * (1 - hud.supportEnergy / 100);
  const criticalHp = hpPct > 0 && hpPct <= 30;
  const weaponSpec = dict.weapons[hud.primaryWeapon];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Subtle critical low-HP peripheral vignette */}
      {criticalHp && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px rgba(220, 38, 38, 0.58)',
          }}
        />
      )}

      {/* Overdrive golden edge aura */}
      {hud.overdriveTimer > 0 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 85px rgba(250, 204, 21, 0.38)',
          }}
        />
      )}

      {/* TOP PERIMETER CLUSTER — Responsive zero-overlap Royal-Tech HUD */}
      <div className="px-2.5 sm:px-5 pt-2.5 sm:pt-4 flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          {/* TOP-LEFT: Royal Commander Vitality, Glossy HP Bar, Armor Shields & Squad */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="royal-panel rounded-2xl flex items-center gap-2 px-2 py-1.5 sm:px-2.5 sm:py-2">
              <CaptainAvatarSvg className="w-8 h-8 sm:w-10 sm:h-10 shrink-0" />
              <div className="w-[132px] sm:w-[180px]">
                {/* Glossy Clash-Royale HP Bar with delayed trailing ghost bar */}
                <div className="relative h-5 sm:h-5.5 rounded-lg bg-[#07122b] border-2 border-[#061026] overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.75)]">
                  <div
                    className="absolute inset-y-0 left-0 bg-amber-400/80 transition-all duration-300"
                    style={{ width: `${ghostHpPct}%` }}
                  />
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-150 royal-gloss-strip ${
                      criticalHp
                        ? 'bg-gradient-to-b from-rose-400 via-red-500 to-red-700'
                        : 'bg-gradient-to-b from-emerald-300 via-emerald-500 to-emerald-700'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                  <div className="relative z-10 h-full flex items-center justify-center text-[11px] sm:text-xs font-mono-num font-black text-white royal-text-stroke-sm">
                    {hud.hp} / {hud.maxHp}
                  </div>
                </div>

                {/* Squad rank & Beveled Shield Armor Pips */}
                <div className="mt-1 flex items-center justify-between text-[10px] sm:text-[11px] font-black">
                  <span className="text-sky-100 royal-text-stroke-sm whitespace-nowrap truncate">
                    {hud.squadCount > 0
                      ? `${dict.squadUnit} ×${hud.squadCount} · ${dict.rank}${hud.squadRank}`
                      : dict.solo}
                  </span>
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    aria-label={`Armor ${hud.armor}/${hud.maxArmor}`}
                  >
                    {Array.from({ length: Math.min(5, hud.maxArmor) }).map((_, idx) => (
                      <ArmorPipSvg
                        key={idx}
                        filled={idx < hud.armor}
                        className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Combo & Overdrive Callout */}
            {(hud.combo >= 2 || hud.overdriveTimer > 0) && (
              <div className="flex items-baseline gap-2 pl-1">
                {hud.combo >= 2 && (
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display font-black text-2xl sm:text-3xl text-amber-300 royal-text-stroke font-mono-num">
                      {hud.combo}
                    </span>
                    <span className="text-[11px] sm:text-xs font-black text-white royal-text-stroke-sm uppercase tracking-wider">
                      {dict.combo}
                    </span>
                    <span className="text-xs sm:text-sm font-mono-num font-black text-amber-400 royal-text-stroke-sm">
                      ×{hud.comboMult}
                    </span>
                  </div>
                )}
                {hud.overdriveTimer > 0 && (
                  <span className="text-[11px] sm:text-xs font-display font-black tracking-wider text-yellow-300 royal-text-stroke-sm">
                    {dict.overdrive} {hud.overdriveTimer.toFixed(1)}s
                  </span>
                )}
              </div>
            )}
          </div>

          {/* TOP-CENTER (Desktop / Tablet >= 768px): Royal Arena Crest Banner */}
          <div className="hidden md:flex flex-col items-center gap-1.5">
            <div className="royal-panel-gold rounded-2xl px-4 py-1.5 min-w-[306px]">
              <div className="flex items-center justify-between gap-4 text-sm font-black">
                <span className="font-mono-num text-sky-200 royal-text-stroke-sm whitespace-nowrap">
                  {hud.distance} m
                </span>
                <span className="text-white royal-text-stroke-sm whitespace-nowrap flex items-center gap-1.5">
                  <RoyalCrownSvg className="w-4 h-3.5" />
                  {dict.biomes[hud.biome]}
                </span>
                <span className="font-mono-num text-amber-300 royal-text-stroke-sm whitespace-nowrap">
                  Boss ×{hud.bossesDefeated}
                </span>
              </div>
              <div className="mt-1 pt-1 border-t border-sky-300/25 flex items-center justify-between gap-3 text-[11px] font-mono-num font-bold">
                <span className={hud.leftPressure >= 7 ? 'text-rose-300 font-black' : 'text-sky-100'}>
                  {dict.leftLane} {hud.leftPressure}/{hud.pressureLimit}
                </span>
                <span className="text-cyan-300 font-black">
                  {dict.kills} {hud.killsInCycle}/{hud.killsPerClear}
                </span>
                <span className={hud.rightPressure >= 7 ? 'text-rose-300 font-black' : 'text-sky-100'}>
                  {dict.rightLane} {hud.rightPressure}/{hud.pressureLimit}
                </span>
              </div>
            </div>
          </div>

          {/* TOP-RIGHT: Trophy Score Plaque + Tactile Square Utility Buttons */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
              <div className="royal-panel-gold h-10 sm:h-11 px-3 sm:px-4 rounded-2xl flex items-center gap-1.5 sm:gap-2">
                <CreditsStarSvg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span
                  data-testid="hud-score"
                  className="font-mono-num font-black text-sm sm:text-lg text-amber-200 royal-text-stroke-sm"
                >
                  {hud.score.toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? dict.unmute : dict.mute}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl royal-btn-slate flex items-center justify-center cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-slate-300" />
                ) : (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                )}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={dict.pause}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl royal-btn-cobalt flex items-center justify-center cursor-pointer"
              >
                <Pause className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-xl bg-[#091a40]/92 border-2 border-[#061026] text-[11px] font-mono-num font-bold text-sky-100">
              <span>
                {dict.power} {hud.powerPct}%
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {dict.fireRate} {hud.shotsPerSec}/s
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {dict.range} {hud.rangeMeters}m
              </span>
            </div>
          </div>
        </div>

        {/* MOBILE ROW 2 (< 768px): Compact Single-Strip Distance & Lane Pressure */}
        <div className="md:hidden mx-auto w-full max-w-[366px] px-3 py-1 rounded-xl royal-panel flex items-center justify-between gap-2 text-[11px] font-mono-num font-bold">
          <span className="text-sky-200 font-black whitespace-nowrap">{hud.distance}m</span>
          <span className="text-white font-sans font-black whitespace-nowrap">
            {dict.biomes[hud.biome]}
          </span>
          <span className={hud.leftPressure >= 7 ? 'text-rose-300 font-black' : 'text-sky-100'}>
            L {hud.leftPressure}/{hud.pressureLimit}
          </span>
          <span className="text-cyan-300 font-black">
            K {hud.killsInCycle}/{hud.killsPerClear}
          </span>
          <span className={hud.rightPressure >= 7 ? 'text-rose-300 font-black' : 'text-sky-100'}>
            R {hud.rightPressure}/{hud.pressureLimit}
          </span>
        </div>

        {/* CENTER STACK: Boss HP Bar & Contextual Tactical Callouts */}
        <div className="flex flex-col items-center gap-1.5">
          {hud.boss && (
            <div className="w-[276px] sm:w-[376px] px-3.5 py-2 rounded-2xl bg-[#3b0b19]/95 border-[3px] border-[#061026] shadow-[0_5px_0_#061026,0_10px_24px_rgba(0,0,0,0.6)]">
              <div className="flex items-center justify-between text-xs font-black mb-1">
                <span className="text-amber-300 royal-text-stroke-sm">
                  {dict.bosses[hud.boss.archetype]} Lv.{hud.boss.tier}
                </span>
                <span className="font-mono-num text-white royal-text-stroke-sm">
                  {hud.boss.hp.toLocaleString()} / {hud.boss.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="h-3.5 rounded-lg bg-[#07122b] border-2 border-[#061026] overflow-hidden">
                <div
                  className="h-full royal-gloss-strip bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 transition-all duration-100"
                  style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
                />
              </div>
              {hud.boss.coreOpen && (
                <div className="mt-1 text-center text-[11px] font-black text-yellow-300 royal-text-stroke-sm tracking-wide">
                  {dict.coreExposed}
                </div>
              )}
            </div>
          )}

          {hud.counterWarnSide ? (
            <div className="px-4 py-1.5 rounded-xl bg-emerald-600 border-2 border-[#061026] shadow-[0_3px_0_#061026] text-xs font-black text-white royal-text-stroke-sm">
              {dict.breachSafe} ({hud.counterWarnTimer.toFixed(1)}s)
            </div>
          ) : hud.breachSide ? (
            <div className="px-4 py-1.5 rounded-xl bg-rose-600 border-2 border-[#061026] shadow-[0_3px_0_#061026] text-xs font-black text-white royal-text-stroke-sm">
              {dict.breachAlert} ({hud.breachTimer.toFixed(1)}s)
            </div>
          ) : hud.bossWarningTimer > 0 ? (
            <div className="px-4 py-1.5 rounded-xl bg-rose-700 border-2 border-[#061026] shadow-[0_4px_0_#061026] text-xs sm:text-sm font-display font-black text-amber-200 royal-text-stroke-sm tracking-wider">
              {dict.bossWarning}
            </div>
          ) : bannerText ? (
            <div className="px-4 py-1.5 rounded-xl royal-panel-gold text-xs font-black text-amber-300 royal-text-stroke-sm">
              {bannerText}
            </div>
          ) : null}

          {/* Ephemeral Juicy Action Popups */}
          {callouts.length > 0 && (
            <div className="flex flex-col items-center gap-0.5 mt-1">
              {callouts.map((c) => (
                <div
                  key={c.id}
                  className="font-display font-black text-lg sm:text-2xl tracking-wide royal-text-stroke"
                  style={{ color: c.color }}
                >
                  {c.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM PERIMETER CLUSTER */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between px-3 sm:px-5 pb-3 sm:pb-5">
        {/* BOTTOM-LEFT: Sculpted Royal Weapon Dock */}
        <div className="royal-panel rounded-2xl flex items-center gap-2.5 px-3 py-2">
          <WeaponIconSvg weaponId={hud.primaryWeapon} className="w-10 h-7 sm:w-12 sm:h-8 shrink-0" />
          <div className="leading-tight">
            <div className="text-xs sm:text-sm font-black text-amber-300 royal-text-stroke-sm whitespace-nowrap">
              {weaponSpec.name}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono-num font-bold text-sky-100 mt-0.5">
              <span className="font-black text-white">×{hud.shotsCount}</span>
              <span className="text-cyan-300">
                {hud.fusedWeapons.length > 0
                  ? `${dict.fused} +${hud.fusedWeapons.length}`
                  : dict.standard}
              </span>
              {hud.pierceCount > 0 && <span className="text-sky-200">P+{hud.pierceCount}</span>}
              {hud.bounceCount > 0 && <span className="text-purple-200">B+{hud.bounceCount}</span>}
            </div>
          </div>
        </div>

        {/* BOTTOM-CENTER: Subtle Opening Gameplay Hint */}
        {hud.distance < 32 && (
          <div className="hidden md:block px-4 py-1.5 rounded-xl bg-[#091a40]/92 border-2 border-[#061026] text-xs font-bold text-sky-100 royal-text-stroke-sm">
            {dict.gameplayHint}
          </div>
        )}

        {/* BOTTOM-RIGHT: Chunky Glossy Radial Orbital Support Core */}
        <button
          type="button"
          tabIndex={-1}
          aria-label={dict.support}
          disabled={!supportReady}
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerSupport();
          }}
          className={`pointer-events-auto relative w-[78px] h-[78px] sm:w-[84px] sm:h-[84px] rounded-full flex flex-col items-center justify-center transition-transform ${
            supportReady
              ? 'royal-btn-gold hover:scale-105 cursor-pointer'
              : 'royal-panel opacity-92 cursor-default'
          }`}
        >
          <svg
            viewBox="0 0 76 76"
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            aria-hidden="true"
          >
            <circle cx="38" cy="38" r="33" fill="none" stroke="rgba(6,16,38,0.55)" strokeWidth="6" />
            <circle
              cx="38"
              cy="38"
              r="33"
              fill="none"
              stroke={supportReady ? '#FEF9C3' : '#38BDF8'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </svg>
          <SupportJetSvg className="w-5 h-5 sm:w-6 sm:h-6" />
          <span className="font-mono-num text-[11px] font-black text-white royal-text-stroke-sm leading-none mt-0.5">
            {hud.supportCooldown > 0
              ? `${hud.supportCooldown}s`
              : supportReady
                ? dict.ready
                : `${hud.supportEnergy}%`}
          </span>
          <span className="text-[10px] font-black text-sky-100 royal-text-stroke-sm leading-none mt-0.5">
            {dict.support}
          </span>
        </button>
      </div>
    </div>
  );
};
