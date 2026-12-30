'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ClipboardCheck,
  FileText,
  GitBranch,
  MessageSquare,
  Scale,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { NdaGateBanner } from '@/components/NdaGateBanner';
import { VaultSchemaModal } from '@/components/VaultSchemaModal';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { PinnedAgreement } from '@/types/database';

export default function DashboardPage() {
  const { profile, hasRdAccess } = useAuth();
  const { lang, t } = useI18n();
  const [agreements, setAgreements] = useState<PinnedAgreement[]>([]);
  const [showSchema, setShowSchema] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    supabase
      .from('pinned_agreements')
      .select('*')
      .order('pinned_at', { ascending: false })
      .limit(4)
      .then(({ data }) => {
        setAgreements((data as PinnedAgreement[]) ?? []);
      });
  }, []);

  if (!profile) {
    return <AppShell>{null}</AppShell>;
  }

  const ndaSigned = profile.role === 'owner' || profile.nda_accepted;

  const modules = [
    {
      href: '/chat',
      title: t.nav.chat,
      desc: t.chat.subtitle,
      icon: MessageSquare,
      rimClass: 'vault-rim-sky',
      iconClass: 'text-sky-600 dark:text-sky-300',
      visible: true,
    },
    {
      href: '/negotiation-board',
      title: 'Tablero de Términos',
      desc: 'Matriz de cláusulas (Patente, Royalties, Salario, Territorialidad) con sello SHA-256 bilateral.',
      icon: ClipboardCheck,
      rimClass: 'vault-rim-green',
      iconClass: 'text-emerald-600 dark:text-emerald-300',
      visible: true,
    },
    {
      href: '/vault/negotiation',
      title: t.vault.negotiation.title,
      desc: t.vault.negotiation.desc,
      icon: FileText,
      rimClass: 'vault-rim-gold-glow',
      iconClass: 'text-[#9E7823] dark:text-[#E8C674]',
      visible: true,
    },
    {
      href: '/vault/legal',
      title: t.vault.legal.title,
      desc: t.vault.legal.desc,
      icon: Scale,
      rimClass: 'vault-rim-white',
      iconClass: 'text-neutral-900 dark:text-white',
      visible: true,
    },
    {
      href: '/vault/engineering',
      title: t.vault.engineering.title,
      desc: t.vault.engineering.desc,
      icon: Wrench,
      rimClass: 'vault-rim-silver',
      iconClass: 'text-slate-600 dark:text-slate-300',
      visible: true,
    },
    {
      href: '/vault/rd',
      title: t.vault.rd.title,
      desc: t.vault.rd.desc,
      icon: Sparkles,
      rimClass: 'vault-rim-purple-glow',
      iconClass: 'text-purple-600 dark:text-purple-300',
      visible: hasRdAccess,
    },
  ].filter((m) => m.visible);

  return (
    <AppShell>
      {!ndaSigned && <NdaGateBanner />}

      <section className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.14em] text-neutral-600 dark:text-neutral-200 font-semibold">
            {t.dashboard.welcome}, {profile.full_name}
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
            {t.dashboard.executiveTitle}
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-200 mt-1.5 max-w-2xl">
            {t.dashboard.executiveDesc}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSchema(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer self-start sm:self-end whitespace-nowrap shrink-0"
        >
          <GitBranch className="w-4 h-4" />
          <span>Esquema</span>
        </button>
      </section>

      {/* Status strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="apple-card rounded-2xl p-5">
          <div className="text-xs text-neutral-600 dark:text-neutral-200">{t.dashboard.statusCardNda}</div>
          <div className="mt-2 flex items-center gap-2 text-base font-semibold">
            <ShieldCheck className={`w-5 h-5 ${ndaSigned ? 'text-emerald-500' : 'text-amber-500'}`} />
            <span>{ndaSigned ? t.ndaBanner.signedBadge : t.ndaBanner.pendingBadge}</span>
          </div>
        </div>
        <div className="apple-card rounded-2xl p-5">
          <div className="text-xs text-neutral-600 dark:text-neutral-200">{t.dashboard.statusCardRole}</div>
          <div className="mt-2 text-base font-semibold">{t.roles[profile.role]}</div>
        </div>
        <div className="apple-card rounded-2xl p-5">
          <div className="text-xs text-neutral-600 dark:text-neutral-200">{t.dashboard.statusCardChat}</div>
          <div className="mt-2 text-base font-semibold">Gemini 3.8 Flash + TTS</div>
        </div>
      </section>

      {/* Modules grid */}
      <section className="mb-8">
        <h2 className="text-base font-semibold tracking-tight mb-4">{t.dashboard.quickAccess}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className={`apple-card ${mod.rimClass} rounded-3xl p-6 group hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between`}
              >
                <div>
                  <div className="w-10 h-10 rounded-2xl bg-black/6 dark:bg-white/10 flex items-center justify-center mb-4">
                    <Icon className={`w-5 h-5 ${mod.iconClass}`} />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight">{mod.title}</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-1.5 leading-relaxed">
                    {mod.desc}
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-500">
                  <span>{t.dashboard.openModule}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Latest immutable agreements */}
      <section>
        <h2 className="text-base font-semibold tracking-tight mb-4">{t.dashboard.latestAgreements}</h2>
        <div className="apple-card rounded-3xl p-6">
          {agreements.length === 0 ? (
            <p className="text-xs text-neutral-600 dark:text-neutral-200">{t.dashboard.noAgreements}</p>
          ) : (
            <div className="divide-y divide-black/6 dark:divide-white/8">
              {agreements.map((ag) => (
                <div key={ag.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/12 text-blue-500 text-[12px] font-semibold">
                        ACTA-{String(ag.agreement_number).padStart(3, '0')}
                      </span>
                      <span className="text-[13px] text-neutral-600 dark:text-neutral-200">
                        {new Date(ag.pinned_at).toLocaleString(
                          lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES'
                        )}
                      </span>
                    </div>
                    <p className="text-sm font-medium mt-1 line-clamp-2">
                      {lang === 'zh' ? ag.snapshot_translated : ag.snapshot_original}
                    </p>
                  </div>
                  <code className="text-[12px] text-neutral-600 dark:text-neutral-300 font-mono shrink-0">
                    {ag.content_sha256.slice(0, 12)}…
                  </code>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      {showSchema && (
        <VaultSchemaModal
          role={profile.role}
          hasRdAccess={hasRdAccess}
          onClose={() => setShowSchema(false)}
        />
      )}
    </AppShell>
  );
}
