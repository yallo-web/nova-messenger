import React, { useId } from 'react';

interface NovaLogoProps {
  size?: number;
  className?: string;
}

export const NovaLogo: React.FC<NovaLogoProps> = ({ size = 36, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `nova-bg-${uid}`;
  const rimId = `nova-rim-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2E1065" />
          <stop offset="45%" stopColor="#7C3AED" />
          <stop offset="80%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={rimId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.14" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="58" height="58" rx="16" fill={`url(#${bgId})`} />
      <rect x="3.75" y="3.75" width="56.5" height="56.5" rx="15.25" stroke={`url(#${rimId})`} strokeWidth="1.5" />

      {/* Subtle glass highlight wave */}
      <path
        d="M3 18.5C18 26.5 39 13.5 61 23.5V19C61 10.1634 53.8366 3 45 3H19C10.1634 3 3 10.1634 3 19V18.5Z"
        fill="#FFFFFF"
        fillOpacity="0.09"
      />

      {/* Orbital arc */}
      <path
        d="M32 13A19 19 0 1 1 13 32"
        stroke="#22D3EE"
        strokeOpacity="0.48"
        strokeWidth="1.75"
        strokeLinecap="round"
      />

      {/* Precision geometric NOVA 'N' */}
      <path
        d="M21 43V21L43 43V21"
        stroke="#FFFFFF"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Four-point star spark */}
      <path
        d="M43 15.2L44.3 19.7L48.8 21L44.3 22.3L43 26.8L41.7 22.3L37.2 21L41.7 19.7Z"
        fill="#22D3EE"
      />
    </svg>
  );
};
