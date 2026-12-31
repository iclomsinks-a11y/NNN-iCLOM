'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  CHAT_CHANNEL_ORDER,
  CHAT_TOPIC_LABELS,
  ChatWorkspace,
  getNextChatSlug,
} from '@/components/ChatWorkspace';
import { useI18n } from '@/contexts/I18nContext';
import type { ChatChannelSlug } from '@/types/database';

export default function ChatPage() {
  const { t } = useI18n();
  const [activeSlug, setActiveSlug] = useState<ChatChannelSlug | null>(null);
  const enteredFromListRef = useRef(false);

  // Sync active chat channel with URL hash (#negociacion, #legal, #ingenieria)
  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace('#', '') as ChatChannelSlug;
      if (CHAT_CHANNEL_ORDER.includes(hash)) {
        enteredFromListRef.current = false;
        setActiveSlug(hash);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  const selectTopic = (slug: ChatChannelSlug, fromList = false) => {
    if (fromList) enteredFromListRef.current = true;
    setActiveSlug(slug);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${slug}`);
    }
  };

  const cycleTopic = () => {
    if (!activeSlug) return;
    selectTopic(getNextChatSlug(activeSlug), false);
  };

  return (
    <AppShell
      obsidianHome
      onBack={
        activeSlug && enteredFromListRef.current
          ? () => {
              enteredFromListRef.current = false;
              setActiveSlug(null);
            }
          : undefined
      }
    >
      <div className="flex-1 min-h-0 w-full bg-black text-white flex flex-col">
        {/* Compact inline topic switcher bar */}
        <div className="px-4 sm:px-8 py-3 border-b border-white/10 flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl border bg-sky-300/15 border-sky-300/25 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 text-sky-200" />
          </div>

          {activeSlug ? (
            <button
              type="button"
              onClick={cycleTopic}
              title="Pulsa para alternar entre Negociación, Legal e Ingeniería"
              className="group flex items-center gap-2 min-w-0 text-left cursor-pointer rounded-xl py-1 px-2 -ml-2 hover:bg-white/[0.06] transition-colors"
            >
              <span className="text-base sm:text-lg font-semibold tracking-tight text-white truncate">
                {t.nav.chat}
              </span>
              <span className="text-white/35 text-base sm:text-lg font-light shrink-0">·</span>
              <span className="text-base sm:text-lg font-semibold tracking-tight text-sky-300 group-hover:text-sky-200 transition-colors truncate">
                {CHAT_TOPIC_LABELS[activeSlug]}
              </span>
            </button>
          ) : (
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-white truncate">
              {t.nav.chat}
            </h1>
          )}
        </div>

        {/* Either the 3 topic buttons OR full-screen chat underneath */}
        {!activeSlug ? (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
            <div className="grid grid-cols-1 landscape:sm:grid-cols-2 landscape:lg:grid-cols-3 gap-3 sm:gap-4 max-w-6xl mx-auto">
              {CHAT_CHANNEL_ORDER.map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => selectTopic(slug, true)}
                  className="flex items-center justify-center px-5 py-5 sm:py-6 rounded-[22px] sm:rounded-[24px] border bg-white/[0.05] border-white/12 text-neutral-100 hover:bg-white/[0.12] hover:text-white text-sm sm:text-base font-medium text-center transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                >
                  {CHAT_TOPIC_LABELS[slug]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ChatWorkspace activeSlug={activeSlug} obsidian />
        )}
      </div>
    </AppShell>
  );
}
