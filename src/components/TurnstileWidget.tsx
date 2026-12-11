'use client';

import React, { useEffect, useRef } from 'react';
import type { LangCode } from '@/types/database';

export type TurnstileStatus = 'verifying' | 'verified' | 'expired' | 'error';

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      language?: string;
      appearance?: 'always' | 'execute' | 'interaction-only';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Error cargando Turnstile')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Error cargando Turnstile'));
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

interface TurnstileWidgetProps {
  sitekey: string;
  theme: 'dark' | 'light';
  lang: LangCode;
  resetKey: number;
  onToken: (token: string | null) => void;
  onStatusChange: (status: TurnstileStatus) => void;
}

export function TurnstileWidget({
  sitekey,
  theme,
  lang,
  resetKey,
  onToken,
  onStatusChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const onStatusRef = useRef(onStatusChange);

  onTokenRef.current = onToken;
  onStatusRef.current = onStatusChange;

  useEffect(() => {
    if (!sitekey) return;
    let cancelled = false;

    onTokenRef.current(null);
    onStatusRef.current('verifying');

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup errors
          }
          widgetIdRef.current = null;
        }
        containerRef.current.innerHTML = '';

        const tsLang = lang === 'zh' ? 'zh-cn' : lang === 'en' ? 'en' : 'es';
        const widgetId = window.turnstile.render(containerRef.current, {
          sitekey,
          theme,
          language: tsLang,
          appearance: 'always',
          callback: (token: string) => {
            if (cancelled) return;
            onTokenRef.current(token);
            onStatusRef.current('verified');
          },
          'expired-callback': () => {
            if (cancelled) return;
            onTokenRef.current(null);
            onStatusRef.current('expired');
            if (widgetIdRef.current && window.turnstile) {
              try {
                window.turnstile.reset(widgetIdRef.current);
              } catch {
                // Ignore reset error
              }
            }
          },
          'error-callback': () => {
            if (cancelled) return;
            onTokenRef.current(null);
            onStatusRef.current('error');
          },
        });
        widgetIdRef.current = widgetId;
      })
      .catch(() => {
        if (cancelled) return;
        onTokenRef.current(null);
        onStatusRef.current('error');
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore unmount cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [sitekey, theme, lang, resetKey]);

  if (!sitekey) return null;

  return (
    <div className="flex justify-center min-h-[66px]">
      <div ref={containerRef} />
    </div>
  );
}
