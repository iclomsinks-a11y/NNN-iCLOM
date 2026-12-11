import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let browserClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(
      supabaseUrl || 'https://placeholder.supabase.co',
      supabaseAnonKey || 'placeholder-anon-key',
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }
  return browserClient;
}

async function buildAuthHeaders(requireAuth: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: supabaseAnonKey,
  };

  if (requireAuth) {
    const supabase = getSupabaseClient();
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

export async function callEdgeFunction<TResponse = Record<string, unknown>>(
  functionName: string,
  payload: Record<string, unknown>,
  requireAuth = true
): Promise<TResponse> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en Secrets para conectar con Supabase.'
    );
  }

  const headers = await buildAuthHeaders(requireAuth);

  const res = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `Error en ${functionName} (${res.status})`);
  }

  return data as TResponse;
}

export interface BinaryEdgeResponse {
  blob: Blob;
  bytes: Uint8Array;
  contentType: string;
  watermarkStamp: string;
  fileName: string;
}

/**
 * Fetches server-watermarked PDFs or audited binary assets directly from an Edge Function.
 * Clean Storage signed URLs are never exposed to the browser for protected PDFs.
 */
export async function fetchEdgeFunctionBinary(
  functionName: string,
  payload: Record<string, unknown>,
  requireAuth = true
): Promise<BinaryEdgeResponse> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en Secrets para conectar con Supabase.'
    );
  }

  const headers = await buildAuthHeaders(requireAuth);

  const res = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  if (!res.ok || contentType.includes('application/json')) {
    const errPayload = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(errPayload?.error || `Error en ${functionName} (${res.status})`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const blob = new Blob([bytes], { type: contentType });
  const rawStamp = res.headers.get('x-watermark-stamp');
  let watermarkStamp = 'CONFIDENCIAL iCLOM';
  if (rawStamp) {
    try {
      watermarkStamp = decodeURIComponent(rawStamp);
    } catch {
      watermarkStamp = rawStamp;
    }
  }

  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || 'document.pdf';

  return {
    blob,
    bytes,
    contentType,
    watermarkStamp,
    fileName,
  };
}
