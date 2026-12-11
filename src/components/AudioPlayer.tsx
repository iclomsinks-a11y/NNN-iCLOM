'use client';

import React, { useState } from 'react';
import { Loader2, Pause, Play, Volume2 } from 'lucide-react';
import { callEdgeFunction } from '@/lib/supabase';

interface AudioPlayerProps {
  storagePath: string;
  label: string;
  initialUrl?: string | null;
}

export function AudioPlayer({ storagePath, label, initialUrl = null }: AudioPlayerProps) {
  const [audioUrl, setAudioUrl] = useState<string | null>(initialUrl);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  const handleToggle = async () => {
    if (audioEl && playing) {
      audioEl.pause();
      setPlaying(false);
      return;
    }

    let url = audioUrl;
    if (!url) {
      setLoading(true);
      try {
        const res = await callEdgeFunction<{ ok: boolean; signed_url: string }>('vault-signed-url', {
          action: 'read_chat_audio',
          storage_path: storagePath,
        });
        url = res.signed_url;
        setAudioUrl(url);
      } catch {
        setLoading(false);
        return;
      }
      setLoading(false);
    }

    const player = audioEl ?? new Audio(url);
    if (!audioEl) {
      player.onended = () => setPlaying(false);
      setAudioEl(player);
    }
    try {
      await player.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/6 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-xs font-medium transition-colors cursor-pointer"
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : playing ? (
        <Pause className="w-3.5 h-3.5 text-blue-500" />
      ) : (
        <Play className="w-3.5 h-3.5 text-blue-500" />
      )}
      <Volume2 className="w-3.5 h-3.5 opacity-70" />
      <span>{label}</span>
    </button>
  );
}
