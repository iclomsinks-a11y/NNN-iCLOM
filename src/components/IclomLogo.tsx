'use client';

import React from 'react';
import Image from 'next/image';

interface IclomLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: { cls: 'h-[42px] w-[42px]', px: 42 },
  md: { cls: 'h-12 w-12', px: 48 },
  lg: { cls: 'h-[60px] w-[60px]', px: 60 },
  xl: { cls: 'h-20 w-20 sm:h-24 sm:w-24', px: 96 },
};

export function IclomLogo({ size = 'md', className = '' }: IclomLogoProps) {
  const cfg = SIZE_MAP[size];

  return (
    <Image
      src="/icons/iclom-i-mark.png"
      alt="iCLOM"
      width={cfg.px}
      height={cfg.px}
      priority
      className={`${cfg.cls} shrink-0 object-contain select-none dark:invert ${className}`}
    />
  );
}
