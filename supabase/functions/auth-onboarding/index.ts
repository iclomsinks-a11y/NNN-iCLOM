import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { escapeHtml, sanitizeSingleLine, sanitizeTrustedHttpsUrl } from '../_shared/html.ts';
import { getAdminClient } from '../_shared/supabase.ts';

const SUBSECTION_TO_MODULE: Record<string, string> = {
  drafts: 'negotiation',
  signed_contract: 'negotiation',
  nnn_agreements: 'legal',
  ip_patents: 'legal',
  v1_0: 'engineering',
  v2_0: 'engineering',
  titanium_series: 'engineering',
  peripherals: 'engineering',
  pick_tea: 'engineering',
  stone: 'engineering',
  island: 'engineering',
  full_kitchen: 'engineering',
  caravan_yacht: 'engineering',
  bath: 'engineering',
  full_bath: 'engineering',
};

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String((arr[0] % 900000) + 100000);
}

function generateHexToken(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyTurnstileToken(
  token: unknown,
  req: Request
): Promise<{ ok: boolean; error?: string }> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY') ?? '';
  const responseToken = typeof token === 'string' ? token.trim() : '';
  if (!secret || !responseToken) {
    return { ok: false, error: 'Verificación humana requerida.' };
  }

  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', responseToken);
  const remoteIp =
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-client-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (remoteIp) {
    form.set('remoteip', remoteIp);
  }

  try {
    const verifyRes = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      }
    );
    const data = await verifyRes.json().catch(() => null);
    if (!verifyRes.ok || !data?.success) {
      return { ok: false, error: 'Verificación humana inválida o caducada.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'No se pudo validar la verificación humana.' };
  }
}

async function sendPasswordResetEmail(params: {
  to: string;
  fullName: string;
  code: string;
  resetUrl: string;
  appBaseUrl: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail =
    Deno.env.get('RESEND_FROM_EMAIL') ?? 'notificaciones@gestarian.com';
  if (!apiKey) {
    return { ok: false, error: 'RESEND_API_KEY no configurada.' };
  }

  const formattedCode = `${params.code.slice(0, 3)} ${params.code.slice(3)}`;
  const safeName = escapeHtml(sanitizeSingleLine(params.fullName, 120));
  const safeCode = escapeHtml(formattedCode);
  const safeResetHref = escapeHtml(sanitizeTrustedHttpsUrl(params.resetUrl, params.appBaseUrl));

  const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:32px 16px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;color:#1d1d1f;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e5e5ea;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px 20px;border-bottom:1px solid #f2f2f7;">
        <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#6e6e73;font-weight:600;">NNNiCLOM · iCLOM Executive Vault</div>
        <div style="margin-top:10px;display:inline-block;padding:4px 10px;border-radius:999px;background:#1c1c1e;color:#ffffff;font-size:11px;font-weight:600;">
          Restablecimiento de Contraseña · 重置登录密码
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#1d1d1f;">Hola, ${safeName}</h1>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#3a3a3c;">
          Hemos recibido una solicitud para definir una nueva contraseña en tu cuenta de <strong>NNNiCLOM</strong>. Usa este código de verificación (válido 15 minutos):
        </p>
        <p style="margin:0 0 18px;font-size:13px;line-height:1.65;color:#6e6e73;">
          我们已收到您重置 <strong>NNNiCLOM</strong> 登录密码的请求，请使用下方 6 位验证码（15 分钟内有效）：
        </p>
        <div style="margin:0 0 22px;padding:16px 20px;background:#f5f5f7;border-radius:14px;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:28px;font-weight:700;letter-spacing:0.22em;color:#1d1d1f;">
          ${safeCode}
        </div>
        <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#48484a;">
          También puedes abrir directamente el formulario para escribir tu nueva contraseña pulsando este botón:
        </p>
        <a href="${safeResetHref}" style="display:inline-block;padding:12px 24px;background:#1c1c1e;color:#ffffff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
          Restablecer contraseña · 重置密码
        </a>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 32px;background:#fafafa;border-top:1px solid #f2f2f7;font-size:11px;color:#8e8e93;">
        Si no solicitaste este cambio, ignora este mensaje · nnniclom.gestarian.com
      </td>
    </tr>
  </table>
</body>
</html>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `NNNiCLOM <${fromEmail}>`,
      to: [params.to],
      subject: `[NNNiCLOM] Código para restablecer tu contraseña (${formattedCode}) · 重置密码验证码`,
      html,
    }),
  });

  const txt = await res.text();
  if (!res.ok) {
    return { ok: false, error: `Resend HTTP ${res.status}: ${txt}` };
  }
  return { ok: true };
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const ownerEmail = (Deno.env.get('OWNER_EMAIL') ?? 'iclomsinks@gmail.com').trim().toLowerCase();
    const body = await req.json();
    const action = String(body?.action ?? '');

    if (action === 'check_status') {
      const inviteToken = typeof body?.invite_token === 'string' ? body.invite_token.trim() : '';

      const { count } = await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'owner');

      let inviteInfo = null;
      if (inviteToken) {
        const { data: inv } = await admin
          .from('invitations')
          .select('email, full_name, company, role, status, expires_at')
          .eq('token', inviteToken)
          .maybeSingle();
        inviteInfo = inv;
      }

      return jsonResponse(req, {
        ok: true,
        owner_initialized: (count ?? 0) > 0,
        owner_email_hint: (count ?? 0) === 0 ? ownerEmail : null,
        invite: inviteInfo,
      });
    }

    if (action === 'register_with_invite') {
      const mode = String(body?.mode ?? 'invite');
      const email = String(body?.email ?? '').trim().toLowerCase();
      const password = String(body?.password ?? '');
      const fullName = String(body?.full_name ?? '').trim();
      const preferredLanguage =
        body?.preferred_language === 'zh'
          ? 'zh'
          : body?.preferred_language === 'en'
          ? 'en'
          : 'es';

      if (!email || password.length < 8) {
        return jsonResponse(req, { ok: false, error: 'Email válido y contraseña (mínimo 8 caracteres) obligatorios.' }, 400);
      }

      if (mode === 'owner_bootstrap') {
        if (email !== ownerEmail) {
          return jsonResponse(req, { ok: false, error: 'Email no autorizado para inicialización de Propietario.' }, 403);
        }

        const { count } = await admin
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'owner');

        if ((count ?? 0) > 0) {
          return jsonResponse(req, { ok: false, error: 'El Propietario ya está inicializado. Inicia sesión.' }, 409);
        }

        const ownerName = fullName || 'Juan Antonio Abelló Jiménez';
        const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: ownerName },
        });

        if (authErr || !createdUser?.user) {
          return jsonResponse(req, { ok: false, error: authErr?.message ?? 'Error creando usuario propietario.' }, 400);
        }

        const { error: profErr } = await admin.from('profiles').insert({
          id: createdUser.user.id,
          email,
          full_name: ownerName,
          company: 'iCLOM',
          role: 'owner',
          preferred_language: preferredLanguage,
          preferred_voice: 'Kore',
          nda_accepted: true,
          nda_accepted_at: new Date().toISOString(),
          is_active: true,
        });

        if (profErr) {
          return jsonResponse(req, { ok: false, error: profErr.message }, 500);
        }

        return jsonResponse(req, { ok: true, role: 'owner' });
      }

      // Registro por token de invitación: consumo atómico de un solo uso ligado al email y TTL de 48h
      const inviteToken = String(body?.invite_token ?? '').trim();
      if (!inviteToken) {
        return jsonResponse(req, { ok: false, error: 'Se requiere token de invitación válido.' }, 400);
      }

      const nowIso = new Date().toISOString();
      const { data: inv, error: invErr } = await admin
        .from('invitations')
        .select('*')
        .eq('token', inviteToken)
        .single();

      if (invErr || !inv) {
        return jsonResponse(req, { ok: false, error: 'Invitación no encontrada.' }, 404);
      }

      if (inv.status !== 'pending' || inv.consumed_at) {
        return jsonResponse(req, { ok: false, error: 'Esta invitación ya fue utilizada o revocada.' }, 400);
      }

      if (new Date(inv.expires_at).getTime() < Date.now()) {
        await admin.from('invitations').update({ status: 'expired' }).eq('id', inv.id);
        return jsonResponse(req, { ok: false, error: 'La invitación ha caducado (máximo 48 horas).' }, 400);
      }

      if (inv.email.toLowerCase() !== email) {
        return jsonResponse(req, { ok: false, error: 'El email no coincide con la invitación.' }, 403);
      }

      // Bloqueo atómico optimista para impedir condiciones de carrera / reutilización del token
      const { data: claimedInv, error: claimErr } = await admin
        .from('invitations')
        .update({
          status: 'accepted',
          accepted_at: nowIso,
          consumed_at: nowIso,
        })
        .eq('id', inv.id)
        .eq('status', 'pending')
        .is('consumed_at', null)
        .eq('email', inv.email)
        .gt('expires_at', nowIso)
        .select('id')
        .maybeSingle();

      if (claimErr || !claimedInv) {
        return jsonResponse(
          req,
          { ok: false, error: 'Esta invitación ya fue consumida o caducó.' },
          409
        );
      }

      const resolvedName = sanitizeSingleLine(fullName || inv.full_name, 120);
      const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: resolvedName },
      });

      if (authErr || !createdUser?.user) {
        // Revertir estado a pending únicamente si la creación en Auth falló antes de crear usuario
        await admin
          .from('invitations')
          .update({ status: 'pending', accepted_at: null, consumed_at: null })
          .eq('id', inv.id);
        return jsonResponse(req, { ok: false, error: authErr?.message ?? 'Error creando cuenta.' }, 400);
      }

      const { error: profErr } = await admin.from('profiles').insert({
        id: createdUser.user.id,
        email,
        full_name: resolvedName,
        company: inv.company || '',
        role: inv.role,
        preferred_language: preferredLanguage,
        preferred_voice: preferredLanguage === 'zh' ? 'Zephyr' : 'Kore',
        nda_accepted: inv.role === 'owner',
        mfa_enforced: inv.role === 'owner' || inv.role === 'partner',
        invited_by: inv.invited_by,
        is_active: true,
      });

      if (profErr) {
        return jsonResponse(req, { ok: false, error: profErr.message }, 500);
      }

      if (Array.isArray(inv.default_folders) && inv.default_folders.length > 0) {
        const rows = inv.default_folders
          .filter((sub: string) => SUBSECTION_TO_MODULE[sub])
          .map((sub: string) => ({
            user_id: createdUser.user.id,
            module: SUBSECTION_TO_MODULE[sub],
            subsection: sub,
            can_read: true,
            can_upload: inv.role === 'partner' || inv.role === 'legal' || inv.role === 'engineer',
            can_delete: false,
            granted_by: inv.invited_by,
          }));
        if (rows.length > 0) {
          await admin.from('folder_permissions').upsert(rows, { onConflict: 'user_id,module,subsection' });
        }
      }

      await admin
        .from('invitations')
        .update({ consumed_by: createdUser.user.id })
        .eq('id', inv.id);

      return jsonResponse(req, { ok: true, role: inv.role });
    }

    if (action === 'request_password_reset') {
      const email = String(body?.email ?? '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return jsonResponse(req, { ok: false, error: 'Introduce un correo electrónico válido.' }, 400);
      }

      const captchaCheck = await verifyTurnstileToken(body?.captcha_token, req);
      if (!captchaCheck.ok) {
        return jsonResponse(
          req,
          { ok: false, error: captchaCheck.error ?? 'Verificación humana requerida.' },
          403
        );
      }

      const windowStart = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { count: recentCount } = await admin
        .from('password_reset_tokens')
        .select('id', { count: 'exact', head: true })
        .ilike('email', email)
        .gte('created_at', windowStart);

      if ((recentCount ?? 0) >= 4) {
        return jsonResponse(
          req,
          { ok: false, error: 'Demasiadas solicitudes. Espera unos minutos.' },
          429
        );
      }

      const { data: userProfile } = await admin
        .from('profiles')
        .select('id, email, full_name, is_active')
        .ilike('email', email)
        .eq('is_active', true)
        .maybeSingle();

      if (userProfile?.id) {
        await admin
          .from('password_reset_tokens')
          .update({ used_at: new Date().toISOString() })
          .eq('user_id', userProfile.id)
          .is('used_at', null);

        const code = generateSixDigitCode();
        const linkToken = generateHexToken(32);
        const [codeHash, linkTokenHash] = await Promise.all([
          sha256Hex(code),
          sha256Hex(linkToken),
        ]);
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

        const { error: insertErr } = await admin
          .from('password_reset_tokens')
          .insert({
            user_id: userProfile.id,
            email: userProfile.email.toLowerCase(),
            code_hash: codeHash,
            link_token_hash: linkTokenHash,
            attempts: 0,
            expires_at: expiresAt,
          });

        if (insertErr) {
          return jsonResponse(req, { ok: false, error: insertErr.message }, 500);
        }

        const appUrl = (
          Deno.env.get('APP_URL') ?? 'https://nnniclom.gestarian.com'
        ).replace(/\/+$/, '');
        const resetUrl = `${appUrl}/login?reset_token=${encodeURIComponent(
          linkToken
        )}&email=${encodeURIComponent(userProfile.email.toLowerCase())}`;

        const mailRes = await sendPasswordResetEmail({
          to: userProfile.email.toLowerCase(),
          fullName: userProfile.full_name || userProfile.email,
          code,
          resetUrl,
          appBaseUrl: appUrl,
        });

        if (!mailRes.ok) {
          return jsonResponse(
            req,
            { ok: false, error: mailRes.error ?? 'Error enviando correo de recuperación.' },
            500
          );
        }
      }

      return jsonResponse(req, { ok: true });
    }

    if (action === 'confirm_password_reset') {
      const email = String(body?.email ?? '').trim().toLowerCase();
      const newPassword = String(body?.new_password ?? '');
      const confirmPassword = String(body?.confirm_password ?? '');
      const rawCode = String(body?.code ?? '').replace(/\s+/g, '').trim();
      const rawResetToken = String(body?.reset_token ?? '').trim();

      if (!email || !email.includes('@')) {
        return jsonResponse(req, { ok: false, error: 'Introduce tu correo electrónico.' }, 400);
      }

      if (newPassword.length < 8) {
        return jsonResponse(
          req,
          { ok: false, error: 'La nueva contraseña debe tener al menos 8 caracteres.' },
          400
        );
      }

      if (newPassword !== confirmPassword) {
        return jsonResponse(
          req,
          { ok: false, error: 'Las contraseñas no coinciden.' },
          400
        );
      }

      if (!rawResetToken && !/^\d{6}$/.test(rawCode)) {
        return jsonResponse(
          req,
          { ok: false, error: 'Introduce el código de 6 dígitos enviado a tu correo.' },
          400
        );
      }

      const nowIso = new Date().toISOString();
      const { data: tokenRow, error: tokenErr } = await admin
        .from('password_reset_tokens')
        .select('*')
        .ilike('email', email)
        .is('used_at', null)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (tokenErr || !tokenRow) {
        return jsonResponse(
          req,
          { ok: false, error: 'El código ha caducado o no es válido. Solicita uno nuevo.' },
          400
        );
      }

      if (Number(tokenRow.attempts ?? 0) >= 5) {
        await admin
          .from('password_reset_tokens')
          .update({ used_at: nowIso })
          .eq('id', tokenRow.id);
        return jsonResponse(
          req,
          { ok: false, error: 'Demasiados intentos fallidos. Solicita un nuevo código.' },
          429
        );
      }

      const candidateHash = rawResetToken
        ? await sha256Hex(rawResetToken)
        : await sha256Hex(rawCode);
      const expectedHash = rawResetToken
        ? String(tokenRow.link_token_hash ?? '')
        : String(tokenRow.code_hash ?? '');

      if (!timingSafeEqualHex(candidateHash, expectedHash)) {
        await admin
          .from('password_reset_tokens')
          .update({ attempts: Number(tokenRow.attempts ?? 0) + 1 })
          .eq('id', tokenRow.id);
        return jsonResponse(
          req,
          { ok: false, error: 'Código de verificación incorrecto.' },
          400
        );
      }

      const { data: consumedRow, error: consumeErr } = await admin
        .from('password_reset_tokens')
        .update({ used_at: nowIso })
        .eq('id', tokenRow.id)
        .is('used_at', null)
        .select('id')
        .maybeSingle();

      if (consumeErr || !consumedRow) {
        return jsonResponse(
          req,
          { ok: false, error: 'El código ya fue utilizado. Solicita uno nuevo.' },
          409
        );
      }

      const { error: updateAuthErr } = await admin.auth.admin.updateUserById(
        tokenRow.user_id,
        { password: newPassword }
      );

      if (updateAuthErr) {
        return jsonResponse(
          req,
          { ok: false, error: updateAuthErr.message },
          500
        );
      }

      return jsonResponse(req, { ok: true });
    }

    return jsonResponse(req, { ok: false, error: 'Acción inválida.' }, 400);
  } catch (err) {
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error en auth-onboarding' },
      500
    );
  }
});
