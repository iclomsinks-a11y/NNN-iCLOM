import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import {
  escapeHtml,
  sanitizeSingleLine,
  sanitizeTrustedHttpsUrl,
} from '../_shared/html.ts';
import {
  extractClientIp,
  getAdminClient,
  requireAuthenticatedProfile,
  ResponseError,
} from '../_shared/supabase.ts';

const INVITE_TTL_HOURS = 48;
const ALLOWED_ROLES = new Set(['owner', 'partner', 'legal', 'engineer']);
const ALLOWED_FOLDERS = new Set([
  'drafts',
  'signed_contract',
  'nnn_agreements',
  'ip_patents',
  'v1_0',
  'v2_0',
  'titanium_series',
  'peripherals',
  'pick_tea',
  'stone',
  'island',
  'full_kitchen',
  'caravan_yacht',
  'bath',
  'full_bath',
]);

function generateSecureInviteToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sendInviteEmail(params: {
  to: string;
  inviteeName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
  expiresAtIso: string;
  appBaseUrl: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const apiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'notificaciones@gestarian.com';
  if (!apiKey) return { ok: false, error: 'RESEND_API_KEY no configurada.' };

  const roleLabels: Record<string, { es: string; zh: string }> = {
    owner: { es: 'Propietario (Owner)', zh: '所有者 (Owner)' },
    partner: { es: 'Socio (Partner)', zh: '合作伙伴 (Partner)' },
    legal: { es: 'Legal', zh: '法务 (Legal)' },
    engineer: { es: 'Ingeniero', zh: '工程师 (Engineer)' },
  };
  const label = roleLabels[params.role] ?? { es: 'Colaborador', zh: '协作者' };

  // Escapado HTML estricto contra inyección HTML / Phishing en todas las variables dinámicas
  const safeInviteeName = escapeHtml(sanitizeSingleLine(params.inviteeName, 120));
  const safeInviterName = escapeHtml(sanitizeSingleLine(params.inviterName, 120));
  const safeRoleEs = escapeHtml(label.es);
  const safeRoleZh = escapeHtml(label.zh);
  const safeRecipientEmail = escapeHtml(params.to);
  const safeExpiresText = escapeHtml(params.expiresAtIso.replace('T', ' ').slice(0, 16) + ' UTC');
  const validatedUrl = sanitizeTrustedHttpsUrl(params.inviteUrl, params.appBaseUrl);
  const safeInviteHref = escapeHtml(validatedUrl);

  const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:32px 16px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;color:#1d1d1f;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e5e5ea;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px 20px;border-bottom:1px solid #f2f2f7;">
        <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#6e6e73;font-weight:600;">NNNiCLOM · iCLOM Executive Vault</div>
        <div style="margin-top:10px;display:inline-block;padding:4px 10px;border-radius:999px;background:#1c1c1e;color:#ffffff;font-size:11px;font-weight:600;">
          Invitación Confidencial · 机密系统邀请
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#1d1d1f;">Bienvenido a NNNiCLOM, ${safeInviteeName}</h1>
        <h2 style="margin:0 0 18px;font-size:16px;font-weight:500;color:#48484a;">欢迎加入 NNNiCLOM 保密协作平台</h2>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#3a3a3c;">
          ${safeInviterName} te ha invitado con el rol <strong>${safeRoleEs}</strong>. Antes del primer acceso a documentación técnica deberás aceptar y firmar digitalmente el Acuerdo NNN.
        </p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#6e6e73;">
          ${safeInviterName} 邀请您以 <strong>${safeRoleZh}</strong> 身份加入。首次访问工程技术文件前，需在线电子签署 NNN 保密协议。
        </p>
        <div style="margin:0 0 22px;padding:12px 14px;background:#f5f5f7;border-radius:12px;font-size:12px;line-height:1.55;color:#48484a;">
          <strong>Seguridad del enlace / 链接安全说明:</strong><br/>
          • Uso único e intransferible vinculado exclusivamente a <strong>${safeRecipientEmail}</strong>.<br/>
          • Caducidad estricta de <strong>48 horas</strong> (expira: ${safeExpiresText}).
        </div>
        <a href="${safeInviteHref}" style="display:inline-block;padding:12px 24px;background:#1c1c1e;color:#ffffff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
          Activar Cuenta · 激活账号
        </a>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 32px;background:#fafafa;border-top:1px solid #f2f2f7;font-size:11px;color:#8e8e93;">
        Enlace personal de un solo uso (48h) · nnniclom.gestarian.com
      </td>
    </tr>
  </table>
</body>
</html>`;

  const subject = sanitizeSingleLine(
    `[NNNiCLOM] Invitación de acceso confidencial (${label.es}) · 机密协作邀请`,
    180
  );

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `NNNiCLOM <${fromEmail}>`,
      to: [params.to],
      subject,
      html,
    }),
  });

  const txt = await res.text();
  if (!res.ok) return { ok: false, error: `Resend HTTP ${res.status}: ${txt}` };
  try {
    return { ok: true, id: JSON.parse(txt).id };
  } catch {
    return { ok: true };
  }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const { userId, profile } = await requireAuthenticatedProfile(req, admin, {
      requireMfaForRoles: ['owner', 'partner'],
    });

    if (profile.role !== 'owner' && profile.role !== 'partner') {
      return jsonResponse(req, { ok: false, error: 'Solo Owner o Partner pueden invitar colaboradores.' }, 403);
    }

    const body = await req.json();
    const email = sanitizeSingleLine(body?.email, 160).toLowerCase();
    const fullName = sanitizeSingleLine(body?.full_name, 120);
    const company = sanitizeSingleLine(body?.company, 120);
    const role = sanitizeSingleLine(body?.role || 'engineer', 30);
    const rawFolders: unknown[] = Array.isArray(body?.default_folders) ? body.default_folders : [];
    const defaultFolders = rawFolders
      .map((f) => String(f ?? '').trim())
      .filter((f) => ALLOWED_FOLDERS.has(f));

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email) || !fullName) {
      return jsonResponse(req, { ok: false, error: 'Email válido y nombre completo son obligatorios.' }, 400);
    }

    if (!ALLOWED_ROLES.has(role)) {
      return jsonResponse(req, { ok: false, error: 'Rol inválido.' }, 400);
    }

    if (profile.role === 'partner' && !['legal', 'engineer'].includes(role)) {
      return jsonResponse(req, { ok: false, error: 'Partner solo puede invitar roles Legal o Engineer.' }, 403);
    }

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .ilike('email', email)
      .maybeSingle();

    if (existingProfile) {
      return jsonResponse(req, { ok: false, error: 'Este usuario ya tiene una cuenta activa en NNNiCLOM.' }, 409);
    }

    // Revocar cualquier invitación pendiente previa para este mismo correo antes de emitir la nueva
    await admin
      .from('invitations')
      .update({ status: 'revoked' })
      .eq('email', email)
      .eq('status', 'pending');

    // Caducidad estricta de 48 horas y token criptográfico de un solo uso (256 bits)
    const token = generateSecureInviteToken();
    const expiresAtIso = new Date(Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000).toISOString();

    const { data: inv, error: invErr } = await admin
      .from('invitations')
      .insert({
        email,
        full_name: fullName,
        company,
        role,
        default_folders: defaultFolders,
        invited_by: userId,
        token,
        status: 'pending',
        expires_at: expiresAtIso,
      })
      .select('*')
      .single();

    if (invErr || !inv) {
      return jsonResponse(req, { ok: false, error: invErr?.message ?? 'Error creando invitación.' }, 500);
    }

    const appBaseUrl = (Deno.env.get('APP_URL') ?? 'https://nnniclom.gestarian.com').replace(/\/+$/, '');
    const inviteUrl = `${appBaseUrl}/login?invite=${encodeURIComponent(inv.token)}&email=${encodeURIComponent(email)}`;

    const emailRes = await sendInviteEmail({
      to: email,
      inviteeName: fullName,
      inviterName: profile.full_name,
      role,
      inviteUrl,
      expiresAtIso,
      appBaseUrl,
    });

    await admin.from('security_audit_logs').insert({
      actor_id: userId,
      event_type: 'invitation_created',
      client_ip: extractClientIp(req),
      details: {
        invitation_id: inv.id,
        target_email: email,
        role,
        expires_at: expiresAtIso,
        email_sent: emailRes.ok,
      },
    });

    return jsonResponse(req, {
      ok: true,
      invitation: inv,
      invite_url: inviteUrl,
      expires_at: expiresAtIso,
      email_sent: emailRes.ok,
      email_warning: emailRes.error ?? null,
    });
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en invite-collaborator' },
      500
    );
  }
});
