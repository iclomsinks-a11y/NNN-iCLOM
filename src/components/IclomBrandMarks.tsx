'use client';

import React from 'react';

interface IclomMarkProps {
  className?: string;
}

const OFFICIAL_METALLIC_WORDMARK_SRC =
  '/assets/aistudio/Screenshot_20261230_141729_ccc81250.jpg';

const OFFICIAL_HUIDER_METALLIC_SRC = '/assets/huider_metallic_logo.jpg';

/**
 * Pure vector "i" mark of iCLOM matching /public/icons/icon.svg geometry
 * with tight bounds for optical centering on pure black backgrounds.
 */
export function IclomIMark({ className = 'w-24 sm:w-28 md:w-32 h-auto' }: IclomMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="70 168 365 191"
      fill="none"
      role="img"
      aria-label="iCLOM"
      className={`select-none ${className}`}
    >
      <rect x="70" y="170" width="44" height="36" fill="currentColor" />
      <path
        d="M70 218h44v34c0 39 24 62 64 62h257v43H175c-66 0-105-39-105-103v-36z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Brushed-steel / titanium metallic HUIDER emblem matching the iCLOM metallic chrome aesthetic
 * seamlessly blended onto pure #000000 black.
 */
export function HuiderMetallicLogo({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden select-none ${
        compact
          ? 'w-[96px] sm:w-[116px] aspect-[16/9]'
          : 'w-[148px] sm:w-[215px] md:w-[255px] aspect-[16/9]'
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={OFFICIAL_HUIDER_METALLIC_SRC}
        alt="HUIDER"
        loading="eager"
        decoding="sync"
        draggable={false}
        className="w-full h-full object-contain pointer-events-none"
      />
    </div>
  );
}

/**
 * Official metallic full iCLOM wordmark cropped cleanly to the logo band.
 */
export function IclomFullLockup({
  animateSequence = false,
  compact = false,
  className = '',
}: {
  animateSequence?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={`inline-flex flex-col items-end text-right select-none ${className}`}>
      {/* Tight bottom crop around the official brushed-metallic iCLOM wordmark */}
      <div
        className={`relative overflow-hidden ${
          compact
            ? 'w-[120px] sm:w-[144px] aspect-[10/1.25]'
            : 'w-[142px] sm:w-[205px] md:w-[245px] aspect-[10/1.25]'
        } ${animateSequence ? 'animate-iclom-step-2' : ''}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={OFFICIAL_METALLIC_WORDMARK_SRC}
          alt="iCLOM"
          loading="eager"
          decoding="sync"
          draggable={false}
          className="w-full h-full object-cover object-bottom pointer-events-none"
        />
      </div>
    </div>
  );
}

/**
 * Dual partner metallic lockup: HUIDER metallic + brushed divider + iCLOM metallic wordmark
 * optically baseline-aligned side by side for the launch screen upper third.
 */
export function DualMetallicPartnerLogos({ className = '' }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center justify-center gap-4 sm:gap-7 md:gap-9 select-none ${className}`}
    >
      <div className="animate-huider-logo">
        <HuiderMetallicLogo />
      </div>

      <div
        aria-hidden="true"
        className="animate-iclom-divider h-9 sm:h-12 md:h-14 w-px bg-gradient-to-b from-transparent via-zinc-300/45 to-transparent shrink-0"
      />

      <div className="pt-3 sm:pt-4 md:pt-5 animate-iclom-partner-logo">
        <IclomFullLockup />
      </div>
    </div>
  );
}

/**
 * Compact dual-partner header lockup displaying both HUIDER and iCLOM metallic logos.
 * - variant="obsidian": blends directly into pure black headers
 * - variant="adaptive": framed in a sleek obsidian badge so metallic black logos stay crisp in light & dark modes
 */
export function HeaderPartnerLogos({
  variant = 'adaptive',
  size = 'md',
  isSyncing = false,
  className = '',
}: {
  variant?: 'obsidian' | 'adaptive';
  size?: 'sm' | 'md' | 'xl';
  isSyncing?: boolean;
  className?: string;
}) {
  const isSmall = size === 'sm';
  const isXl = size === 'xl';
  const containerClasses =
    variant === 'adaptive'
      ? isXl
        ? 'bg-black rounded-full px-4 sm:px-6 py-1.5 sm:py-2 border border-black/15 dark:border-white/14 shadow-sm max-w-full relative overflow-hidden'
        : 'bg-black rounded-full px-3 sm:px-3.5 py-1 border border-black/15 dark:border-white/14 shadow-sm relative overflow-hidden'
      : 'max-w-full relative overflow-hidden';

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none ${
        isXl
          ? 'gap-3.5 sm:gap-6'
          : isSmall
            ? 'gap-2 sm:gap-2.5'
            : 'gap-2.5 sm:gap-3.5'
      } ${containerClasses} ${className}`}
    >
      {/* HUIDER metallic mark */}
      <div
        className={`relative overflow-hidden shrink-0 ${
          isXl
            ? 'w-[110px] sm:w-[148px] aspect-[16/9]'
            : isSmall
              ? 'w-[50px] sm:w-[62px] aspect-[16/9]'
              : 'w-[58px] sm:w-[74px] aspect-[16/9]'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={OFFICIAL_HUIDER_METALLIC_SRC}
          alt="HUIDER"
          loading="eager"
          decoding="sync"
          draggable={false}
          className="w-full h-full object-contain pointer-events-none"
        />
      </div>

      <div
        aria-hidden="true"
        className={`${
          isXl
            ? 'h-9 sm:h-12'
            : isSmall
              ? 'h-4 sm:h-5'
              : 'h-5 sm:h-6'
        } w-px bg-gradient-to-b from-transparent via-zinc-300/45 to-transparent shrink-0`}
      />

      {/* iCLOM metallic wordmark */}
      <div className="inline-flex flex-col items-end justify-center shrink-0 pt-0.5">
        <div
          className={`relative overflow-hidden shrink-0 ${
            isXl
              ? 'w-[130px] sm:w-[176px] aspect-[10/1.25]'
              : isSmall
                ? 'w-[58px] sm:w-[72px] aspect-[10/1.25]'
                : 'w-[68px] sm:w-[88px] aspect-[10/1.25]'
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={OFFICIAL_METALLIC_WORDMARK_SRC}
            alt="iCLOM"
            loading="eager"
            decoding="sync"
            draggable={false}
            className="w-full h-full object-cover object-bottom pointer-events-none"
          />
        </div>
      </div>

      {/* Turquoise vertical light sweep with glow moving left to right when isSyncing is active */}
      {isSyncing && (
        <div
          aria-hidden="true"
          className="absolute inset-y-0 w-8 pointer-events-none animate-turquoise-sweep z-10 bg-gradient-to-r from-transparent via-[rgba(45,212,191,0.65)] to-transparent shadow-[0_0_16px_rgba(45,212,191,0.8)]"
        />
      )}
    </div>
  );
}

