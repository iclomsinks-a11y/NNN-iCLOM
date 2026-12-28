'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ClipboardCheck,
  ExternalLink,
  FileText,
  FolderLock,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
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
import { IclomLogo } from '@/components/IclomLogo';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { session, profile, profileError, hasRdAccess, loading, refreshProfile, signOut } = useAuth();
  const { t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    router.replace('/login');
  };

  useEffect(() => {
    if (!loading && !session) {
      router.replace('/login');
    }
  }, [loading, session, router]);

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

  const navItems = [
    { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, visible: true },
    { href: '/chat', label: t.nav.chat, icon: MessageSquare, visible: true },
    { href: '/negotiation-board', label: 'Tablero de Términos', icon: ClipboardCheck, visible: true },
    { href: '/vault/negotiation', label: t.nav.negotiation, icon: FileText, visible: true },
    {
      href: '/vault/negotiation/dossier',
      label: 'Dossier Estratégico',
      icon: FolderLock,
      visible: profile.role === 'owner',
    },
    { href: '/vault/legal', label: t.nav.legal, icon: Scale, visible: true },
    { href: '/vault/engineering', label: t.nav.engineering, icon: Wrench, visible: true },
    { href: '/vault/rd', label: t.nav.rd, icon: Sparkles, visible: hasRdAccess },
    { href: '/nda', label: t.nav.nda, icon: ShieldCheck, visible: true },
    {
      href: '/admin',
      label: t.nav.admin,
      icon: Users,
      visible: profile.role === 'owner' || profile.role === 'partner',
    },
  ].filter((item) => item.visible);

  return (
    <div className="min-h-screen flex bg-[#f5f5f7] dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-[#f5f5f7]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 border-r border-black/8 dark:border-white/10 apple-glass z-30">
        <div className="px-6 py-5 flex items-center gap-3 border-b border-black/8 dark:border-white/10">
          <IclomLogo size="md" />
          <div className="min-w-0">
            <div className="font-semibold tracking-tight text-sm truncate">{t.brand}</div>
            <div className="text-[13px] text-neutral-600 dark:text-neutral-200 truncate">{t.brandSub}</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' || item.href === '/vault/negotiation'
                ? pathname === item.href
                : pathname === item.href || Boolean(pathname?.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[15px] font-medium transition-all duration-200 ${active
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-sm'
                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8'
                  }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-2 mt-2 border-t border-black/8 dark:border-white/10">
            <a
              href="https://www.iclom.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[15px] font-medium text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8 transition-all duration-200"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Globe className="w-4 h-4 shrink-0" />
                <span className="truncate">www.iclom.com</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-60" />
            </a>
          </div>
        </nav>

        <div className="p-4 border-t border-black/8 dark:border-white/10 space-y-3">
          <div className="px-3 py-2.5 rounded-xl bg-black/4 dark:bg-white/5">
            <div className="text-xs font-semibold truncate">{profile.full_name}</div>
            <div className="text-[13px] text-neutral-600 dark:text-neutral-200 truncate">{profile.email}</div>
            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-semibold bg-neutral-900/10 dark:bg-white/10">
                {t.roles[profile.role]}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-semibold ${profile.nda_accepted || profile.role === 'owner'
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

          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.signOut}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#242427] h-full flex flex-col p-4 animate-appear shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-black/8 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <IclomLogo size="sm" />
                <span className="font-semibold text-sm">{t.brand}</span>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${active
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                      : 'text-neutral-700 dark:text-neutral-200'
                      }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="pt-2 mt-2 border-t border-black/8 dark:border-white/10">
                <a
                  href="https://www.iclom.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Globe className="w-4 h-4 shrink-0" />
                    <span className="truncate">www.iclom.com</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </a>
              </div>
            </nav>
            <button
              onClick={handleSignOut}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium bg-black/5 dark:bg-white/8"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.signOut}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 sm:h-[72px] px-4 sm:px-6 border-b border-black/8 dark:border-white/10 apple-glass flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block text-xs sm:text-sm font-medium text-neutral-600 dark:text-neutral-200 truncate max-w-[28vw]">
              {navItems.find((i) => i.href === pathname)?.label ?? t.brand}
            </div>
          </div>

          <Link
            href="/"
            aria-label="NNNiCLOM"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
          >
            <IclomLogo size="xl" />
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? t.themeLight : t.themeDark}
              className="p-2 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-appear">
          {children}
        </main>
      </div>
    </div>
  );
}
