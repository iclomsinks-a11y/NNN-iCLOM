import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export type AppRole = 'owner' | 'partner' | 'legal' | 'engineer';

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  company: string;
  role: AppRole;
  preferred_language: 'es' | 'en' | 'zh';
  preferred_voice: 'Kore' | 'Zephyr';
  nda_accepted: boolean;
  nda_accepted_at: string | null;
  is_active: boolean;
  mfa_enforced?: boolean;
  revoked_at?: string | null;
}

export interface AuthGuardOptions {
  /**
   * Roles a los que se exige JWT con nivel AAL2 (TOTP MFA verificado)
   * cuando el usuario ya tiene MFA habilitado/obligatorio.
   */
  requireMfaForRoles?: AppRole[];
}

export function getAdminClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(padded);
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function extractClientIp(req: Request): string {
  const candidates = [
    req.headers.get('cf-connecting-ip'),
    req.headers.get('x-client-ip'),
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
    req.headers.get('x-real-ip'),
  ];
  for (const raw of candidates) {
    if (raw) {
      const cleaned = raw.replace(/[^a-fA-F0-9.:]/g, '').slice(0, 64);
      if (cleaned) return cleaned;
    }
  }
  return 'IP-NO-DISPONIBLE';
}

export async function requireAuthenticatedProfile(
  req: Request,
  admin: SupabaseClient,
  options: AuthGuardOptions = {}
): Promise<{ userId: string; profile: ProfileRow; aal: string; tokenIssuedAt: number | null }> {
  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    throw new ResponseError(401, 'No autorizado: falta token de sesión.');
  }

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    throw new ResponseError(401, 'Sesión inválida o expirada.');
  }

  const jwtPayload = decodeJwtPayload(token);
  const aal = typeof jwtPayload?.aal === 'string' ? jwtPayload.aal : 'aal1';
  const iatSeconds = typeof jwtPayload?.iat === 'number' ? jwtPayload.iat : null;

  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select(
      'id, email, full_name, company, role, preferred_language, preferred_voice, nda_accepted, nda_accepted_at, is_active, mfa_enforced, revoked_at'
    )
    .eq('id', userData.user.id)
    .single();

  if (profErr || !profile) {
    throw new ResponseError(403, 'Perfil de usuario no encontrado.');
  }

  if (!profile.is_active) {
    throw new ResponseError(403, 'Cuenta desactivada por el administrador.');
  }

  // Defensa adicional contra tokens emitidos antes de una revocación reciente
  if (profile.revoked_at && iatSeconds !== null) {
    const revokedMs = new Date(profile.revoked_at).getTime();
    if (Number.isFinite(revokedMs) && iatSeconds * 1000 <= revokedMs) {
      throw new ResponseError(401, 'Sesión revocada. Inicia sesión nuevamente.');
    }
  }

  const requireMfaForRoles = options.requireMfaForRoles ?? [];
  const mustVerifyMfa =
    requireMfaForRoles.includes(profile.role as AppRole) &&
    Boolean(profile.mfa_enforced) &&
    Deno.env.get('ENFORCE_EXECUTIVE_MFA') !== 'false';

  if (mustVerifyMfa) {
    const { data: factorsData } = await admin.auth.admin.mfa.listFactors({
      userId: userData.user.id,
    });
    const hasVerifiedTotp = (factorsData?.factors ?? []).some(
      (f: { factor_type?: string; status?: string }) =>
        f.factor_type === 'totp' && f.status === 'verified'
    );

    if (!hasVerifiedTotp) {
      throw new ResponseError(
        403,
        'MFA obligatorio pendiente de activación para roles directivos (Owner / Partner).'
      );
    }

    if (aal !== 'aal2') {
      throw new ResponseError(
        403,
        'Se requiere verificación de doble factor (TOTP AAL2) para realizar esta operación.'
      );
    }
  }

  return {
    userId: userData.user.id,
    profile: profile as ProfileRow,
    aal,
    tokenIssuedAt: iatSeconds,
  };
}

export class ResponseError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
