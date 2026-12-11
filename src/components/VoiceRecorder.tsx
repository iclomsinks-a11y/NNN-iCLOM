'use client';

import React, { useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';

interface VoiceRecorderProps {
  disabled?: boolean;
  onRecorded: (audioBase64: string, mimeType: string) => void;
}

export function VoiceRecorder({ disabled, onRecorded }: VoiceRecorderProps) {
  const { t } = useI18n();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : 'audio/webm';

      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result ?? '');
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          if (base64) {
            onRecorded(base64, recorder.mimeType || 'audio/webm');
          }
        };
        reader.readAsDataURL(blob);
      };

      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      alert('No se pudo acceder al micrófono.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  if (recording) {
    return (
      <button
        type="button"
        onClick={stopRecording}
        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-red-500 text-white text-xs font-semibold animate-pulse cursor-pointer"
      >
        <Square className="w-3.5 h-3.5 fill-current" />
        <span>
          {t.chat.recordStop} ({seconds}s)
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={startRecording}
      title={t.chat.recordStart}
      className="p-2.5 rounded-full bg-black/6 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 disabled:opacity-40 transition-colors cursor-pointer"
    >
      <Mic className="w-4 h-4" />
    </button>
  );
}
