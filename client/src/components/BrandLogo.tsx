import React from 'react';

interface Props {
  size?: number;
}

export default function BrandLogo({ size = 40 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="24" cy="24" r="22" fill="var(--brand-bg, #1f2937)" stroke="var(--border)" strokeWidth="1.5" />
      <path
        d="M24 12L26.8 20.2L35 23L26.8 25.8L24 34L21.2 25.8L13 23L21.2 20.2L24 12Z"
        fill="var(--accent)"
      />
      <circle cx="33.5" cy="14.5" r="2.2" fill="var(--accent2)" />
    </svg>
  );
}
