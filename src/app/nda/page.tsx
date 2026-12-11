'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SignaturePad } from '@/components/SignaturePad';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { NNN_AGREEMENT_TEXT } from '@/lib/i18n';
import { getSupabaseClient } from '@/lib/supabase';
import type { NdaAcceptance } from '@/types/database';

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default function NdaPage() {
  const { profile, refreshProfile } = useAuth();
  const { t } = useI18n();

  const [existing, setExisting] = useState<NdaAcceptance | null>(null);
  const [signerName, setSignerName] = useState('');
  const [signerCompany, setSignerCompany] = useState('');
  const [signerDoc, setSignerDoc] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setSignerName(profile.full_name);
    setSignerCompany(profile.company);

    const supabase = getSupabaseClient();
    supabase
      .from('nda_acceptances')
      .select('*')
      .eq('user_id', profile.id)
      .order('signed_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setExisting(data as NdaAcceptance);
      });
  }, [profile]);

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!signatureDataUrl) {
      setError('Dibuja tu firma digital en el recuadro.');
      return;
    }
    if (!accepted) {
      setError('Debes aceptar las cláusulas bilingües.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payloadText = [
        NNN_AGREEMENT_TEXT.version,
        profile.id,
        signerName.trim(),
        signerCompany.trim(),
        signerDoc.trim(),
        ...NNN_AGREEMENT_TEXT.es,
        ...NNN_AGREEMENT_TEXT.zh,
      ].join('|');

      const hash = await sha256Hex(payloadText);
      const supabase = getSupabaseClient();
      const { data, error: insErr } = await supabase
        .from('nda_acceptances')
        .insert({
          user_id: profile.id,
          nda_version: NNN_AGREEMENT_TEXT.version,
          signer_full_name: signerName.trim(),
          signer_company: signerCompany.trim(),
          signer_id_document: signerDoc.trim(),
          signature_data_url: signatureDataUrl,
          agreement_hash: hash,
          language_signed: 'dual',
          user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        })
        .select('*')
        .single();

      if (insErr) throw new Error(insErr.message);

      setExisting(data as NdaAcceptance);
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error registrando firma NNN');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.ndaPage.title}</h1>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-200 mt-1">
            {t.ndaPage.subtitle}
          </p>
        </div>

        {(existing || profile?.role === 'owner') && (
          <div className="apple-card rounded-3xl p-6 border-emerald-500/30 bg-emerald-500/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold">{t.ndaPage.alreadySigned}</div>
                {existing && (
                  <div className="text-xs text-neutral-600 dark:text-neutral-200 mt-1 space-y-0.5">
                    <div>
                      {existing.signer_full_name} · {existing.signer_company} · {existing.nda_version}
                    </div>
                    <div className="font-mono text-[13px]">
                      {t.ndaPage.hashLabel}: {existing.agreement_hash}
                    </div>
                  </div>
                )}
              </div>
            </div>
            {existing?.signature_data_url && (
              <img
                src={existing.signature_data_url}
                alt="Firma digital"
                className="h-14 rounded-xl bg-white p-1.5 border border-black/10"
              />
            )}
          </div>
        )}

        {/* Multi-language clauses */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="apple-card rounded-3xl p-6 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-200">
              Español · {NNN_AGREEMENT_TEXT.version}
            </div>
            {NNN_AGREEMENT_TEXT.es.map((clause, i) => (
              <p key={i} className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-200">
                {clause}
              </p>
            ))}
          </div>
          <div className="apple-card rounded-3xl p-6 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-200">
              English · {NNN_AGREEMENT_TEXT.version}
            </div>
            {NNN_AGREEMENT_TEXT.en.map((clause, i) => (
              <p key={i} className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-200">
                {clause}
              </p>
            ))}
          </div>
          <div className="apple-card rounded-3xl p-6 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-200">
              简体中文 · {NNN_AGREEMENT_TEXT.version}
            </div>
            {NNN_AGREEMENT_TEXT.zh.map((clause, i) => (
              <p key={i} className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-200">
                {clause}
              </p>
            ))}
          </div>
        </div>

        {!existing && profile?.role !== 'owner' && (
          <form onSubmit={handleSign} className="apple-card rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                  {t.ndaPage.signerName}
                </label>
                <input
                  type="text"
                  required
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                  {t.ndaPage.signerCompany}
                </label>
                <input
                  type="text"
                  required
                  value={signerCompany}
                  onChange={(e) => setSignerCompany(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                  {t.ndaPage.signerDoc}
                </label>
                <input
                  type="text"
                  required
                  value={signerDoc}
                  onChange={(e) => setSignerDoc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
                />
              </div>
            </div>

            <SignaturePad onChange={setSignatureDataUrl} />

            <label className="flex items-start gap-2.5 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 rounded"
              />
              <span>{t.ndaPage.acceptCheckbox}</span>
            </label>

            {error && (
              <div className="text-xs text-red-500 bg-red-500/10 px-3 py-2 rounded-xl">{error}</div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>{t.ndaPage.submitSign}</span>
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
