'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, ShieldAlert } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';

export function NdaGateBanner({ blocking = false }: { blocking?: boolean }) {
  const { t } = useI18n();

  if (blocking) {
    return (
      <div className="apple-card rounded-3xl p-8 sm:p-10 max-w-2xl mx-auto my-8 text-center animate-appear">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mb-5">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-semibold tracking-tight mb-2">{t.vault.ndaRequiredTitle}</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-200 leading-relaxed mb-6">
          {t.vault.ndaRequiredDesc}
        </p>
        <Link
          href="/nda"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          {t.ndaBanner.cta}
        </Link>
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-appear">
      <div className="flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-semibold">{t.ndaBanner.title}</div>
          <p className="text-xs text-neutral-700 dark:text-neutral-200 mt-0.5">{t.ndaBanner.desc}</p>
        </div>
      </div>
      <Link
        href="/nda"
        className="shrink-0 inline-flex items-center justify-center px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold"
      >
        {t.ndaBanner.cta}
      </Link>
    </div>
  );
}
