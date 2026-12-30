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
        draggable={false}
        className="w-full h-full object-contain pointer-events-none"
      />
    </div>
  );
}

/**
 * Official metallic full iCLOM wordmark cropped cleanly to the logo band,
 * with metallic gold-gradient "BUSINESS" directly underneath aligned to the right.
 */
export function IclomFullLockup({
  showBusiness = true,
  animateSequence = false,
  compact = false,
  className = '',
}: {
  showBusiness?: boolean;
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
          draggable={false}
          className="w-full h-full object-cover object-bottom pointer-events-none"
        />
      </div>

      {showBusiness && (
        <div
          className={`w-full flex justify-end ${
            compact ? 'mt-1' : 'mt-2 sm:mt-2.5'
          } ${animateSequence ? 'animate-iclom-step-3' : ''}`}
        >
          <span
            aria-label="Business"
            className={`${
              compact
                ? 'tracking-[0.22em] text-[8px] sm:text-[9px]'
                : 'tracking-[0.24em] text-[9px] sm:text-[11px]'
            } inline-block pr-0 text-right font-semibold uppercase leading-none bg-gradient-to-r from-[#9E6E1B] via-[#F5DC8E] to-[#C69231] bg-clip-text text-transparent`}
          >
            BUSINESS
          </span>
        </div>
      )}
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
        <IclomFullLockup showBusiness={false} />
      </div>
    </div>
  );
}
