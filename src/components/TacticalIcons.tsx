import React from 'react';
import { WeaponId } from '../game/types';

export const GatefrontLogoSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 480 218"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="枪火军团 GATEFRONT"
    className={className}
  >
    <defs>
      <linearGradient id="gfGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="42%" stopColor="#FACC15" />
        <stop offset="82%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
      <linearGradient id="gfIce" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="50%" stopColor="#BAE6FD" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
      <linearGradient id="gfShield" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#1D4ED8" />
      </linearGradient>
    </defs>

    {/* Royal Sci-Fi Crown & Holographic Shield Crest */}
    <g transform="translate(196, 4)">
      <path
        d="M12 38 L22 10 L36 24 L44 6 L52 24 L66 10 L76 38 Z"
        fill="url(#gfGold)"
        stroke="#061026"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <rect x="14" y="37" width="60" height="10" rx="4" fill="#38BDF8" stroke="#061026" strokeWidth="4" />
      <circle cx="44" cy="24" r="5" fill="#22D3EE" stroke="#061026" strokeWidth="2.5" />
    </g>

    {/* Illuminated Sci-Fi Wing Rails + GATEFRONT Ribbon */}
    <path
      d="M36 66 L124 66 L132 74 L28 74 Z"
      fill="#38BDF8"
      stroke="#061026"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path
      d="M444 66 L356 66 L348 74 L452 74 Z"
      fill="#FACC15"
      stroke="#061026"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <text
      x="240"
      y="76"
      textAnchor="middle"
      fill="#E0F2FE"
      stroke="#061026"
      strokeWidth="6"
      paintOrder="stroke fill"
      fontFamily="'Chakra Petch', sans-serif"
      fontWeight="800"
      fontSize="24"
      letterSpacing="7"
      fontStyle="italic"
    >
      GATEFRONT
    </text>

    {/* Deep 3D Cartoon Extrusion Shadow for 枪火军团 */}
    <g transform="skewX(-6) translate(22, 8)">
      <text
        x="16"
        y="174"
        fontFamily="'Noto Sans SC', sans-serif"
        fontWeight="900"
        fontSize="98"
        fill="#061026"
        stroke="#061026"
        strokeWidth="22"
        strokeLinejoin="round"
        paintOrder="stroke fill"
      >
        枪火军团
      </text>
    </g>

    {/* Main Glossy Sculpted 3D Dual-Tone Title */}
    <g transform="skewX(-6) translate(22, 0)">
      <text
        x="16"
        y="170"
        fontFamily="'Noto Sans SC', sans-serif"
        fontWeight="900"
        fontSize="98"
        fill="url(#gfIce)"
        stroke="#061026"
        strokeWidth="16"
        strokeLinejoin="round"
        paintOrder="stroke fill"
      >
        枪火
      </text>
      <text
        x="218"
        y="170"
        fontFamily="'Noto Sans SC', sans-serif"
        fontWeight="900"
        fontSize="98"
        fill="url(#gfGold)"
        stroke="#061026"
        strokeWidth="16"
        strokeLinejoin="round"
        paintOrder="stroke fill"
      >
        军团
      </text>
    </g>

    {/* Armored Bottom Energy Trim */}
    <rect x="34" y="192" width="194" height="10" rx="5" fill="#38BDF8" stroke="#061026" strokeWidth="3.5" />
    <rect x="236" y="192" width="210" height="10" rx="5" fill="#FACC15" stroke="#061026" strokeWidth="3.5" />
  </svg>
);

export const RoyalCrownSvg: React.FC<{ color?: string; className?: string }> = ({
  color = '#FACC15',
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M3 18L5 6L10.5 11.5L14 4L17.5 11.5L23 6L25 18H3Z"
      fill={color}
      stroke="#061026"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <rect x="4" y="18" width="20" height="3.5" rx="1.5" fill="#38BDF8" stroke="#061026" strokeWidth="2" />
  </svg>
);

export const CaptainAvatarSvg: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <rect x="2" y="2" width="44" height="44" rx="12" fill="#173C84" stroke="#061026" strokeWidth="3.5" />
    <rect x="5" y="5" width="38" height="16" rx="8" fill="#3B82F6" opacity="0.4" />
    {/* Flowing crimson royal cape */}
    <path d="M10 34 C17 39, 34 39, 41 34 L39 42 C30 44, 17 44, 10 40 Z" fill="#E11D48" stroke="#061026" strokeWidth="2" />
    {/* Chunky beveled helmet */}
    <path d="M11 22 C11 10, 37 10, 37 22 L35 33 C30 37, 18 37, 13 33 Z" fill="#2563EB" stroke="#061026" strokeWidth="2.8" />
    {/* Crown gold crest */}
    <path d="M20 9 L28 9 L26.5 20 L21.5 20 Z" fill="#FACC15" stroke="#061026" strokeWidth="2" />
    {/* Glowing cyan holographic visor */}
    <path d="M14 21.5 L34 21.5 L32 28.5 L16 28.5 Z" fill="#22D3EE" stroke="#061026" strokeWidth="2" />
    <path d="M17 24 L31 24" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
    {/* Gold chin armor */}
    <path d="M18 30 L30 30 L28 35.5 L20 35.5 Z" fill="#F59E0B" stroke="#061026" strokeWidth="1.8" />
  </svg>
);

export const ArmorPipSvg: React.FC<{ filled: boolean; className?: string }> = ({
  filled,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2.5L4.5 5.5V11.8C4.5 16.4 7.7 20.5 12 22C16.3 20.5 19.5 16.4 19.5 11.8V5.5L12 2.5Z"
      fill={filled ? '#38BDF8' : 'rgba(8, 21, 52, 0.85)'}
      stroke="#061026"
      strokeWidth="2.6"
    />
    {filled && <path d="M12 5.2L7 7.2V11.5C7 14.8 9.1 17.8 12 19V5.2Z" fill="#BAE6FD" opacity="0.7" />}
  </svg>
);

export const WeaponIconSvg: React.FC<{ weaponId: WeaponId; className?: string }> = ({
  weaponId,
  className = 'w-10 h-10',
}) => {
  const accent =
    weaponId === 'nova_shotgun'
      ? '#FB923C'
      : weaponId === 'ion_beam'
        ? '#22D3EE'
        : weaponId === 'vulcan_gatling'
          ? '#FACC15'
          : weaponId === 'homing_pod'
            ? '#C084FC'
            : '#38BDF8';

  return (
    <svg viewBox="0 0 48 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 17 L14 9.5 L37 9.5 L43 13 L43 18.5 L34 19.5 L30 26 L23 26 L25 19.5 L14 19.5 L10 26 L5 24.5 Z"
        fill="#2563EB"
        stroke="#061026"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <rect x="17" y="12.5" width="17" height="4.5" rx="2" fill={accent} stroke="#061026" strokeWidth="1.4" />
      <rect x="37" y="13" width="6" height="4" rx="1.2" fill="#FEF08A" stroke="#061026" strokeWidth="1.4" />
      {weaponId === 'vulcan_gatling' && (
        <>
          <line x1="34" y1="11.5" x2="45" y2="11.5" stroke="#FACC15" strokeWidth="2.2" />
          <line x1="34" y1="19" x2="45" y2="19" stroke="#FACC15" strokeWidth="2.2" />
        </>
      )}
      {weaponId === 'homing_pod' && (
        <circle cx="24" cy="9" r="3.5" fill="#C084FC" stroke="#061026" strokeWidth="1.8" />
      )}
    </svg>
  );
};

export const SupportJetSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2L14.5 9.5L21 13L21 15.5L14.5 14L14 19L17 21V22.5L12 21L7 22.5V21L10 19L9.5 14L3 15.5V13L9.5 9.5L12 2Z"
      fill="#FEF9C3"
      stroke="#061026"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

export const CreditsStarSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2L14.9 8.4L22 9.2L16.6 13.9L18.2 20.9L12 17.3L5.8 20.9L7.4 13.9L2 9.2L9.1 8.4L12 2Z"
      fill="#FACC15"
      stroke="#061026"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);
