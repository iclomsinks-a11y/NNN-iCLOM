import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { escapeHtml, sanitizeSingleLine, sanitizeTrustedHttpsUrl } from '../_shared/html.ts';
import { getAdminClient, requireAuthenticatedProfile, ResponseError } from '../_shared/supabase.ts';

type NotificationEvent = 'technical_drawing_uploaded' | 'negotiation_proposal';

export async function sendResendEmail(params: {
  to: string[];
  subject: string;
  html: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const apiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'notificaciones@gestarian.com';
  if (!apiKey) {
    return { ok: false, error: 'RESEND_API_KEY no configurada.' };
  }
  const uniqueRecipients = Array.from(new Set(params.to.map((e) => e.trim().toLowerCase()).filter(Boolean)));
  if (uniqueRecipients.length === 0) {
    return { ok: true };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `NNNiCLOM <${fromEmail}>`,
      to: uniqueRecipients,
      subject: sanitizeSingleLine(params.subject, 180),
      html: params.html,
    }),
  });

  const txt = await res.text();
  if (!res.ok) {
    return { ok: false, error: `Resend HTTP ${res.status}: ${txt}` };
  }
  try {
    const parsed = JSON.parse(txt);
    return { ok: true, id: parsed.id };
  } catch {
    return { ok: true };
  }
}

export function buildAppleMinimalEmailHtml(opts: {
  badgeEs: string;
  badgeZh: string;
  titleEs: string;
  titleZh: string;
  bodyEsHtml: string;
  bodyZhHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  appBaseUrl: string;
  metaLine?: string;
}): string {
  const safeCtaUrl = escapeHtml(sanitizeTrustedHttpsUrl(opts.ctaUrl, opts.appBaseUrl));
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:32px 16px;background-color:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;color:#1d1d1f;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e5e5ea;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px 20px;border-bottom:1px solid #f2f2f7;">
        <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#6e6e73;font-weight:600;">NNNiCLOM · iCLOM Executive Vault</div>
        <div style="margin-top:10px;display:inline-block;padding:4px 10px;border-radius:999px;background:#1c1c1e;color:#ffffff;font-size:11px;font-weight:600;">
          ${escapeHtml(opts.badgeEs)} · ${escapeHtml(opts.badgeZh)}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;line-height:1.3;color:#1d1d1f;">${escapeHtml(opts.titleEs)}</h1>
        <h2 style="margin:0 0 18px;font-size:16px;font-weight:500;line-height:1.4;color:#48484a;">${escapeHtml(opts.titleZh)}</h2>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#3a3a3c;">${opts.bodyEsHtml}</p>
        <p style="margin:0 0 22px;font-size:14px;line-height:1.65;color:#6e6e73;">${opts.bodyZhHtml}</p>
        ${opts.metaLine ? `<div style="margin:0 0 24px;padding:12px 14px;background:#f5f5f7;border-radius:12px;font-size:12px;color:#48484a;">${escapeHtml(opts.metaLine)}</div>` : ''}
        <a href="${safeCtaUrl}" style="display:inline-block;padding:12px 22px;background:#1c1c1e;color:#ffffff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
          ${escapeHtml(opts.ctaLabel)}
        </a>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 32px;background:#fafafa;border-top:1px solid #f2f2f7;font-size:11px;color:#8e8e93;">
        NNNiCLOM · Confidencial / 机密文件 · nnniclom.gestarian.com
      </td>
    </tr>
  </table>
</body>
</html>`;
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const { userId, profile } = await requireAuthenticatedProfile(req, admin);
    const body = await req.json();
    const event = String(body?.event ?? '') as NotificationEvent;
    const appUrl = (Deno.env.get('APP_URL') ?? 'https://nnniclom.gestarian.com').replace(/\/+$/, '');

    const docTitle = sanitizeSingleLine(body?.document_title ?? 'Documento', 140);
    const subsection = sanitizeSingleLine(body?.subsection ?? '', 40);
    const versionNumber = Math.max(1, Math.floor(Number(body?.version_number ?? 1) || 1));
    const changeNotes = sanitizeSingleLine(body?.change_notes ?? '', 400);
    const safeActor = escapeHtml(profile.full_name);
    const safeDocTitle = escapeHtml(docTitle);

    if (event === 'technical_drawing_uploaded') {
      const { data: recipients } = await admin
        .from('profiles')
        .select('id, email, role')
        .eq('is_active', true)
        .in('role', ['owner', 'partner', 'engineer']);

      const emails = (recipients ?? [])
        .filter((r) => r.id !== userId)
        .map((r) => r.email);

      const html = buildAppleMinimalEmailHtml({
        badgeEs: 'Ingeniería · Nuevo Plano',
        badgeZh: '工程部 · 新技术图纸',
        titleEs: `Nuevo archivo técnico en ${subsection.toUpperCase()}`,
        titleZh: `${subsection.toUpperCase()} 模块已上传新技术文件`,
        bodyEsHtml: `${safeActor} ha subido <strong>${safeDocTitle}</strong> (v${versionNumber}). Recuerda que el acceso a vistas previas queda registrado con marca de agua en servidor.`,
        bodyZhHtml: `${safeActor} 上传了 <strong>${safeDocTitle}</strong>（第 ${versionNumber} 版）。技术预览将自动生成服务器端动态水印并记录访问审计。`,
        metaLine: changeNotes ? `Notas / 变更说明: ${changeNotes}` : undefined,
        ctaLabel: 'Abrir Bóveda de Ingeniería · 打开工程文件库',
        ctaUrl: `${appUrl}/vault/engineering`,
        appBaseUrl: appUrl,
      });

      const sendRes = await sendResendEmail({
        to: emails,
        subject: `[NNNiCLOM] Nuevo plano técnico: ${docTitle} (${subsection.toUpperCase()})`,
        html,
      });

      return jsonResponse(req, { ok: sendRes.ok, notified_count: emails.length, email_id: sendRes.id, warning: sendRes.error });
    }

    if (event === 'negotiation_proposal') {
      const { data: recipients } = await admin
        .from('profiles')
        .select('id, email, role')
        .eq('is_active', true)
        .in('role', ['owner', 'partner', 'legal']);

      const emails = (recipients ?? [])
        .filter((r) => r.id !== userId)
        .map((r) => r.email);

      const html = buildAppleMinimalEmailHtml({
        badgeEs: 'Negociación · Nueva Propuesta',
        badgeZh: '商务谈判 · 新修改提案',
        titleEs: `Modificación propuesta: ${docTitle} (v${versionNumber})`,
        titleZh: `已提交合同修改提案：${docTitle}（第 ${versionNumber} 版）`,
        bodyEsHtml: `${safeActor} ha registrado una nueva propuesta o versión en <strong>Borradores en Negociación</strong>.`,
        bodyZhHtml: `${safeActor} 在 <strong>谈判草案</strong> 中提交了新的版本或修改建议，请查阅并确认。`,
        metaLine: changeNotes ? `Detalle / 修改说明: ${changeNotes}` : undefined,
        ctaLabel: 'Revisar en Negociación · 查看谈判草案',
        ctaUrl: `${appUrl}/vault/negotiation`,
        appBaseUrl: appUrl,
      });

      const sendRes = await sendResendEmail({
        to: emails,
        subject: `[NNNiCLOM] Propuesta en Negociación: ${docTitle} (v${versionNumber})`,
        html,
      });

      return jsonResponse(req, { ok: sendRes.ok, notified_count: emails.length, email_id: sendRes.id, warning: sendRes.error });
    }

    return jsonResponse(req, { ok: false, error: 'Evento de notificación no soportado.' }, 400);
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error enviando notificación' },
      500
    );
  }
});
