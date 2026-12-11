export interface Env {
  SUPABASE_UPSTREAM?: string;
}

const DEFAULT_SUPABASE_UPSTREAM = 'https://ukfixpvrfdmgsxhwklsk.supabase.co';

const ALLOWED_ORIGINS = new Set([
  'https://nnniclom.gestarian.com',
  'https://nnniclom-gestarian.web.app',
]);

const STRIP_REQUEST_HEADERS = new Set([
  'host',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-worker',
  'cf-ew-via',
  'cdn-loop',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
]);

function resolveAllowedOrigin(request: Request): string {
  const origin = request.headers.get('origin') ?? '';
  if (ALLOWED_ORIGINS.has(origin)) {
    return origin;
  }
  return 'https://nnniclom.gestarian.com';
}

function applyCorsHeaders(headers: Headers, request: Request): void {
  const allowOrigin = resolveAllowedOrigin(request);
  headers.set('Access-Control-Allow-Origin', allowOrigin);
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD');
  headers.set(
    'Access-Control-Allow-Headers',
    request.headers.get('access-control-request-headers') ||
      'authorization, x-client-info, apikey, content-type, range, prefer, x-upsert, accept-profile, content-profile, tus-resumable, upload-length, upload-metadata, upload-offset, upload-concat, x-http-method-override'
  );
  headers.set(
    'Access-Control-Expose-Headers',
    'content-range, content-length, etag, content-disposition, x-watermark-stamp, x-document-id, location, upload-offset, upload-length, tus-resumable'
  );
  headers.set('Access-Control-Max-Age', '86400');
  headers.set('Vary', 'Origin');
}

function buildUpstreamHeaders(request: Request, upstreamHost: string): Headers {
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  const realClientIp = request.headers.get('cf-connecting-ip');
  if (realClientIp) {
    headers.set('X-Client-IP', realClientIp);
  }
  headers.set('Host', upstreamHost);
  return headers;
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const upstreamBase = (env.SUPABASE_UPSTREAM || DEFAULT_SUPABASE_UPSTREAM).replace(/\/+$/, '');
    const upstreamOriginUrl = new URL(upstreamBase);
    const incomingUrl = new URL(request.url);
    const proxyOrigin = `https://${incomingUrl.host}`;

    // 1. Preflight CORS OPTIONS
    if (request.method === 'OPTIONS') {
      const preflightHeaders = new Headers();
      applyCorsHeaders(preflightHeaders, request);
      return new Response(null, { status: 204, headers: preflightHeaders });
    }

    const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, upstreamOriginUrl.origin);
    const upstreamHeaders = buildUpstreamHeaders(request, upstreamOriginUrl.host);

    // 2. WebSockets (Supabase Realtime)
    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      return fetch(upstreamUrl.toString(), {
        method: request.method,
        headers: upstreamHeaders,
      });
    }

    // 3. Peticiones HTTP normales, Edge Functions y Storage
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    const upstreamResponse = await fetch(upstreamUrl.toString(), {
      method: request.method,
      headers: upstreamHeaders,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const responseHeaders = new Headers(upstreamResponse.headers);

    // Reescribir Location en redirecciones 3xx
    const location = responseHeaders.get('location');
    if (location && location.includes(upstreamOriginUrl.origin)) {
      responseHeaders.set('location', location.replaceAll(upstreamOriginUrl.origin, proxyOrigin));
    }

    applyCorsHeaders(responseHeaders, request);

    // Reescribir URLs firmadas dentro de JSON pequeños (< 512 KB) para que Storage pase por el proxy
    const contentType = (responseHeaders.get('content-type') || '').toLowerCase();
    const contentLength = Number(responseHeaders.get('content-length') || '0');
    if (contentType.includes('application/json') && contentLength < 524288) {
      const rawText = await upstreamResponse.text();
      const rewritten = rawText.replaceAll(upstreamOriginUrl.origin, proxyOrigin);
      responseHeaders.delete('content-length');
      return new Response(rewritten, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    }

    // Streaming directo para binarios (PDFs, modelos CAD 3D, audio WAV)
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  },
};

export default worker;
