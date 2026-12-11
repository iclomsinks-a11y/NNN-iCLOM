'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { callEdgeFunction, getSupabaseClient } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { useTheme } from '@/contexts/ThemeContext';
import { IclomLogo } from '@/components/IclomLogo';
import {
  TurnstileWidget,
  type TurnstileStatus,
} from '@/components/TurnstileWidget';
import type { LangCode } from '@/types/database';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

interface OnboardingStatus {
  ok: boolean;
  owner_initialized: boolean;
  owner_email_hint: string | null;
  invite: {
    email: string;
    full_name: string;
    company: string;
    role: string;
    status: string;
    expires_at: string;
  } | null;
}

type LoginMode =
  | 'signin'
  | 'invite'
  | 'owner_bootstrap'
  | 'forgot_request'
  | 'forgot_confirm';

function LoginInner() {
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get('invite') ?? '';
  const inviteEmailParam = searchParams.get('email') ?? '';
  const resetTokenParam = searchParams.get('reset_token') ?? '';

  const router = useRouter();
  const { session, refreshProfile } = useAuth();
  const { lang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();

  const [statusLoading, setStatusLoading] = useState(!resetTokenParam);
  const [onboarding, setOnboarding] = useState<OnboardingStatus | null>(null);
  const [mode, setMode] = useState<LoginMode>(
    resetTokenParam ? 'forgot_confirm' : 'signin'
  );

  const [email, setEmail] = useState(inviteEmailParam);
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [prefLang, setPrefLang] = useState<LangCode>(lang);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaStatus, setCaptchaStatus] =
    useState<TurnstileStatus>('verifying');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [showHumanToast, setShowHumanToast] = useState(
    Boolean(TURNSTILE_SITE_KEY)
  );

  useEffect(() => {
    setPrefLang(lang);
  }, [lang]);

  useEffect(() => {
    if (session) {
      router.replace('/');
    }
  }, [session, router]);

  useEffect(() => {
    if (resetTokenParam) {
      setMode('forgot_confirm');
      if (inviteEmailParam) {
        setEmail(inviteEmailParam);
      }
      setStatusLoading(false);
      return;
    }

    callEdgeFunction<OnboardingStatus>(
      'auth-onboarding',
      { action: 'check_status', invite_token: inviteToken || undefined },
      false
    )
      .then((res) => {
        setOnboarding(res);
        if (inviteToken && res.invite && res.invite.status === 'pending') {
          setMode('invite');
          setEmail(res.invite.email);
          setFullName(res.invite.full_name);
        } else if (!res.owner_initialized && res.owner_email_hint && !inviteToken) {
          setMode('owner_bootstrap');
          setEmail(res.owner_email_hint);
          setFullName('Juan Antonio Abelló Jiménez');
        } else {
          setMode('signin');
        }
      })
      .catch(() => {
        setMode('signin');
      })
      .finally(() => setStatusLoading(false));
  }, [inviteToken, inviteEmailParam, resetTokenParam]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) {
      setShowHumanToast(false);
      return;
    }
    if (captchaStatus === 'verifying' || captchaStatus === 'expired') {
      setShowHumanToast(true);
      return;
    }
    if (captchaStatus === 'verified') {
      setShowHumanToast(true);
      const timer = window.setTimeout(() => {
        setShowHumanToast(false);
      }, 2500);
      return () => window.clearTimeout(timer);
    }
  }, [captchaStatus]);

  const handleCaptchaStatus = useCallback((next: TurnstileStatus) => {
    setCaptchaStatus(next);
  }, []);

  const bumpCaptcha = () => {
    setCaptchaToken(null);
    setCaptchaStatus('verifying');
    setCaptchaResetKey((k) => k + 1);
  };

  const passwordsDoNotMatch =
    mode === 'forgot_confirm' &&
    confirmPassword.length > 0 &&
    newPassword !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError(t.login.humanRequired);
      setShowHumanToast(true);
      return;
    }

    if (mode === 'forgot_confirm') {
      if (newPassword.length < 8) {
        setError('La nueva contraseña debe tener al menos 8 caracteres.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError(t.login.passwordsMismatch);
        return;
      }
    }

    setSubmitting(true);

    try {
      const supabase = getSupabaseClient();
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === 'forgot_request') {
        await callEdgeFunction(
          'auth-onboarding',
          {
            action: 'request_password_reset',
            email: normalizedEmail,
            captcha_token: captchaToken,
          },
          false
        );
        setInfoMessage(t.login.resetCodeSentInfo);
        setMode('forgot_confirm');
        bumpCaptcha();
        return;
      }

      if (mode === 'forgot_confirm') {
        await callEdgeFunction(
          'auth-onboarding',
          {
            action: 'confirm_password_reset',
            email: normalizedEmail,
            code: resetCode.replace(/\s+/g, ''),
            reset_token: resetTokenParam || undefined,
            new_password: newPassword,
            confirm_password: confirmPassword,
          },
          false
        );

        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: newPassword,
          options: captchaToken ? { captchaToken } : undefined,
        });

        if (signInErr) {
          setPassword('');
          setNewPassword('');
          setConfirmPassword('');
          setResetCode('');
          setInfoMessage(t.login.passwordUpdatedSuccess);
          setMode('signin');
          bumpCaptcha();
          return;
        }

        await refreshProfile();
        router.replace('/');
        return;
      }

      if (mode === 'owner_bootstrap' || mode === 'invite') {
        await callEdgeFunction(
          'auth-onboarding',
          {
            action: 'register_with_invite',
            mode,
            invite_token: inviteToken || undefined,
            email: normalizedEmail,
            password,
            full_name: fullName.trim(),
            preferred_language: prefLang,
          },
          false
        );
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
        options: captchaToken ? { captchaToken } : undefined,
      });

      if (signInErr) {
        throw new Error(signInErr.message);
      }

      await refreshProfile();
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de autenticación');
      bumpCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const headingTitle =
    mode === 'owner_bootstrap'
      ? t.login.ownerInitTitle
      : mode === 'invite'
      ? t.login.inviteTitle
      : mode === 'forgot_request' || mode === 'forgot_confirm'
      ? t.login.forgotTitle
      : t.login.title;

  const headingSubtitle =
    mode === 'owner_bootstrap'
      ? t.login.ownerInitDesc
      : mode === 'invite' && onboarding?.invite
      ? `${t.login.inviteDesc} ${onboarding.invite.role.toUpperCase()}`
      : mode === 'forgot_request' || mode === 'forgot_confirm'
      ? t.login.forgotDesc
      : t.login.subtitle;

  const submitLabel =
    mode === 'signin'
      ? t.login.signInBtn
      : mode === 'forgot_request'
      ? t.login.sendResetCodeBtn
      : mode === 'forgot_confirm'
      ? t.login.saveNewPasswordBtn
      : t.login.activateBtn;

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f5f7] dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-[#f5f5f7]">
      {/* Live Human Verification Floating Toast (Turnstile Security) */}
      {showHumanToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[72px] left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border border-black/10 dark:border-white/15 shadow-lg flex items-center gap-2.5 max-w-[92vw] animate-appear"
        >
          {captchaStatus === 'verified' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : (
            <div className="relative flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              <Loader2 className="w-6 h-6 text-blue-500/40 animate-spin absolute" />
            </div>
          )}
          <span className="text-xs font-medium whitespace-nowrap truncate">
            {captchaStatus === 'verified'
              ? t.login.humanVerified
              : captchaStatus === 'expired'
              ? t.login.humanExpired
              : t.login.humanVerifying}
          </span>
        </div>
      )}

      <header className="relative h-16 sm:h-[72px] px-6 flex items-center justify-between">
        <div className="hidden sm:flex items-center gap-2.5">
          <span className="font-semibold text-sm tracking-tight">{t.brand}</span>
        </div>
        <div className="sm:hidden" />

        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <IclomLogo size="xl" />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full bg-black/5 dark:bg-white/10 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="apple-card w-full max-w-md rounded-3xl p-7 sm:p-9 animate-appear">
          {statusLoading ? (
            <div className="py-10 flex flex-col items-center gap-3 text-neutral-600 dark:text-neutral-200">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-xs">{t.loading}</span>
            </div>
          ) : (
            <>
              <IclomLogo size="lg" className="mb-5" />

              <h1 className="text-2xl font-semibold tracking-tight">
                {headingTitle}
              </h1>
              <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-1.5 leading-relaxed">
                {headingSubtitle}
              </p>

              {inviteToken &&
                (!onboarding?.invite || onboarding.invite.status !== 'pending') && (
                  <div className="mt-4 p-3 rounded-2xl bg-amber-500/12 border border-amber-500/25 text-xs text-amber-600 dark:text-amber-400">
                    {t.login.invalidInvite}
                  </div>
                )}

              {infoMessage && (
                <div className="mt-4 p-3 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-600 dark:text-emerald-400">
                  {infoMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {(mode === 'owner_bootstrap' || mode === 'invite') && (
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                      {t.login.fullName}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                    {t.login.email}
                  </label>
                  <input
                    type="email"
                    required
                    readOnly={
                      mode === 'owner_bootstrap' ||
                      mode === 'invite' ||
                      (mode === 'forgot_confirm' && Boolean(resetTokenParam))
                    }
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@iclom.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500 read-only:opacity-75"
                  />
                </div>

                {(mode === 'signin' ||
                  mode === 'invite' ||
                  mode === 'owner_bootstrap') && (
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                      {t.login.password}
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label="Mostrar u ocultar contraseña"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {mode === 'signin' && (
                      <div className="mt-1.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setInfoMessage(null);
                            setMode('forgot_request');
                          }}
                          className="text-xs text-blue-500 hover:underline cursor-pointer"
                        >
                          {t.login.forgotPasswordLink}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {mode === 'forgot_confirm' && (
                  <>
                    {!resetTokenParam && (
                      <div>
                        <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                          {t.login.resetCodeLabel}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={12}
                          value={resetCode}
                          onChange={(e) => setResetCode(e.target.value)}
                          placeholder="123456"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm font-mono tracking-widest outline-none focus:border-blue-500"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                        {t.login.newPasswordLabel}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label="Mostrar u ocultar contraseña"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                        {t.login.confirmPasswordLabel}
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
                      />
                      {passwordsDoNotMatch && (
                        <p className="mt-1 text-xs text-red-500">
                          {t.login.passwordsMismatch}
                        </p>
                      )}
                    </div>

                    {!resetTokenParam && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setInfoMessage(null);
                            setMode('forgot_request');
                          }}
                          className="text-xs text-blue-500 hover:underline cursor-pointer"
                        >
                          {t.login.resendCodeBtn}
                        </button>
                      </div>
                    )}
                  </>
                )}

                {(mode === 'owner_bootstrap' || mode === 'invite') && (
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                      {t.login.preferredLang}
                    </label>
                    <select
                      value={prefLang}
                      onChange={(e) => setPrefLang(e.target.value as LangCode)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-sm outline-none"
                    >
                      <option value="es">Español</option>
                      <option value="en">English</option>
                      <option value="zh">简体中文</option>
                    </select>
                  </div>
                )}

                {/* Cloudflare Turnstile Managed Widget */}
                <TurnstileWidget
                  sitekey={TURNSTILE_SITE_KEY}
                  theme={theme}
                  lang={lang}
                  resetKey={captchaResetKey}
                  onToken={setCaptchaToken}
                  onStatusChange={handleCaptchaStatus}
                />

                {error && (
                  <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/20 text-xs text-red-500">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    (Boolean(TURNSTILE_SITE_KEY) && !captchaToken) ||
                    passwordsDoNotMatch
                  }
                  className="w-full py-3 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitLabel}</span>
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-black/8 dark:border-white/10 text-center">
                {mode !== 'signin' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setInfoMessage(null);
                      setMode('signin');
                      if (resetTokenParam) {
                        router.replace('/login');
                      }
                    }}
                    className="text-xs text-blue-500 hover:underline cursor-pointer"
                  >
                    {t.login.backToSignIn}
                  </button>
                ) : (
                  <p className="text-[13px] text-neutral-600 dark:text-neutral-200">
                    {t.login.noPublicSignup}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1c1c1e]" />}>
      <LoginInner />
    </Suspense>
  );
}
