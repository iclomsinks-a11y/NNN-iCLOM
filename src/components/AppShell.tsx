'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FolderLock,
  GitBranch,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Moon,
  Scale,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { useTheme } from '@/contexts/ThemeContext';
import dynamic from 'next/dynamic';
import { IclomLogo } from '@/components/IclomLogo';
import { HeaderPartnerLogos } from '@/components/IclomBrandMarks';
import { ENGINEERING_SECTIONS } from '@/data/engineeringSections';

const VaultSchemaModal = dynamic(
  () => import('@/components/VaultSchemaModal').then((m) => m.VaultSchemaModal),
  { ssr: false }
);

interface NavSubBranch {
  code?: string;
  label: string;
  href: string;
  accent?: 'gold' | 'purple';
}

interface NavItemConfig {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
  branches?: NavSubBranch[];
}

export function AppShell({
  children,
  obsidianHome = false,
  hideHeader = false,
  hideFooter = false,
  backHref,
  onBack,
  backLabel = 'Volver',
  disableModuleSwipe = false,
}: {
  children: React.ReactNode;
  obsidianHome?: boolean;
  hideHeader?: boolean;
  hideFooter?: boolean;
  backHref?: string;
  onBack?: () => void;
  backLabel?: string;
  disableModuleSwipe?: boolean;
}) {
  const { session, profile, profileError, hasRdAccess, loading, refreshProfile, signOut } = useAuth();
  const { t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [expandedNav, setExpandedNav] = useState<Record<string, boolean>>({});
  const [headerHidden, setHeaderHidden] = useState(false);

  const lastScrollYRef = useRef<number>(0);
  const lastWheelSwitchRef = useRef<number>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleSignOut = async () => {
    await signOut();
    router.replace('/login');
  };

  // Auto-hide header on scroll down (window or inner scrollable container), reveal on scroll up / top
  useEffect(() => {
    if (hideHeader) {
      setHeaderHidden(false);
      return;
    }

    lastScrollYRef.current = window.scrollY;

    const handleScrollEvent = (ev: Event) => {
      const target = ev.target;
      let currentY = window.scrollY;
      if (target instanceof HTMLElement && target !== document.documentElement && target !== document.body) {
        currentY = target.scrollTop;
      }

      const prevY = lastScrollYRef.current;
      const delta = currentY - prevY;
      lastScrollYRef.current = currentY;

      if (currentY <= 16) {
        setHeaderHidden(false);
      } else if (delta > 3 && currentY > 24) {
        setHeaderHidden(true);
      } else if (delta < -6) {
        setHeaderHidden(false);
      }
    };

    window.addEventListener('scroll', handleScrollEvent, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', handleScrollEvent, { capture: true });
    };
  }, [hideHeader, pathname]);

  // Reset header visibility when changing routes
  useEffect(() => {
    setHeaderHidden(false);
    lastScrollYRef.current = 0;
  }, [pathname]);

  const moduleRoutes = useMemo(() => {
    const base = [
      '/chat',
      '/negotiation-board',
      '/vault/negotiation',
      '/vault/legal',
      '/vault/engineering',
    ];
    if (hasRdAccess) {
      base.push('/vault/rd');
    }
    return base;
  }, [hasRdAccess]);

  // Proactively prefetch (and pre-compile in dev) all module routes so submenu navigation is instant
  useEffect(() => {
    if (!session || !profile) return;
    const routesToWarm = [
      ...moduleRoutes,
      ...(profile.role === 'owner' ? ['/vault/negotiation/dossier'] : []),
    ];

    routesToWarm.forEach((route) => {
      try {
        router.prefetch(route);
      } catch {
        // ignore prefetch errors
      }
    });

    if (process.env.NODE_ENV !== 'development' || typeof window === 'undefined') return;
    const win = window as Window & { __iclomRoutesPrewarmed?: boolean };
    if (win.__iclomRoutesPrewarmed) return;
    win.__iclomRoutesPrewarmed = true;

    let cancelled = false;
    const timers: number[] = [];
    routesToWarm.forEach((route, idx) => {
      if (route === pathname) return;
      const timer = window.setTimeout(() => {
        if (cancelled) return;
        fetch(route, { headers: { Accept: 'text/html' }, cache: 'no-store' }).catch(() => {
          // silent background warmup
        });
      }, 900 + idx * 450);
      timers.push(timer);
    });

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [session, profile, moduleRoutes, router, pathname]);

  const stepModuleRoute = useCallback(
    (delta: number) => {
      if (!pathname || moduleRoutes.length <= 1) return;
      const currentIdx = moduleRoutes.findIndex(
        (route) => pathname === route || pathname.startsWith(`${route}/`)
      );
      if (currentIdx < 0) return;
      const nextIdx = (currentIdx + delta + moduleRoutes.length) % moduleRoutes.length;
      const nextRoute = moduleRoutes[nextIdx];
      if (nextRoute && nextRoute !== pathname) {
        router.push(nextRoute);
      }
    },
    [pathname, moduleRoutes, router]
  );

  const isHorizontalScrollableAncestor = (el: EventTarget | null): boolean => {
    let node = el instanceof HTMLElement ? el : null;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      if (
        (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
        node.scrollWidth > node.clientWidth + 8
      ) {
        return true;
      }
      node = node.parentElement;
    }
    return false;
  };

  const handleShellWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (disableModuleSwipe || schemaOpen || mobileOpen || pathname === '/') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'CANVAS') return;
    if (isHorizontalScrollableAncestor(e.target)) return;

    const horizDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.25
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0;
    if (Math.abs(horizDelta) < 34) return;

    const now = Date.now();
    if (now - lastWheelSwitchRef.current < 550) return;
    lastWheelSwitchRef.current = now;
    stepModuleRoute(horizDelta > 0 ? 1 : -1);
  };

  const handleShellTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disableModuleSwipe || schemaOpen || mobileOpen || pathname === '/') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'CANVAS') return;
    const touch = e.touches[0];
    if (!touch) return;
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleShellTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disableModuleSwipe || schemaOpen || mobileOpen || pathname === '/' || !swipeStartRef.current) {
      swipeStartRef.current = null;
      return;
    }
    const touch = e.changedTouches[0];
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepModuleRoute(dx < 0 ? 1 : -1);
    }
  };

  const handleDefaultBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    if (backHref) {
      router.push(backHref);
      return;
    }
    router.push('/?deck=1');
  };

  useEffect(() => {
    if (!loading && !session) {
      router.replace('/login');
    }
  }, [loading, session, router]);

  // Automatically expand the active module branch group in navigation
  useEffect(() => {
    if (!pathname) return;
    const matchKey = [
      '/chat',
      '/negotiation-board',
      '/vault/negotiation',
      '/vault/legal',
      '/vault/engineering',
      '/vault/rd',
    ].find((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

    if (matchKey) {
      setExpandedNav((prev) => (prev[matchKey] ? prev : { ...prev, [matchKey]: true }));
    }
  }, [pathname]);

  const navItems = useMemo<NavItemConfig[]>(() => {
    if (!profile) return [];
    const isOwner = profile.role === 'owner';

    const productBranches = (basePath: string): NavSubBranch[] =>
      ENGINEERING_SECTIONS.map((sec) => ({
        code: sec.code,
        label: sec.shortLabel,
        href: `${basePath}#${sec.id}`,
        accent: sec.id === 'stone' ? 'gold' : undefined,
      }));

    return [
      { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, visible: true },
      {
        href: '/chat',
        label: t.nav.chat,
        icon: MessageSquare,
        visible: true,
        branches: [
          { label: 'Negociación', href: '/chat#negociacion' },
          { label: 'Legal', href: '/chat#legal' },
          { label: 'Ingeniería', href: '/chat#ingenieria' },
        ],
      },
      {
        href: '/negotiation-board',
        label: 'Cláusulas',
        icon: ClipboardCheck,
        visible: true,
        branches: [
          { code: '1', label: 'Patentes', href: '/negotiation-board#CL-PAT-01' },
          { code: '2', label: 'Royalties', href: '/negotiation-board#CL-ROY-01' },
          { code: '3', label: 'Dirección técnica y knowhow', href: '/negotiation-board#CL-SAL-01' },
          { code: '4', label: 'Ámbito, facultades y arbitraje', href: '/negotiation-board#CL-TER-01' },
        ],
      },
      {
        href: '/vault/negotiation',
        label: t.nav.negotiation,
        icon: FileText,
        visible: true,
        branches: [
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
        href: '/vault/negotiation/dossier',
        label: 'Dossier Estratégico',
        icon: FolderLock,
        visible: isOwner,
      },
      {
        href: '/vault/legal',
        label: t.nav.legal,
        icon: Scale,
        visible: true,
        branches: [
          { code: '00', label: 'Marco General', href: '/vault/legal#general' },
          ...productBranches('/vault/legal'),
        ],
      },
      {
        href: '/vault/engineering',
        label: t.nav.engineering,
        icon: Wrench,
        visible: true,
        branches: productBranches('/vault/engineering'),
      },
      {
        href: '/vault/rd',
        label: t.nav.rd,
        icon: Sparkles,
        visible: hasRdAccess,
        branches: [
          ...productBranches('/vault/rd'),
          { code: '12', label: 'Hub de Ideas', href: '/vault/rd#ideas_hub', accent: 'purple' as const },
        ],
      },
      { href: '/nda', label: t.nav.nda, icon: ShieldCheck, visible: true },
      {
        href: '/admin',
        label: t.nav.admin,
        icon: Users,
        visible: isOwner || profile.role === 'partner',
      },
    ].filter((item) => item.visible);
  }, [profile, hasRdAccess, t]);

  if (loading || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f5f7] dark:bg-[#1c1c1e]">
        <div className="animate-appear flex flex-col items-center gap-3">
          <IclomLogo size="lg" />
          <p className="text-sm text-neutral-600 dark:text-neutral-200">{t.loading}</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#f5f5f7] dark:bg-[#1c1c1e]">
        <div className="apple-card w-full max-w-md rounded-3xl p-7 text-center space-y-4 animate-appear">
          <div className="h-10 w-10 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center font-semibold">
            !
          </div>
          <p className="text-sm font-medium">
            {profileError || 'No se pudo cargar el perfil del usuario.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => refreshProfile()}
              className="px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const toggleGroup = (key: string) => {
    setExpandedNav((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderNavList = (isMobile: boolean) => (
    <>
      {navItems.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === '/' || item.href === '/vault/negotiation'
            ? pathname === item.href
            : pathname === item.href || Boolean(pathname?.startsWith(`${item.href}/`));
        const hasBranches = Boolean(item.branches && item.branches.length > 0);
        const isExpanded = Boolean(expandedNav[item.href]);

        if (!hasBranches) {
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobile && setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl ${
                isMobile ? 'text-sm' : 'text-[15px]'
              } font-medium transition-all duration-200 ${
                active
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-sm'
                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        }

        return (
          <div key={item.href} className="space-y-1">
            <div
              className={`flex items-center justify-between gap-1 rounded-xl transition-all duration-200 ${
                active
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-sm'
                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8'
              }`}
            >
              {isMobile ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(item.href)}
                  aria-expanded={isExpanded}
                  className="flex-1 flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium text-left cursor-pointer min-w-0"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              ) : (
                <>
                  <Link
                    href={item.href}
                    className="flex-1 flex items-center gap-3 pl-3.5 pr-1 py-2.5 text-[15px] font-medium min-w-0"
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleGroup(item.href)}
                    aria-expanded={isExpanded}
                    aria-label={`Desplegar ramas de ${item.label}`}
                    className="p-2 mr-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/15 cursor-pointer shrink-0"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </>
              )}
            </div>

            {isExpanded && item.branches && (
              <ul className="ml-5 pl-2.5 border-l border-black/12 dark:border-white/15 space-y-0.5 py-0.5">
                {isMobile && (
                  <li>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="block px-2.5 py-1.5 rounded-lg text-xs font-semibold text-neutral-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/8"
                    >
                      Abrir {item.label}
                    </Link>
                  </li>
                )}
                {item.branches.map((branch) => {
                  const accentClass =
                    branch.accent === 'gold'
                      ? 'text-[#8F6A19] dark:text-[#E8C674] font-semibold'
                      : branch.accent === 'purple'
                        ? 'text-purple-700 dark:text-purple-300 font-semibold'
                        : 'text-neutral-600 dark:text-neutral-300';

                  return (
                    <li key={`${item.href}-${branch.code ?? ''}-${branch.label}`}>
                      <Link
                        href={branch.href}
                        onClick={() => {
                          if (branch.href.includes('#')) {
                            const [basePath, hash] = branch.href.split('#');
                            if (pathname === basePath && hash) {
                              window.location.hash = hash;
                              window.dispatchEvent(new HashChangeEvent('hashchange'));
                            }
                          }
                          if (isMobile) setMobileOpen(false);
                        }}
                        className={`flex items-baseline gap-2 px-2.5 py-1.5 rounded-lg text-xs hover:bg-black/5 dark:hover:bg-white/8 transition-colors ${accentClass}`}
                      >
                        {branch.code && (
                          <span className="font-mono tabular-nums text-[10px] opacity-75 shrink-0">
                            {branch.code}
                          </span>
                        )}
                        <span className="truncate">{branch.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}

      <div className="pt-2 mt-2 border-t border-black/8 dark:border-white/10">
        <a
          href="https://www.iclom.com"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => isMobile && setMobileOpen(false)}
          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl ${
            isMobile ? 'text-sm' : 'text-[15px]'
          } font-medium text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8 transition-all duration-200`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Globe className="w-4 h-4 shrink-0" />
            <span className="truncate">www.iclom.com</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-60" />
        </a>
      </div>
    </>
  );

  const renderActionFooter = (isObsidian: boolean) => (
    <footer
      className={`sticky bottom-0 z-30 w-full shrink-0 px-2.5 sm:px-5 py-2 sm:py-2.5 border-t ${
        isObsidian
          ? 'bg-black/95 backdrop-blur-md border-white/12'
          : 'apple-glass border-black/10 dark:border-white/10'
      }`}
    >
      <div className="flex items-stretch gap-2 w-full max-w-7xl mx-auto">
        {/* 10% Left: Home button (la casita) */}
        <Link
          href="/?deck=1"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('iclom:go-home'));
            }
          }}
          aria-label="Inicio"
          title="Inicio"
          className={`w-[10%] min-w-[46px] shrink-0 h-12 sm:h-14 rounded-2xl flex items-center justify-center transition-colors ${
            isObsidian
              ? 'bg-white/[0.08] hover:bg-white/[0.16] border border-white/14 text-white'
              : 'bg-black/6 dark:bg-white/10 hover:bg-black/12 dark:hover:bg-white/16 text-neutral-900 dark:text-white'
          }`}
        >
          <Home className="w-5 h-5 sm:w-6 sm:h-6" />
        </Link>

        {/* 80% Centered: Big Back (Volver) button — always returns to the previous screen */}
        <button
          type="button"
          onClick={handleDefaultBack}
          className={`flex-1 h-12 sm:h-14 rounded-2xl flex items-center justify-center gap-2.5 text-sm sm:text-base font-semibold tracking-tight transition-colors cursor-pointer ${
            isObsidian
              ? 'bg-white text-black hover:bg-neutral-200'
              : 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200'
          }`}
        >
          <ArrowLeft className="w-5 h-5 shrink-0" />
          <span>{backLabel}</span>
        </button>

        {/* 10% Right: MAP button */}
        <button
          type="button"
          onClick={() => setSchemaOpen(true)}
          aria-label="MAP"
          title="MAP"
          className={`w-[10%] min-w-[46px] shrink-0 h-12 sm:h-14 rounded-2xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            isObsidian
              ? 'bg-white/[0.08] hover:bg-white/[0.16] border border-white/14 text-white'
              : 'bg-black/6 dark:bg-white/10 hover:bg-black/12 dark:hover:bg-white/16 text-neutral-900 dark:text-white'
          }`}
        >
          <GitBranch className="w-4 h-4 shrink-0" />
          <span>MAP</span>
        </button>
      </div>
    </footer>
  );

  if (obsidianHome) {
    return (
      <div
        onWheel={handleShellWheel}
        onTouchStart={handleShellTouchStart}
        onTouchEnd={handleShellTouchEnd}
        className="dark min-h-[100dvh] bg-black text-white relative overflow-x-hidden flex flex-col"
      >
        {/* Header: ONLY 2x company icons, auto-hides on scroll */}
        {!hideHeader && (
          <header
            className={`sticky top-0 z-30 h-20 sm:h-24 px-4 sm:px-6 bg-black/95 backdrop-blur-md border-b border-white/10 flex items-center justify-center shrink-0 transition-all duration-300 ease-out ${
              headerHidden
                ? '-translate-y-full opacity-0 pointer-events-none'
                : 'translate-y-0 opacity-100'
            }`}
          >
            <Link href="/?deck=1" aria-label="HUIDER · iCLOM" className="flex items-center justify-center">
              <HeaderPartnerLogos variant="obsidian" size="xl" />
            </Link>
          </header>
        )}

        {/* Universal Obsidian Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative w-80 max-w-[86vw] bg-[#0b0b0d] border-r border-white/12 h-full flex flex-col p-4 animate-appear shadow-2xl text-white">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <HeaderPartnerLogos variant="obsidian" size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Cerrar menú"
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="flex-1 py-4 space-y-1 overflow-y-auto">{renderNavList(true)}</nav>
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="px-2.5 py-2 rounded-xl bg-white/[0.04]">
                  <div className="text-xs font-semibold truncate text-white">{profile.full_name}</div>
                  <div className="text-[11px] text-neutral-400 truncate">{t.roles[profile.role]}</div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {t.signOut}
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 flex flex-col w-full min-h-0">{children}</main>

        {!hideFooter && renderActionFooter(true)}

        {schemaOpen && (
          <VaultSchemaModal
            role={profile.role}
            hasRdAccess={hasRdAccess}
            onClose={() => setSchemaOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div
      onWheel={handleShellWheel}
      onTouchStart={handleShellTouchStart}
      onTouchEnd={handleShellTouchEnd}
      className="min-h-[100dvh] flex bg-[#f5f5f7] dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-[#f5f5f7]"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 border-r border-black/8 dark:border-white/10 apple-glass z-30">
        <div className="px-5 py-4 flex items-center justify-center border-b border-black/8 dark:border-white/10">
          <Link href="/?deck=1" aria-label="HUIDER & iCLOM">
            <HeaderPartnerLogos variant="adaptive" size="sm" />
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">{renderNavList(false)}</nav>

        <div className="p-4 border-t border-black/8 dark:border-white/10 space-y-3">
          <div className="px-3 py-2.5 rounded-xl bg-black/4 dark:bg-white/5">
            <div className="text-xs font-semibold truncate">{profile.full_name}</div>
            <div className="text-[13px] text-neutral-600 dark:text-neutral-200 truncate">{profile.email}</div>
            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-semibold bg-neutral-900/10 dark:bg-white/10">
                {t.roles[profile.role]}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-semibold ${
                  profile.nda_accepted || profile.role === 'owner'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                <FolderLock className="w-2.5 h-2.5" />
                {profile.nda_accepted || profile.role === 'owner'
                  ? t.ndaBanner.signedBadge
                  : t.ndaBanner.pendingBadge}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.themeLight : t.themeDark}
              className="p-2 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.signOut}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0 min-h-[100dvh]">
        {/* Top Bar: ONLY 2x company icons, auto-hides on scroll */}
        {!hideHeader && (
          <header
            className={`sticky top-0 z-20 h-22 sm:h-28 px-4 sm:px-6 border-b border-black/8 dark:border-white/10 apple-glass flex items-center justify-center transition-all duration-300 ease-out ${
              headerHidden
                ? '-translate-y-full opacity-0 pointer-events-none'
                : 'translate-y-0 opacity-100'
            }`}
          >
            <Link
              href="/?deck=1"
              aria-label="HUIDER · iCLOM"
              className="flex items-center justify-center"
            >
              <HeaderPartnerLogos variant="adaptive" size="xl" />
            </Link>
          </header>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-appear">
          {children}
        </main>

        {!hideFooter && renderActionFooter(false)}
      </div>

      {schemaOpen && (
        <VaultSchemaModal
          role={profile.role}
          hasRdAccess={hasRdAccess}
          onClose={() => setSchemaOpen(false)}
        />
      )}
    </div>
  );
}
