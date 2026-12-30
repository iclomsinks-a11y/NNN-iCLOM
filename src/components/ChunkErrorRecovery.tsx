'use client';

import { useEffect } from 'react';

const RELOAD_GUARD_KEY = 'iclom_chunk_reload_ts';
const RELOAD_COOLDOWN_MS = 12000;

function isChunkError(err: unknown): boolean {
  if (!err) return false;
  const name = typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : '';
  const msg =
    typeof err === 'object' && 'message' in err
      ? String((err as { message?: unknown }).message)
      : String(err);
  return (
    name === 'ChunkLoadError' ||
    /ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module/i.test(msg)
  );
}

function attemptSingleChunkRecovery() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    const now = Date.now();
    if (now - last < RELOAD_COOLDOWN_MS) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
    window.location.reload();
  } catch {
    // Ignore storage access errors
  }
}

export function ChunkErrorRecovery() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      if (isChunkError(event.error) || isChunkError(event.message)) {
        attemptSingleChunkRecovery();
      }
    };

    const onRejection = (event: PromiseRejectionEvent) => {
      if (isChunkError(event.reason)) {
        attemptSingleChunkRecovery();
      }
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return null;
}
