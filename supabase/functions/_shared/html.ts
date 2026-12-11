/**
 * Utilidades compartidas de saneamiento HTML y validación de URLs
 * para prevenir inyección HTML / Phishing en correos y respuestas.
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
  '/': '&#x2F;',
};

export function stripControlChars(input: unknown): string {
  return String(input ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
}

export function sanitizeSingleLine(input: unknown, maxLength = 140): string {
  return stripControlChars(input).replace(/\s+/g, ' ').slice(0, maxLength);
}

export function escapeHtml(input: unknown): string {
  return stripControlChars(input).replace(/[&<>"'`/]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function sanitizeTrustedHttpsUrl(rawUrl: string, expectedBaseUrl: string): string {
  const expected = new URL(expectedBaseUrl);
  const parsed = new URL(rawUrl);

  if (parsed.protocol !== 'https:' || parsed.origin !== expected.origin) {
    throw new Error('URL de destino fuera del dominio autorizado.');
  }

  return parsed.toString();
}
