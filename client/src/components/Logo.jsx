import React from 'react';

export function LogoMark({ className = 'w-6 h-6', monochrome = false }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M32 7 V11 M32 21 V26 M32 36 V44" stroke={monochrome ? 'currentColor' : '#151513'} strokeWidth="5" />
      <circle
        cx="32"
        cy="16"
        r="5"
        fill="#F4F1EA"
        stroke={monochrome ? 'currentColor' : '#1B4332'}
        strokeWidth="4.5"
      />
      <circle
        cx="32"
        cy="31"
        r="5"
        fill="#F4F1EA"
        stroke={monochrome ? 'currentColor' : '#1B4332'}
        strokeWidth="4.5"
      />
      <line
        x1="11"
        y1="39.5"
        x2="53"
        y2="39.5"
        stroke={monochrome ? 'currentColor' : '#BC2F21'}
        strokeWidth="4.5"
      />
      <polygon
        points="32,45.5 39,52.5 32,59.5 25,52.5"
        fill={monochrome ? 'currentColor' : '#BC2F21'}
        stroke={monochrome ? 'currentColor' : '#BC2F21'}
        strokeWidth="2"
      />
    </svg>
  );
}

export function BrandLogo({ size = 'md' }) {
  const iconCls = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';
  const textCls = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-2xl' : 'text-[17px]';
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <LogoMark className={iconCls} />
      <span className={`${textCls} font-semibold tracking-tight text-bone font-sans`}>
        Crux<span className="font-serif italic font-normal text-vermilion ml-[1px]">Ledger</span>
      </span>
    </span>
  );
}
