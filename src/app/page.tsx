'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  MessageSquare,
  Scale,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { DualMetallicPartnerLogos } from '@/components/IclomBrandMarks';
import { NdaGateBanner } from '@/components/NdaGateBanner';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { ENGINEERING_SECTIONS } from '@/data/engineeringSections';
import { CHAT_TOPIC_LABELS, getNextChatSlug } from '@/lib/chatTopics';
import type { ChatChannelSlug } from '@/types/database';

const MetallicGlobeIntro = dynamic(
  () => import('@/components/MetallicGlobeIntro').then((m) => m.MetallicGlobeIntro),
  { ssr: false }
);

const ChatWorkspace = dynamic(
  () => import('@/components/ChatWorkspace').then((m) => m.ChatWorkspace),
  { ssr: false }
);

interface SubmenuBranch {
  code?: string;
  label: string;
  href: string;
  chatSlug?: ChatChannelSlug;
  accent?: 'gold' | 'purple';
}

interface HomeModule {
  id: string;
  code: string;
  href: string;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  tileFillClass: string;
  rimClass: string;
  iconBoxClass: string;
  iconClass: string;
  titleClass: string;
  metaClass: string;
  isLightTile?: boolean;
  visible: boolean;
  submenu: SubmenuBranch[];
}

export default function DashboardPage() {
  const { profile, hasRdAccess } = useAuth();
  const { t } = useI18n();

  const [clientReady, setClientReady] = useState(false);
  const [introKey] = useState(0);
  const [showDeck, setShowDeck] = useState(false);
  const [slowDeckReveal, setSlowDeckReveal] = useState(false);
  const [introMounted, setIntroMounted] = useState(true);
  const [selectedModuleIdx, setSelectedModuleIdx] = useState<number | null>(null);
  const [activeChatSlug, setActiveChatSlug] = useState<ChatChannelSlug | null>(null);

  const [introLaunchTimeMs, setIntroLaunchTimeMs] = useState<number>(() =>
    typeof performance !== 'undefined' ? performance.now() : 0
  );

  const touchStartXRef = useRef<number | null>(null);
  const lastWheelNavRef = useRef<number>(0);
  const introDragStartRef = useRef<{ x: number; y: number; pointerType: string } | null>(null);
  const lastIntroPointerTypeRef = useRef<string>('mouse');
  const unmountTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setClientReady(true);
    void import('@/components/MetallicGlobeIntro');
  }, []);

  // Skip intro immediately when returning via ?deck=1 or ?module=<id>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('deck') === '1' || params.has('module')) {
      setShowDeck(true);
      setIntroMounted(false);
      setSlowDeckReveal(false);
    }
  }, []);

  // Close open submenu immediately when clicking the Home (casita) icon
  useEffect(() => {
    const onGoHome = () => {
      setShowDeck(true);
      setIntroMounted(false);
      setActiveChatSlug(null);
      setSelectedModuleIdx(null);
    };
    window.addEventListener('iclom:go-home', onGoHome);
    return () => window.removeEventListener('iclom:go-home', onGoHome);
  }, []);

  // Reset launch sequence whenever introKey increments (e.g., Repetir intro)
  useEffect(() => {
    if (introKey === 0) return;
    setIntroLaunchTimeMs(performance.now());
    setIntroMounted(true);
    setShowDeck(false);
    setSlowDeckReveal(false);
    introDragStartRef.current = null;
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    return () => {
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
      }
    };
  }, [introKey]);

  const handleGlobeComplete = useCallback(() => {
    setShowDeck((prev) => {
      if (prev) return prev;
      unmountTimerRef.current = window.setTimeout(() => {
        setIntroMounted(false);
      }, 1000);
      return true;
    });
  }, []);

  const handleSkipIntro = useCallback(() => {
    setShowDeck((prev) => {
      if (prev) return prev;
      setSlowDeckReveal(true);
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
      }
      unmountTimerRef.current = window.setTimeout(() => {
        setIntroMounted(false);
      }, 1950);
      return true;
    });
  }, []);

  const modules = useMemo<HomeModule[]>(() => {
    if (!profile) return [];
    const isOwner = profile.role === 'owner';

    const productSubmenu = (basePath: string): SubmenuBranch[] =>
      ENGINEERING_SECTIONS.map((sec) => ({
        code: sec.code,
        label: sec.shortLabel,
        href: `${basePath}#${sec.id}`,
        accent: sec.id === 'stone' ? 'gold' : undefined,
      }));

    return [
      {
        id: 'chat',
        code: '01',
        href: '/chat',
        title: t.nav.chat,
        desc: 'Canales de negociación, legal e ingeniería en tiempo real.',
        icon: MessageSquare,
        tileFillClass:
          'bg-gradient-to-br from-[#0e4463] via-[#0a2f46] to-[#061c2a] hover:from-[#125276] hover:via-[#0d3a56]',
        rimClass: 'vault-rim-sky',
        iconBoxClass: 'bg-sky-300/15 border-sky-300/25',
        iconClass: 'text-sky-200',
        titleClass: 'text-white',
        metaClass: 'text-sky-100/75',
        visible: true,
        submenu: [
          { label: 'Negociación', href: '/chat#negociacion', chatSlug: 'negociacion' as const },
          { label: 'Legal', href: '/chat#legal', chatSlug: 'legal' as const },
          { label: 'Ingeniería', href: '/chat#ingenieria', chatSlug: 'ingenieria' as const },
        ],
      },
      {
        id: 'board',
        code: '02',
        href: '/negotiation-board',
        title: 'Cláusulas',
        desc: 'Cláusulas bilaterales con sello SHA-256.',
        icon: ClipboardCheck,
        tileFillClass:
          'bg-gradient-to-br from-[#0d4a38] via-[#093427] to-[#051e17] hover:from-[#115a45] hover:via-[#0c4131]',
        rimClass: 'vault-rim-green',
        iconBoxClass: 'bg-emerald-300/15 border-emerald-300/25',
        iconClass: 'text-emerald-200',
        titleClass: 'text-white',
        metaClass: 'text-emerald-100/75',
        visible: true,
        submenu: [
          { code: '1', label: 'Patentes', href: '/negotiation-board#CL-PAT-01' },
          { code: '2', label: 'Royalties', href: '/negotiation-board#CL-ROY-01' },
          { code: '3', label: 'Dirección técnica y knowhow', href: '/negotiation-board#CL-SAL-01' },
          { code: '4', label: 'Ámbito, facultades y arbitraje', href: '/negotiation-board#CL-TER-01' },
        ],
      },
      {
        id: 'negotiation',
        code: '03',
        href: '/vault/negotiation',
        title: t.vault.negotiation.title,
        desc: 'Borradores, contrato dual ES/ZH y Dossier v2.1.',
        icon: FileText,
        tileFillClass:
          'bg-gradient-to-br from-[#5a4214] via-[#3e2d0d] to-[#211706] hover:from-[#6b4f18] hover:via-[#4a3610]',
        rimClass: 'vault-rim-gold-glow',
        iconBoxClass: 'bg-[#F5DC8E]/15 border-[#F5DC8E]/30',
        iconClass: 'text-[#F5DC8E]',
        titleClass: 'text-white',
        metaClass: 'text-[#F5DC8E]/80',
        visible: true,
        submenu: [
          { label: 'Borradores en Negociación', href: '/vault/negotiation' },
          { label: 'Contrato en Firme (Dual ES/ZH)', href: '/vault/negotiation' },
          ...(isOwner
            ? [
                {
                  label: 'Dossier Estratégico v2.1',
                  href: '/vault/negotiation/dossier',
                  accent: 'gold' as const,
                },
              ]
            : []),
        ],
      },
      {
        id: 'legal',
        code: '04',
        href: '/vault/legal',
        title: t.vault.legal.title,
        desc: 'Patentes, marcas y acuerdos NNN firmados por producto.',
        icon: Scale,
        tileFillClass:
          'bg-gradient-to-br from-[#ffffff] via-[#f3f4f6] to-[#dfe2e7] hover:from-[#ffffff] hover:to-[#e9ebef]',
        rimClass: 'vault-rim-white',
        iconBoxClass: 'bg-neutral-950/8 border-neutral-950/12',
        iconClass: 'text-neutral-950',
        titleClass: 'text-neutral-950',
        metaClass: 'text-neutral-600',
        isLightTile: true,
        visible: true,
        submenu: [
          { code: '00', label: 'Marco General', href: '/vault/legal#general' },
          ...productSubmenu('/vault/legal'),
        ],
      },
      {
        id: 'engineering',
        code: '05',
        href: '/vault/engineering',
        title: t.vault.engineering.title,
        desc: 'CAD 3D y planos desde V1.0 hasta Full Bath.',
        icon: Wrench,
        tileFillClass:
          'bg-gradient-to-br from-[#474e5c] via-[#313640] to-[#1d2026] hover:from-[#525a6a] hover:via-[#3a404c]',
        rimClass: 'vault-rim-silver',
        iconBoxClass: 'bg-slate-200/14 border-slate-200/24',
        iconClass: 'text-slate-100',
        titleClass: 'text-white',
        metaClass: 'text-slate-200/75',
        visible: true,
        submenu: productSubmenu('/vault/engineering'),
      },
      {
        id: 'rd',
        code: '06',
        href: '/vault/rd',
        title: t.vault.rd.title,
        desc: 'Innovación pre-patente y Hub de Ideas.',
        icon: Sparkles,
        tileFillClass:
          'bg-gradient-to-br from-[#46216e] via-[#31164d] to-[#1a0b2a] hover:from-[#532882] hover:via-[#3b1b5d]',
        rimClass: 'vault-rim-purple-glow',
        iconBoxClass: 'bg-purple-300/15 border-purple-300/28',
        iconClass: 'text-purple-200',
        titleClass: 'text-white',
        metaClass: 'text-purple-100/75',
        visible: hasRdAccess,
        submenu: [
          ...productSubmenu('/vault/rd'),
          { code: '12', label: 'Hub de Ideas', href: '/vault/rd#ideas_hub', accent: 'purple' as const },
        ],
      },
    ].filter((m) => m.visible);
  }, [profile, hasRdAccess, t]);

  const stepModule = useCallback(
    (delta: number) => {
      setActiveChatSlug(null);
      setSelectedModuleIdx((curr) => {
        if (curr === null || modules.length === 0) return curr;
        return (curr + delta + modules.length) % modules.length;
      });
    },
    [modules.length]
  );

  // Keyboard navigation when a module submenu is open (disabled arrow cycling while typing in active chat)
  useEffect(() => {
    if (selectedModuleIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveChatSlug(null);
        setSelectedModuleIdx(null);
      }
      if (activeChatSlug) return;
      if (e.key === 'ArrowRight') stepModule(1);
      if (e.key === 'ArrowLeft') stepModule(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedModuleIdx, activeChatSlug, stepModule]);

  // Open specific module directly when returning via /?module=<id>
  useEffect(() => {
    if (typeof window === 'undefined' || modules.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const modParam = params.get('module');
    if (!modParam) return;
    const idx = modules.findIndex((m) => m.id === modParam);
    if (idx >= 0) {
      setShowDeck(true);
      setIntroMounted(false);
      setSelectedModuleIdx(idx);
      window.history.replaceState(null, '', '/?deck=1');
    }
  }, [modules]);

  const handleModuleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (activeChatSlug || modules.length <= 1) return;
    const horizDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0;
    if (Math.abs(horizDelta) < 30) return;
    const now = Date.now();
    if (now - lastWheelNavRef.current < 450) return;
    lastWheelNavRef.current = now;
    stepModule(horizDelta > 0 ? 1 : -1);
  };

  if (!profile) {
    return <AppShell obsidianHome hideHeader hideFooter>{null}</AppShell>;
  }

  const ndaSigned = profile.role === 'owner' || profile.nda_accepted;
  const activeModalModule =
    selectedModuleIdx !== null ? (modules[selectedModuleIdx] ?? null) : null;

  const handleHomeBack = () => {
    if (activeChatSlug) {
      setActiveChatSlug(null);
      return;
    }
    if (selectedModuleIdx !== null) {
      setSelectedModuleIdx(null);
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
      return;
    }
  };

  return (
    <AppShell
      obsidianHome
      hideHeader={!showDeck}
      hideFooter={!showDeck}
      onBack={handleHomeBack}
      disableModuleSwipe
    >
      <div className="flex-1 min-h-0 w-full bg-black text-white relative flex flex-col">
        {/* PHASE 1: Pure Black Launch Sequence — Sequential HUIDER -> iCLOM -> 3D Titanium Globe */}
        {introMounted && (
          <div
            key={introKey}
            onPointerDown={(e) => {
              if (showDeck) return;
              lastIntroPointerTypeRef.current = e.pointerType;
              introDragStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                pointerType: e.pointerType,
              };
            }}
            onPointerMove={(e) => {
              if (showDeck || !introDragStartRef.current) return;
              if (introDragStartRef.current.pointerType !== 'touch') return;
              const dx = e.clientX - introDragStartRef.current.x;
              const dy = e.clientY - introDragStartRef.current.y;
              if (Math.hypot(dx, dy) >= 16) {
                introDragStartRef.current = null;
                handleSkipIntro();
              }
            }}
            onPointerUp={() => {
              introDragStartRef.current = null;
            }}
            onPointerCancel={() => {
              introDragStartRef.current = null;
            }}
            onClick={() => {
              if (showDeck) return;
              // Desktop mouse click skips immediately; mobile skips via finger drag
              if (lastIntroPointerTypeRef.current === 'touch') {
                return;
              }
              handleSkipIntro();
            }}
            className={`absolute inset-0 z-20 w-full bg-black flex flex-col items-center px-4 sm:px-6 pt-14 pb-6 touch-none select-none transition-opacity ease-in-out ${
              slowDeckReveal ? 'duration-[1900ms]' : 'duration-[950ms]'
            } ${showDeck ? 'opacity-0 pointer-events-none' : 'opacity-100 cursor-pointer'}`}
          >
            {/* Upper third: Both metallic logos centered side by side (HUIDER first, then iCLOM) */}
            <div className="h-[30%] sm:h-[32%] w-full flex items-center justify-center shrink-0">
              <DualMetallicPartnerLogos />
            </div>

            {/* Lower two-thirds: 3D Metallic Titanium & Steel Globe rotating slowly W -> E */}
            <div className="flex-1 min-h-0 w-full max-w-[680px] flex items-center justify-center animate-iclom-globe">
              {clientReady && (
                <MetallicGlobeIntro
                  onComplete={handleGlobeComplete}
                  launchTimeMs={introLaunchTimeMs}
                />
              )}
            </div>
          </div>
        )}

        {/* PHASE 2: Module Submenu OR Full-Screen Floating Rounded Module Buttons */}
        {showDeck && !activeModalModule && (
          <div
            className={`flex-1 min-h-0 w-full bg-black flex flex-col py-3 sm:py-4 px-3 sm:px-4 gap-3 ${
              slowDeckReveal ? 'animate-iclom-deck-slow' : 'animate-iclom-deck'
            }`}
          >
            {!ndaSigned && (
              <div className="shrink-0">
                <NdaGateBanner />
              </div>
            )}

            {/* Full-Screen Floating Colored Rounded Tiles Grid */}
            <div
              className={`flex-1 min-h-0 grid gap-3 sm:gap-4 ${
                modules.length <= 4
                  ? 'grid-cols-1 sm:grid-cols-2 grid-rows-4 sm:grid-rows-2'
                  : 'grid-cols-2 lg:grid-cols-3 grid-rows-3 lg:grid-rows-2'
              }`}
            >
              {modules.map((mod, idx) => {
                const Icon = mod.icon;
                const spanLastOnFive =
                  modules.length === 5 && idx === 4 ? 'col-span-2 lg:col-span-2' : '';

                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setSelectedModuleIdx(idx)}
                    style={{ animationDelay: `${idx * (slowDeckReveal ? 90 : 35)}ms` }}
                    className={`group relative rounded-[26px] sm:rounded-[30px] border p-4 sm:p-6 lg:p-8 flex flex-col items-center justify-center text-center gap-3 sm:gap-4 transition-all duration-150 hover:scale-[1.01] active:scale-[0.99] cursor-pointer overflow-hidden ${
                      slowDeckReveal ? 'animate-iclom-tile-slow' : 'animate-iclom-tile'
                    } ${mod.tileFillClass} ${mod.rimClass} ${spanLastOnFive}`}
                  >
                    <div
                      className={`w-12 h-12 sm:w-16 sm:h-16 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${mod.iconBoxClass}`}
                    >
                      <Icon className={`w-6 h-6 sm:w-8 sm:h-8 ${mod.iconClass}`} />
                    </div>

                    <h2
                      className={`text-base sm:text-xl lg:text-2xl font-semibold tracking-tight leading-tight max-w-[16ch] ${mod.titleClass}`}
                    >
                      {mod.title}
                    </h2>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Module Submenu View framed inside unified AppShell Header & Footer (lateral scroll/swipe switches modules) */}
        {showDeck && activeModalModule && selectedModuleIdx !== null && (
          <div
            onWheel={handleModuleWheel}
            onTouchStart={(e) => {
              if (activeChatSlug) return;
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (activeChatSlug) return;
              const startX = touchStartXRef.current;
              const endX = e.changedTouches[0]?.clientX ?? null;
              touchStartXRef.current = null;
              if (startX !== null && endX !== null) {
                const diff = endX - startX;
                if (Math.abs(diff) > 48) {
                  stepModule(diff < 0 ? 1 : -1);
                }
              }
            }}
            className="flex-1 min-h-0 bg-black text-white flex flex-col animate-modal"
          >
            {/* Compact inline module bar inside main */}
            <div className="px-4 sm:px-8 py-3 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    activeModalModule.isLightTile
                      ? 'bg-white text-neutral-950 border-white/40'
                      : activeModalModule.iconBoxClass
                  }`}
                >
                  <activeModalModule.icon
                    className={`w-4 h-4 sm:w-5 sm:h-5 ${
                      activeModalModule.isLightTile
                        ? 'text-neutral-950'
                        : activeModalModule.iconClass
                    }`}
                  />
                </div>

                {activeModalModule.id === 'chat' && activeChatSlug ? (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveChatSlug((curr) => (curr ? getNextChatSlug(curr) : 'negociacion'))
                    }
                    title="Pulsa para alternar entre Negociación, Legal e Ingeniería"
                    className="group flex items-center gap-2 min-w-0 text-left cursor-pointer rounded-xl py-1 px-2 -ml-2 hover:bg-white/[0.06] transition-colors"
                  >
                    <span className="text-base sm:text-lg font-semibold tracking-tight text-white truncate">
                      {activeModalModule.title}
                    </span>
                    <span className="text-white/35 text-base sm:text-lg font-light shrink-0">·</span>
                    <span className="text-base sm:text-lg font-semibold tracking-tight text-sky-300 group-hover:text-sky-200 transition-colors truncate">
                      {CHAT_TOPIC_LABELS[activeChatSlug]}
                    </span>
                  </button>
                ) : (
                  <h3 className="text-base sm:text-lg font-semibold tracking-tight text-white truncate">
                    {activeModalModule.title}
                  </h3>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => stepModule(-1)}
                  aria-label="Módulo anterior"
                  className="p-2 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepModule(1)}
                  aria-label="Módulo siguiente"
                  className="p-2 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Chat View OR Submenu Buttons Grid */}
            {activeModalModule.id === 'chat' && activeChatSlug ? (
              <ChatWorkspace activeSlug={activeChatSlug} obsidian />
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5 sm:py-7 flex flex-col justify-between gap-6">
                <div
                  className={`grid grid-cols-1 gap-3 sm:gap-4 max-w-6xl w-full mx-auto ${
                    activeModalModule.submenu.length === 2 || activeModalModule.submenu.length === 4
                      ? 'landscape:sm:grid-cols-2'
                      : 'landscape:sm:grid-cols-2 landscape:lg:grid-cols-3'
                  }`}
                >
                  {activeModalModule.submenu.map((branch) => {
                    const isGold = branch.accent === 'gold';
                    const isPurple = branch.accent === 'purple';
                    const baseBtnClasses = `flex items-center justify-center gap-2.5 px-5 py-5 sm:py-6 rounded-[22px] sm:rounded-[24px] border text-sm sm:text-base text-center transition-all duration-150 hover:scale-[1.01] active:scale-[0.99] cursor-pointer ${
                      isGold
                        ? 'bg-[#1a150b] text-[#F5DC8E] vault-rim-gold-glow font-semibold hover:bg-[#261f10]'
                        : isPurple
                          ? 'bg-[#1a1126] text-purple-200 vault-rim-purple font-semibold hover:bg-[#241736]'
                          : 'bg-white/[0.05] border-white/12 text-neutral-100 hover:bg-white/[0.12] hover:text-white font-medium'
                    }`;

                    if (branch.chatSlug) {
                      const slug = branch.chatSlug;
                      return (
                        <button
                          key={`${activeModalModule.id}-${slug}`}
                          type="button"
                          onClick={() => setActiveChatSlug(slug)}
                          className={baseBtnClasses}
                        >
                          <span className="truncate">{branch.label}</span>
                        </button>
                      );
                    }

                    return (
                      <Link
                        key={`${activeModalModule.id}-${branch.code ?? ''}-${branch.label}`}
                        href={branch.href}
                        prefetch
                        onClick={() => setSelectedModuleIdx(null)}
                        className={baseBtnClasses}
                      >
                        {branch.code && (
                          <span className="font-mono tabular-nums text-xs opacity-70 shrink-0">
                            {branch.code}
                          </span>
                        )}
                        <span className="truncate">{branch.label}</span>
                      </Link>
                    );
                  })}
                </div>

                {/* Module step dots + direct Open link */}
                <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-1.5">
                    {modules.map((m, i) => (
                      <button
                        key={`modal-dot-${m.id}`}
                        type="button"
                        onClick={() => {
                          setActiveChatSlug(null);
                          setSelectedModuleIdx(i);
                        }}
                        aria-label={m.title}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          i === selectedModuleIdx ? 'w-6 bg-white' : 'w-1.5 bg-white/25 hover:bg-white/50'
                        }`}
                      />
                    ))}
                  </div>

                  {activeModalModule.id !== 'chat' && (
                    <Link
                      href={activeModalModule.href}
                      prefetch
                      onClick={() => setSelectedModuleIdx(null)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/18 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Abrir {activeModalModule.title}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
