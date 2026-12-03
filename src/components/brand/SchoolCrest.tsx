import React from 'react';

export function SchoolCrest({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Lambang Sistem Rapor Kurikulum Merdeka"
    >
      <path
        d="M60 8L104 26V58C104 84.5 85.2 103.8 60 112C34.8 103.8 16 84.5 16 58V26L60 8Z"
        fill="#064E3B"
        stroke="#B45309"
        strokeWidth="4"
      />
      <path
        d="M60 16L96 31V57C96 79 80.5 95.3 60 103C39.5 95.3 24 79 24 57V31L60 16Z"
        fill="#ECFDF5"
        stroke="#047857"
        strokeWidth="2"
      />
      <circle cx="60" cy="44" r="11" fill="#D97706" />
      <path
        d="M60 27V31M43 34L46 37M77 34L74 37M36 48H41M79 48H84"
        stroke="#D97706"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M34 62C42 58 51 59 60 65C69 59 78 58 86 62V82C78 78 69 79 60 85C51 79 42 78 34 82V62Z"
        fill="#FFFFFF"
        stroke="#065F46"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M60 65V85" stroke="#065F46" strokeWidth="2.5" />
    </svg>
  );
}
