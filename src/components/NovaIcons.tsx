import React from 'react';

interface IconProps {
  className?: string;
}

export const NovaScreenShareIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.5" y="4" width="19" height="13" rx="3" stroke="currentColor" strokeWidth="1.8" />
    <path d="M8.5 20h7M12 17v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path
      d="M12 13.5V7.5M12 7.5L9.5 10M12 7.5L14.5 10"
      stroke="#22D3EE"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const NovaChunkTransferIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3" y="4" width="8" height="7" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <rect x="13" y="13" width="8" height="7" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M14.5 7.5h4a1.5 1.5 0 0 1 1.5 1.5v2M9.5 16.5h-4A1.5 1.5 0 0 1 4 15v-2"
      stroke="#A78BFA"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="17" cy="7.5" r="1.3" fill="#22D3EE" />
  </svg>
);

export const NovaShieldIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2.8L4.5 6.2v5.4c0 4.9 3.2 8.7 7.5 10.1 4.3-1.4 7.5-5.2 7.5-10.1V6.2L12 2.8Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M9 12.2l2.1 2.1 4.2-4.3"
      stroke="#10B981"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const NovaApkIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 9.5a5 5 0 0 1 10 0v1.5H7V9.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M8.5 5.2L7 3.2M15.5 5.2L17 3.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <rect x="6" y="11" width="12" height="9" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="10" cy="8.2" r="0.9" fill="#22D3EE" />
    <circle cx="14" cy="8.2" r="0.9" fill="#22D3EE" />
    <path d="M12 13.5v4m0 0l-1.8-1.8M12 17.5l1.8-1.8" stroke="#A78BFA" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
