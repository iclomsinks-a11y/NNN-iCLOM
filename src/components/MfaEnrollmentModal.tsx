'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, X } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface MfaEnrollmentModalProps {
  onClose: () => void;
  onEnrolled: () => void;
}

export function MfaEnrollmentModal({ onClose, onEnrolled }: MfaEnrollmentModalProps) {
  const [loading, setLoading] = useState(true);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrSvgDataUri, setQrSvgDataUri] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function enrollTotp() {
      if (!isSupabaseConfigured) {
        setLoading(false);
        setError(
          'Conecta Supabase Auth en Secrets para generar tu factor TOTP real (supabase.auth.mfa.enroll).'
        );
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const supabase = getSupabaseClient();
        const { data, error: enrollErr } = await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: 'iCLOM Executive TOTP',
        });

        if (!active) return;

        if (enrollErr || !data) {
          setError(enrollErr?.message || 'No se pudo iniciar el registro TOTP (MFA).');
          return;
        }

        setFactorId(data.id);
        setQrSvgDataUri(data.totp.qr_code);
        setSecret(data.totp.secret);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Error iniciando MFA TOTP');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    enrollTotp();
    return () => {
      active = false;
    };
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId || totpCode.trim().length !== 6) {
      setError('Introduce el código de 6 dígitos generado por tu app autenticadora.');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: totpCode.trim(),
      });

      if (verifyErr) {
        setError(verifyErr.message);
        return;
      }

      setVerified(true);
      onEnrolled();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error verificando código TOTP');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="apple-card w-full max-w-md rounded-3xl p-6 animate-modal space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-500" />
            <h3 className="text-base font-semibold">Autenticación 2FA Obligatoria (TOTP)</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
          Los roles directivos (<span className="font-semibold">Owner</span> y{' '}
          <span className="font-semibold">Partner</span>) requieren sesión verificada nivel{' '}
          <span className="font-mono font-semibold">AAL2</span> y JWT de vida máxima de 15 minutos.
        </p>

        {loading ? (
          <div className="py-8 flex flex-col items-center gap-2 text-xs text-neutral-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            <span>Generando secreto criptográfico TOTP...</span>
          </div>
        ) : verified ? (
          <div className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              Doble factor TOTP activado (Sesión AAL2)
            </div>
            <button
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              Continuar
            </button>
          </div>
        ) : (
          <>
            {qrSvgDataUri && (
              <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-white text-neutral-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrSvgDataUri} alt="Código QR TOTP" className="w-44 h-44" />
                {secret && (
                  <div className="w-full text-center">
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                      Clave manual (Google Authenticator / 1Password / Authy)
                    </div>
                    <code className="text-xs font-mono bg-neutral-100 px-2.5 py-1 rounded select-all break-all">
                      {secret}
                    </code>
                  </div>
                )}
              </div>
            )}

            {factorId && (
              <form onSubmit={handleVerify} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Código de verificación (6 dígitos)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm font-mono tracking-widest outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {verifying ? 'Verificando código TOTP...' : 'Confirmar y Activar MFA'}
                </button>
              </form>
            )}
          </>
        )}

        {error && (
          <div className="text-xs text-red-500 bg-red-500/10 px-3 py-2 rounded-xl">{error}</div>
        )}
      </div>
    </div>
  );
}
