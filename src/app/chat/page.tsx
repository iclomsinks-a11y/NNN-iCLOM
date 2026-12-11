'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Pin,
  Plus,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { AudioPlayer } from '@/components/AudioPlayer';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { ICLOM_GLOSSARY, type GlossaryEntry } from '@/lib/glossary';
import { callEdgeFunction, getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type {
  ChatChannel,
  ChatChannelSlug,
  ChatMessage,
  GlossaryTerm,
  PinnedAgreement,
  Profile,
  TtsVoice,
} from '@/types/database';

const FALLBACK_CHANNELS: ChatChannel[] = [
  {
    id: 'ch-neg',
    slug: 'negociacion',
    name_es: 'Negociación',
    name_en: 'Negotiation',
    name_zh: '商务谈判',
    description_es: 'Sala principal de negociación entre Dirección iCLOM e Inversor.',
    description_en: 'Main negotiation room between iCLOM Executive and Investor.',
    description_zh: 'iCLOM管理层与投资方的核心谈判通道。',
  },
  {
    id: 'ch-leg',
    slug: 'legal',
    name_es: 'Legal & PI',
    name_en: 'Legal & IP',
    name_zh: '法务与知识产权',
    description_es: 'Coordinación legal NNN, reivindicaciones PCT y arbitraje CIETAC.',
    description_en: 'NNN legal coordination, PCT claims and CIETAC arbitration.',
    description_zh: 'NNN协议、PCT权利要求及CIETAC仲裁法务协调。',
  },
  {
    id: 'ch-ing',
    slug: 'ingenieria',
    name_es: 'Ingeniería',
    name_en: 'Engineering',
    name_zh: '工程技术',
    description_es: 'Tolerancias CAD, retranqueo, holgura y doble eje hueco.',
    description_en: 'CAD tolerances, stepped recess, clearance and double hollow shaft.',
    description_zh: 'CAD公差、阶梯位、配合间隙及双空心轴工程沟通。',
  },
];

export default function ChatPage() {
  const { profile } = useAuth();
  const { lang, t } = useI18n();

  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [activeSlug, setActiveSlug] = useState<ChatChannelSlug>('negociacion');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [agreements, setAgreements] = useState<PinnedAgreement[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, Profile>>({});
  const [expandedOriginals, setExpandedOriginals] = useState<Record<string, boolean>>({});
  const [freshAudioUrls] = useState<Record<string, string>>({});

  // Dynamic technical-legal glossary from DB (fallback to ICLOM_GLOSSARY)
  const [glossary, setGlossary] = useState<GlossaryEntry[]>(ICLOM_GLOSSARY);
  const [newTermEs, setNewTermEs] = useState('');
  const [newTermEn, setNewTermEn] = useState('');
  const [newTermZh, setNewTermZh] = useState('');
  const [newTermCat, setNewTermCat] = useState<'engineering' | 'legal' | 'ip' | 'commercial'>('ip');
  const [savingTerm, setSavingTerm] = useState(false);

  const [voice, setVoice] = useState<TtsVoice>('Kore');
  const [textInput, setTextInput] = useState('');
  const [recordingBusy, setRecordingBusy] = useState(false);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [showGlossary, setShowGlossary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const canManageGlossary = profile?.role === 'owner' || profile?.role === 'legal';

  useEffect(() => {
    if (profile?.preferred_voice) setVoice(profile.preferred_voice);
  }, [profile]);

  const activeChannel = channels.find((c) => c.slug === activeSlug) ?? null;

  const loadGlossary = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setGlossary(ICLOM_GLOSSARY);
      return;
    }
    const supabase = getSupabaseClient();
    const { data, error: gErr } = await supabase
      .from('glossary_terms')
      .select('*')
      .eq('is_active', true)
      .order('category')
      .order('term_es');

    if (!gErr && data && data.length > 0) {
      setGlossary(
        (data as GlossaryTerm[]).map((row) => ({
          id: row.id,
          es: row.term_es,
          en: row.term_en,
          zh: row.term_zh,
          category: row.category,
          notes: row.notes,
        }))
      );
    } else {
      setGlossary(ICLOM_GLOSSARY);
    }
  }, []);

  const loadChannelData = useCallback(async (channelId: string) => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    const [mRes, aRes] = await Promise.all([
      supabase
        .from('chat_messages')
        .select('*')
        .eq('channel_id', channelId)
        .order('created_at', { ascending: true }),
      supabase
        .from('pinned_agreements')
        .select('*')
        .eq('channel_id', channelId)
        .order('pinned_at', { ascending: false }),
    ]);
    setMessages((mRes.data as ChatMessage[]) ?? []);
    setAgreements((aRes.data as PinnedAgreement[]) ?? []);
  }, []);

  useEffect(() => {
    loadGlossary();
    if (!isSupabaseConfigured) {
      setChannels(FALLBACK_CHANNELS);
      if (profile) {
        setProfilesMap({ [profile.id]: profile });
      }
      return;
    }
    const supabase = getSupabaseClient();
    Promise.all([
      supabase.from('channels').select('*').order('slug'),
      supabase.from('profiles').select('*'),
    ]).then(([chRes, prRes]) => {
      const chList = (chRes.data as ChatChannel[]) ?? [];
      setChannels(chList.length > 0 ? chList : FALLBACK_CHANNELS);
      if (chList.length > 0) {
        setActiveSlug((prev) => (chList.some((c) => c.slug === prev) ? prev : chList[0].slug));
      }
      const map: Record<string, Profile> = {};
      for (const p of (prRes.data as Profile[]) ?? []) {
        map[p.id] = p;
      }
      setProfilesMap(map);
    });
  }, [loadGlossary, profile]);

  useEffect(() => {
    if (!activeChannel || !isSupabaseConfigured) return;
    loadChannelData(activeChannel.id);

    const supabase = getSupabaseClient();
    const sub = supabase
      .channel(`chat-${activeChannel.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages',
          filter: `channel_id=eq.${activeChannel.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const msg = payload.new as ChatMessage;
            setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          } else if (payload.eventType === 'UPDATE') {
            const msg = payload.new as ChatMessage;
            setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'pinned_agreements',
          filter: `channel_id=eq.${activeChannel.id}`,
        },
        (payload) => {
          const ag = payload.new as PinnedAgreement;
          setAgreements((prev) => (prev.some((a) => a.id === ag.id) ? prev : [ag, ...prev]));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(sub);
    };
  }, [activeChannel, loadChannelData]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  /**
   * Non-blocking text send:
   * 1. Inserts immediately into DB with translation_status = 'pending' (0ms perceived UI block).
   * 2. Paints instantly via optimistic update + Supabase Realtime.
   * 3. Fires background Edge Function (`mode: 'process_message'`) without blocking composer.
   */
  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textInput.trim();
    if (!trimmed || !activeChannel || !profile) return;

    setTextInput('');
    setError(null);

    const msgId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const initialLang = profile.preferred_language || 'es';

    const optimisticMsg: ChatMessage = {
      id: msgId,
      channel_id: activeChannel.id,
      sender_id: profile.id,
      input_type: 'text',
      idioma_detectado: initialLang,
      target_language: initialLang === 'es' ? 'zh' : 'es',
      texto_original: trimmed,
      texto_traducido: '',
      translations: {},
      original_audio_path: null,
      translated_audio_path: null,
      translated_audio_mime: null,
      tts_voice: voice,
      ai_model_used: 'gemini-4-hydrogen',
      is_pinned_agreement: false,
      translation_status: 'pending',
      ai_assisted: true,
      created_at: nowIso,
    };

    // Instant UI render (zero blocking)
    setMessages((prev) => [...prev, optimisticMsg]);

    if (!isSupabaseConfigured) {
      // Interactive offline preview simulating async background translation
      setTimeout(() => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  translation_status: 'completed',
                  texto_traducido: `[ZH Vista previa] ${trimmed}`,
                  translations: {
                    es: trimmed,
                    en: `[EN Preview] ${trimmed}`,
                    zh: `[ZH 预览] ${trimmed}`,
                  },
                }
              : m
          )
        );
      }, 900);
      return;
    }

    try {
      const supabase = getSupabaseClient();
      const { data: inserted, error: insErr } = await supabase
        .from('chat_messages')
        .insert({
          id: msgId,
          channel_id: activeChannel.id,
          sender_id: profile.id,
          input_type: 'text',
          idioma_detectado: initialLang,
          target_language: initialLang === 'es' ? 'zh' : 'es',
          texto_original: trimmed,
          texto_traducido: '',
          translations: {},
          tts_voice: voice,
          ai_model_used: 'gemini-4-hydrogen',
          ai_assisted: true,
          translation_status: 'pending',
        })
        .select('*')
        .single();

      if (insErr) {
        throw new Error(insErr.message);
      }

      if (inserted) {
        setMessages((prev) => prev.map((m) => (m.id === msgId ? (inserted as ChatMessage) : m)));
      }

      // Fire-and-forget background worker dispatch (DB pg_net trigger also acts as backup)
      callEdgeFunction('chat-translate-tts', {
        mode: 'process_message',
        message_id: msgId,
      }).catch(() => {
        // Realtime listener will reflect status from DB trigger/worker
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error enviando mensaje');
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    }
  };

  /**
   * Non-blocking audio send: Edge Function immediately persists pending row and returns HTTP 202
   * while transcription + ES/EN/ZH translation + TTS finish in background.
   */
  const handleAudioSend = async (audioBase64: string, mimeType: string) => {
    setRecordingBusy(true);
    setError(null);
    try {
      const res = await callEdgeFunction<{
        ok: boolean;
        message: ChatMessage;
      }>('chat-translate-tts', {
        channel_slug: activeSlug,
        voice_name: voice,
        input_type: 'audio',
        audio_base64: audioBase64,
        audio_mime_type: mimeType,
      });

      if (res.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error enviando audio');
    } finally {
      setRecordingBusy(false);
    }
  };

  const handleAddGlossaryTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTermEs.trim() || !newTermEn.trim() || !newTermZh.trim()) return;
    setSavingTerm(true);
    try {
      const entry: GlossaryEntry = {
        es: newTermEs.trim(),
        en: newTermEn.trim(),
        zh: newTermZh.trim(),
        category: newTermCat,
      };
      if (isSupabaseConfigured) {
        const supabase = getSupabaseClient();
        const { error: gErr } = await supabase.from('glossary_terms').insert({
          term_es: entry.es,
          term_en: entry.en,
          term_zh: entry.zh,
          category: entry.category,
          is_active: true,
        });
        if (gErr) throw new Error(gErr.message);
        await loadGlossary();
      } else {
        setGlossary((prev) => [entry, ...prev]);
      }
      setNewTermEs('');
      setNewTermEn('');
      setNewTermZh('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error añadiendo término al glosario');
    } finally {
      setSavingTerm(false);
    }
  };

  const handlePinAgreement = async (messageId: string) => {
    setPinningId(messageId);
    try {
      if (!isSupabaseConfigured) {
        const target = messages.find((m) => m.id === messageId);
        if (target) {
          setMessages((prev) =>
            prev.map((m) => (m.id === messageId ? { ...m, is_pinned_agreement: true } : m))
          );
          setAgreements((prev) => [
            {
              id: crypto.randomUUID(),
              channel_id: target.channel_id,
              message_id: target.id,
              pinned_by: profile?.id || 'dev-owner-id',
              agreement_number: prev.length + 1,
              snapshot_original: target.texto_original,
              snapshot_translated: target.texto_traducido || target.texto_original,
              snapshot_language: target.idioma_detectado,
              content_sha256: 'preview-local-sha256',
              note: '',
              pinned_at: new Date().toISOString(),
            },
            ...prev,
          ]);
        }
        return;
      }

      const supabase = getSupabaseClient();
      const { data, error: rpcErr } = await supabase.rpc('pin_message_as_agreement', {
        p_message_id: messageId,
        p_note: '',
      });
      if (rpcErr) throw new Error(rpcErr.message);
      if (data) {
        const ag = data as PinnedAgreement;
        setAgreements((prev) => (prev.some((a) => a.id === ag.id) ? prev : [ag, ...prev]));
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, is_pinned_agreement: true } : m))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error fijando acuerdo');
    } finally {
      setPinningId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        {/* Header & channel tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.chat.title}</h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
              Envío instantáneo con traducción asíncrona en segundo plano y glosario técnico-legal dinámico
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Voice selector */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full apple-card text-xs">
              <span className="text-neutral-600 dark:text-neutral-200">{t.chat.voiceLabel}:</span>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value as TtsVoice)}
                className="bg-transparent font-semibold outline-none cursor-pointer"
              >
                <option value="Kore" className="dark:bg-[#242427]">
                  Kore
                </option>
                <option value="Zephyr" className="dark:bg-[#242427]">
                  Zephyr
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowGlossary(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full apple-card text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-500" />
              <span>
                {t.chat.glossaryBtn} ({glossary.length})
              </span>
            </button>
          </div>
        </div>

        {/* Channel switcher */}
        <div className="inline-flex p-1 rounded-2xl bg-black/6 dark:bg-white/8 gap-1">
          {channels.map((ch) => {
            const active = activeSlug === ch.slug;
            return (
              <button
                key={ch.slug}
                onClick={() => setActiveSlug(ch.slug)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#242427] text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-200 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {t.chat.channels[ch.slug]}
              </button>
            );
          })}
        </div>

        {/* Main 2-column layout: Chat stream + Immutable Minutes panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Chat Column */}
          <div className="lg:col-span-8 apple-card rounded-3xl flex flex-col h-[68vh] min-h-[480px] overflow-hidden">
            {activeChannel && (
              <div className="px-5 py-3 border-b border-black/8 dark:border-white/10 text-xs text-neutral-600 dark:text-neutral-200">
                {lang === 'zh'
                  ? activeChannel.description_zh
                  : lang === 'en'
                    ? activeChannel.description_en || activeChannel.description_es
                    : activeChannel.description_es}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-neutral-600 dark:text-neutral-200 text-center px-6">
                  {t.chat.emptyChannel}
                </div>
              ) : (
                messages.map((msg) => {
                  const sender = profilesMap[msg.sender_id];
                  const isMine = msg.sender_id === profile?.id;
                  const showOrig = Boolean(expandedOriginals[msg.id]);
                  const isPending =
                    msg.translation_status === 'pending' ||
                    msg.translation_status === 'processing';
                  const isFailed = msg.translation_status === 'failed';

                  const primaryText = isPending
                    ? msg.texto_original
                    : msg.translations?.[lang] ||
                      (msg.idioma_detectado === lang
                        ? msg.texto_original
                        : msg.texto_traducido || msg.texto_original);

                  const secondaryText =
                    primaryText !== msg.texto_original ? msg.texto_original : msg.texto_traducido;

                  const hasTranslation = Boolean(
                    !isPending && (msg.texto_traducido || msg.translations?.zh || msg.translations?.en)
                  );

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col animate-appear ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-2 mb-1 px-1">
                        <span className="text-[13px] font-semibold">
                          {sender?.full_name ?? 'Colaborador'}
                        </span>
                        <span className="text-[12px] text-neutral-600 dark:text-neutral-300 uppercase">
                          {sender?.role ?? ''} · {msg.idioma_detectado.toUpperCase()}→
                          {msg.target_language.toUpperCase()}
                        </span>
                        <span className="text-[12px] text-neutral-600 dark:text-neutral-300">
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div
                        className={`max-w-[92%] sm:max-w-[82%] rounded-2xl p-4 space-y-2.5 ${
                          isMine
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                            : 'bg-black/5 dark:bg-white/8'
                        }`}
                      >
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{primaryText}</p>

                        {/* Async Translation Status / AI-Assisted Disclosure Label */}
                        {isPending && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] opacity-80">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Traduciendo en segundo plano (ES/EN/ZH) con glosario iCLOM...</span>
                          </div>
                        )}

                        {isFailed && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] text-amber-400">
                            <Clock className="w-3 h-3" />
                            <span>
                              Traducción automática pendiente de reintento
                              {msg.translation_error ? `: ${msg.translation_error}` : ''}
                            </span>
                          </div>
                        )}

                        {hasTranslation && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-current/12">
                            <span className="inline-flex items-center gap-1 text-[11px] opacity-85 font-medium">
                              <Sparkles className="w-3 h-3 text-blue-400 shrink-0" />
                              <span>Traducción automática asistida por IA</span>
                            </span>

                            {secondaryText && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOriginals((prev) => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-[12px] opacity-90 hover:opacity-100 cursor-pointer"
                              >
                                {showOrig ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                                <span>{showOrig ? t.chat.hideOriginal : t.chat.showOriginal}</span>
                              </button>
                            )}
                          </div>
                        )}

                        {showOrig && secondaryText && (
                          <div className="pt-2 border-t border-current/15 text-xs opacity-95 leading-relaxed whitespace-pre-wrap">
                            {secondaryText}
                          </div>
                        )}

                        {/* Actions: Audio Player + Pin as Agreement */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {msg.translated_audio_path && (
                            <div className="text-neutral-900 dark:text-white">
                              <AudioPlayer
                                storagePath={msg.translated_audio_path}
                                initialUrl={freshAudioUrls[msg.id] ?? null}
                                label={`${t.chat.playAudio} (${msg.tts_voice})`}
                              />
                            </div>
                          )}

                          {msg.is_pinned_agreement ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[13px] font-semibold">
                              <ShieldCheck className="w-3 h-3" />
                              {t.chat.pinnedBadge}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={pinningId === msg.id || isPending}
                              onClick={() => handlePinAgreement(msg.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-300 hover:bg-blue-500/25 text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <Pin className="w-3 h-3" />
                              <span>{t.chat.pinAgreement}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {error && (
              <div className="px-4 py-2 bg-amber-500/12 text-amber-500 text-xs border-t border-amber-500/20">
                {error}
              </div>
            )}

            {/* Instant Non-Blocking Composer */}
            <form
              onSubmit={handleTextSubmit}
              className="p-3 sm:p-4 border-t border-black/8 dark:border-white/10 flex items-center gap-2"
            >
              <VoiceRecorder
                disabled={recordingBusy}
                onRecorded={(audioBase64, mimeType) => handleAudioSend(audioBase64, mimeType)}
              />

              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t.chat.placeholder}
                className="flex-1 px-4 py-2.5 rounded-full bg-black/5 dark:bg-white/8 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
              />

              <button
                type="submit"
                disabled={!textInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{t.chat.send}</span>
              </button>
            </form>
          </div>

          {/* Side Panel: Immutable Minutes ("Actas Inmutables") */}
          <div className="lg:col-span-4 apple-card rounded-3xl p-5 flex flex-col max-h-[68vh]">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/10">
              <div>
                <h2 className="text-sm font-semibold tracking-tight">{t.chat.minutesTitle}</h2>
                <p className="text-[13px] text-neutral-600 dark:text-neutral-200">
                  {t.chat.minutesSubtitle}
                </p>
              </div>
              {agreements.length > 0 && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  title={t.chat.printMinutes}
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto pt-3 space-y-3">
              {agreements.length === 0 ? (
                <p className="text-xs text-neutral-600 dark:text-neutral-200 leading-relaxed py-6 text-center">
                  {t.chat.minutesEmpty}
                </p>
              ) : (
                agreements.map((ag) => (
                  <div
                    key={ag.id}
                    className="p-3.5 rounded-2xl bg-black/4 dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-1.5 animate-appear"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[12px] font-semibold">
                        ACTA-{String(ag.agreement_number).padStart(3, '0')}
                      </span>
                      <span className="text-[12px] text-neutral-600 dark:text-neutral-300">
                        {new Date(ag.pinned_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs font-medium leading-relaxed">{ag.snapshot_original}</p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-200 leading-relaxed border-t border-black/6 dark:border-white/8 pt-1.5">
                      {ag.snapshot_translated}
                    </p>
                    <div className="text-[12px] font-mono text-neutral-600 dark:text-neutral-300 truncate">
                      SHA-256: {ag.content_sha256}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Technical-Legal Glossary Modal */}
      {showGlossary && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="apple-card w-full max-w-xl max-h-[85vh] flex flex-col rounded-3xl p-6 animate-modal">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-semibold">
                  Glosario Técnico-Legal Dinámico (Inyectado en IA)
                </h3>
                <p className="text-xs text-neutral-500">
                  El motor de traducción aplica obligatoriamente estas equivalencias ES · EN · ZH.
                </p>
              </div>
              <button
                onClick={() => setShowGlossary(false)}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {canManageGlossary && (
              <form
                onSubmit={handleAddGlossaryTerm}
                className="mb-4 p-3 rounded-2xl bg-black/4 dark:bg-white/5 border border-black/8 dark:border-white/10 grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <input
                  type="text"
                  required
                  value={newTermEs}
                  onChange={(e) => setNewTermEs(e.target.value)}
                  placeholder="Término ES"
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-xs outline-none"
                />
                <input
                  type="text"
                  required
                  value={newTermEn}
                  onChange={(e) => setNewTermEn(e.target.value)}
                  placeholder="Term EN"
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-xs outline-none"
                />
                <input
                  type="text"
                  required
                  value={newTermZh}
                  onChange={(e) => setNewTermZh(e.target.value)}
                  placeholder="中文术语"
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-xs outline-none"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newTermCat}
                    onChange={(e) => setNewTermCat(e.target.value as typeof newTermCat)}
                    className="flex-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-xs outline-none"
                  >
                    <option value="ip">PI</option>
                    <option value="engineering">Ing.</option>
                    <option value="legal">Legal</option>
                    <option value="commercial">Com.</option>
                  </select>
                  <button
                    type="submit"
                    disabled={savingTerm}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    title="Añadir término"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-black/6 dark:divide-white/8">
              {glossary.map((item) => (
                <div
                  key={`${item.es}-${item.zh}`}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-sm">{item.es}</span>
                    <span className="text-neutral-500 ml-2">{item.en}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-md bg-black/6 dark:bg-white/10 text-[10px] uppercase font-semibold">
                      {item.category}
                    </span>
                    <span className="text-blue-500 font-semibold text-sm">{item.zh}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
