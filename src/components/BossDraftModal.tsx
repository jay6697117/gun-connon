import React from 'react';
import { RefreshCw } from 'lucide-react';
import { getDict } from '../game/i18n';
import { DraftCard, Language } from '../game/types';
import { CreditsStarSvg, RoyalCrownSvg, WeaponIconSvg } from './TacticalIcons';

interface BossDraftModalProps {
  cards: DraftCard[];
  language: Language;
  availableCredits: number;
  rerollCost: number;
  freeRerolls: number;
  onSelect: (index: number) => void;
  onReroll: () => void;
}

export const BossDraftModal: React.FC<BossDraftModalProps> = ({
  cards,
  language,
  availableCredits,
  rerollCost,
  freeRerolls,
  onSelect,
  onReroll,
}) => {
  const dict = getDict(language);
  const canReroll = freeRerolls > 0 || availableCredits >= rerollCost;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="boss-draft-title"
      className="fixed inset-0 z-30 bg-[#050d24]/84 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[840px] rounded-3xl royal-panel-gold overflow-hidden">
        {/* Royal Chest Header Ribbon */}
        <div className="px-6 py-4 bg-gradient-to-b from-[#2b62cb] to-[#1a3f8c] border-b-[3px] border-[#061026] text-center">
          <div className="flex items-center justify-center gap-2">
            <RoyalCrownSvg className="w-7 h-6" />
            <h2
              id="boss-draft-title"
              className="font-display font-black text-2xl sm:text-3xl text-amber-300 royal-text-stroke"
            >
              {dict.draftTitle}
            </h2>
            <RoyalCrownSvg className="w-7 h-6" />
          </div>
          <p className="mt-1 text-xs sm:text-sm font-bold text-sky-100">{dict.draftSubtitle}</p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {cards.map((card, idx) => {
              const copy = dict.draftCardText(card);
              const headerBg =
                card.rarity === 'epic'
                  ? 'from-[#f59e0b] to-[#b45309] text-white'
                  : card.rarity === 'rare'
                    ? 'from-[#0284c7] to-[#1d4ed8] text-white'
                    : 'from-[#334155] to-[#1e293b] text-sky-100';

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onSelect(idx)}
                  className="group flex flex-col justify-between text-left rounded-2xl bg-[#0d2252] border-[3px] border-[#061026] shadow-[0_6px_0_#061026] hover:-translate-y-1.5 transition-transform overflow-hidden cursor-pointer"
                >
                  <div>
                    <div
                      className={`px-3.5 py-2 bg-gradient-to-b ${headerBg} border-b-[3px] border-[#061026] flex items-center justify-between`}
                    >
                      <span className="text-xs font-black royal-text-stroke-sm">{copy.tag}</span>
                      <span className="w-6 h-6 rounded-lg bg-[#061026] text-xs font-mono-num font-black text-amber-300 flex items-center justify-center">
                        {idx + 1}
                      </span>
                    </div>

                    <div className="p-4">
                      {card.weaponId && (
                        <div className="mb-3 flex justify-center py-2.5 rounded-xl royal-slot">
                          <WeaponIconSvg weaponId={card.weaponId} className="w-16 h-11" />
                        </div>
                      )}

                      <div className="text-base font-black text-white royal-text-stroke-sm leading-snug">
                        {copy.title}
                      </div>
                      <p className="mt-2 text-xs text-sky-100/90 leading-relaxed">{copy.desc}</p>
                    </div>
                  </div>

                  <div className="mx-4 mb-4 pt-2.5 border-t-2 border-sky-400/20 text-xs font-black text-amber-300 group-hover:text-yellow-200 flex items-center justify-between">
                    <span>{language === 'zh' ? '装备此模块' : 'Install Module'}</span>
                    <span aria-hidden="true">»</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl royal-slot text-xs font-mono-num font-black text-amber-300">
              <CreditsStarSvg className="w-4 h-4" />
              <span>
                {availableCredits.toLocaleString()} {dict.credits}
              </span>
            </div>

            <button
              type="button"
              disabled={!canReroll}
              onClick={onReroll}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 ${
                canReroll
                  ? 'royal-btn-cobalt royal-gloss-strip text-white royal-text-stroke-sm cursor-pointer'
                  : 'bg-[#091533] border-2 border-[#061026] text-slate-500 cursor-not-allowed'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {freeRerolls > 0
                  ? `${dict.freeReroll} (${freeRerolls}) [R]`
                  : `${dict.reroll} · ${rerollCost} ${dict.credits} [R]`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
