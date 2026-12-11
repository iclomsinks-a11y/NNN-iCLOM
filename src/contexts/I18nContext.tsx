'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { tDict } from '@/lib/i18n';
import type { LangCode } from '@/types/database';

interface I18nContextValue {
  lang: LangCode;
  t: ReturnType<typeof tDict>;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function detectDeviceLanguage(): LangCode {
  if (typeof navigator === 'undefined') return 'es';
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

  for (const raw of candidates) {
    const code = String(raw || '').toLowerCase();
    if (code.startsWith('zh')) return 'zh';
    if (code.startsWith('es')) return 'es';
    if (code.startsWith('en')) return 'en';
  }
  return 'en';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<LangCode>('es');

  useEffect(() => {
    const sync = () => {
      const detected = detectDeviceLanguage();
      setLang(detected);
      document.documentElement.lang = detected === 'zh' ? 'zh-CN' : detected;
    };

    sync();
    window.addEventListener('languagechange', sync);
    return () => window.removeEventListener('languagechange', sync);
  }, []);

  return (
    <I18nContext.Provider value={{ lang, t: tDict(lang) }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
