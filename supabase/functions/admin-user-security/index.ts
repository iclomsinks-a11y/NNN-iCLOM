import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import {
  extractClientIp,
  getAdminClient,
  requireAuthenticatedProfile,
  ResponseError,
} from '../_shared/supabase.ts';

/**
 * Edge Function privilegiada de seguridad de usuarios (solo Owner).
 * - set_user_active: desactiva usuario, aplica ban inmediato en GoTrue,
 *   invoca admin.auth.admin.signOut(..., 'global') y purga sesiones/refresh tokens en BD.
 * - force_global_signout: revoca globalmente todas las sesiones activas de un usuario.
 */
Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const { userId: actorId, profile: actorProfile } = await requireAuthenticatedProfile(
      req,
      admin,
      { requireMfaForRoles: ['owner'] }
    );

    if (actorProfile.role !== 'owner') {
      return jsonResponse(
        req,
        { ok: false, error: 'Solo el Propietario (Owner) puede ejecutar revocaciones de seguridad.' },
        403
      );
    }

    const body = await req.json();
    const action = String(body?.action ?? '').trim();
    const targetUserId = String(body?.target_user_id ?? '').trim();
    const reason = String(body?.reason ?? '').trim().slice(0, 300);
    const clientIp = extractClientIp(req);

    if (!targetUserId) {
      return jsonResponse(req, { ok: false, error: 'Falta target_user_id.' }, 400);
    }

    if (targetUserId === actorId) {
      return jsonResponse(
        req,
        { ok: false, error: 'No puedes revocar ni desactivar tu propia cuenta Owner.' },
        400
      );
    }

    const { data: targetProfile, error: targetErr } = await admin
      .from('profiles')
      .select('id, email, full_name, role, is_active')
      .eq('id', targetUserId)
      .single();

    if (targetErr || !targetProfile) {
      return jsonResponse(req, { ok: false, error: 'Usuario objetivo no encontrado.' }, 404);
    }

    if (targetProfile.role === 'owner') {
      return jsonResponse(req, { ok: false, error: 'No se permite desactivar una cuenta Owner.' }, 403);
    }

    if (action === 'set_user_active') {
      const nextActive = Boolean(body?.is_active);
      const nowIso = new Date().toISOString();

      const { error: profUpdateErr } = await admin
        .from('profiles')
        .update({
          is_active: nextActive,
          revoked_at: nextActive ? null : nowIso,
        })
        .eq('id', targetUserId);

      if (profUpdateErr) {
        return jsonResponse(req, { ok: false, error: profUpdateErr.message }, 500);
      }

      if (!nextActive) {
        // 1. Bloquear emisión de nuevos tokens o refresh tokens en GoTrue
        const { error: banErr } = await admin.auth.admin.updateUserById(targetUserId, {
          ban_duration: '876000h', // ~100 años (revocación indefinida hasta reactivación explícita)
        });
        if (banErr) {
          return jsonResponse(req, { ok: false, error: `Error aplicando ban en Auth: ${banErr.message}` }, 500);
        }

        // 2. Revocación global inmediata de todas las sesiones activas vía Auth Admin API
        const { error: signOutErr } = await admin.auth.admin.signOut(targetUserId, 'global');

        // 3. Defensa en profundidad: purgar directamente auth.sessions y auth.refresh_tokens en Postgres
        const { error: sqlRevokeErr } = await admin.rpc('revoke_user_sessions', {
          p_user_id: targetUserId,
        });

        await admin.from('security_audit_logs').insert({
          actor_id: actorId,
          target_user_id: targetUserId,
          event_type: 'user_revoked_global_signout',
          client_ip: clientIp,
          details: {
            target_email: targetProfile.email,
            reason: reason || 'Desactivado desde panel de administración',
            admin_signout_error: signOutErr?.message ?? null,
            sql_revoke_error: sqlRevokeErr?.message ?? null,
            jwt_max_ttl_seconds: 900,
          },
        });

        return jsonResponse(req, {
          ok: true,
          target_user_id: targetUserId,
          is_active: false,
          revoked_at: nowIso,
          global_signout_executed: !signOutErr || !sqlRevokeErr,
        });
      }

      // Reactivación explícita
      const { error: unbanErr } = await admin.auth.admin.updateUserById(targetUserId, {
        ban_duration: 'none',
      });
      if (unbanErr) {
        return jsonResponse(req, { ok: false, error: `Error reactivando cuenta: ${unbanErr.message}` }, 500);
      }

      await admin.from('security_audit_logs').insert({
        actor_id: actorId,
        target_user_id: targetUserId,
        event_type: 'user_reactivated',
        client_ip: clientIp,
        details: { target_email: targetProfile.email, reason },
      });

      return jsonResponse(req, {
        ok: true,
        target_user_id: targetUserId,
        is_active: true,
      });
    }

    if (action === 'force_global_signout') {
      const nowIso = new Date().toISOString();
      await admin.from('profiles').update({ revoked_at: nowIso }).eq('id', targetUserId);
      const { error: signOutErr } = await admin.auth.admin.signOut(targetUserId, 'global');
      await admin.rpc('revoke_user_sessions', { p_user_id: targetUserId });

      await admin.from('security_audit_logs').insert({
        actor_id: actorId,
        target_user_id: targetUserId,
        event_type: 'force_global_signout',
        client_ip: clientIp,
        details: {
          target_email: targetProfile.email,
          reason: reason || 'Cierre de sesión forzado por Owner',
          admin_signout_error: signOutErr?.message ?? null,
        },
      });

      return jsonResponse(req, {
        ok: true,
        target_user_id: targetUserId,
        revoked_at: nowIso,
      });
    }

    return jsonResponse(req, { ok: false, error: 'Acción no reconocida.' }, 400);
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en admin-user-security' },
      500
    );
  }
});
