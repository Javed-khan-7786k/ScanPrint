import React from 'react';

interface NijiLogoProps {
  size?: number;
  withWordmark?: boolean;
  light?: boolean;
  compact?: boolean;
}

export const NijiLogo: React.FC<NijiLogoProps> = ({
  size = 40,
  withWordmark = true,
  light = false,
  compact = false,
}) => {
  return (
    <div className="niji-logo" style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 8 : 12 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nijiBody" x1="8" y1="22" x2="54" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#14B885" />
            <stop offset="55%" stopColor="#0E7C5B" />
            <stop offset="100%" stopColor="#07241B" />
          </linearGradient>
          <linearGradient id="nijiPaper" x1="20" y1="36" x2="46" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#14B885" />
          </linearGradient>
        </defs>
        {/* Top Paper Feed */}
        <path
          d="M21 12C21 9.79 22.79 8 25 8H42L48 14V24H21V12Z"
          fill="#FFFFFF"
          stroke="#0B3B2E"
          strokeWidth="2.4"
        />
        <path d="M42 8V14H48" fill="#14B885" stroke="#0B3B2E" strokeWidth="2" strokeLinejoin="round" />
        {/* Printer Body */}
        <rect x="7" y="21" width="50" height="26" rx="8" fill="url(#nijiBody)" />
        {/* Paper Slot Highlight */}
        <rect x="17" y="34" width="30" height="4.5" rx="2.25" fill="#07241B" />
        {/* Indicator Pill */}
        <rect x="43" y="27" width="8" height="3.2" rx="1.6" fill="#D9F4EA" />
        {/* Printed Paper Flowing Out */}
        <path
          d="M20 36H44C44.5 44 47 51 50 55H23C20.5 50 20 42 20 36Z"
          fill="url(#nijiPaper)"
          stroke="#0B3B2E"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>

      {withWordmark && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span
            style={{
              fontFamily: 'var(--font-sans)',
              fontWeight: 800,
              fontSize: compact ? '1.15rem' : '1.45rem',
              letterSpacing: '-0.03em',
              color: light ? '#FFFFFF' : 'var(--emerald-950)',
            }}
          >
            Scan<span style={{ color: light ? '#5CE4B4' : 'var(--emerald-600)' }}>Print</span>
          </span>
          {!compact && (
            <span
              style={{
                fontSize: '0.62rem',
                fontWeight: 700,
                letterSpacing: '0.18em',
                color: light ? 'rgba(255,255,255,0.72)' : 'var(--ink-muted)',
                marginTop: 3,
              }}
            >
              PRINT • COPY • SCAN • MORE
            </span>
          )}
        </div>
      )}
    </div>
  );
};
