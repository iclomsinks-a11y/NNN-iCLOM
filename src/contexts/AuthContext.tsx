'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Profile } from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  profileError: string | null;
  hasRdAccess: boolean;
  aal: 'aal1' | 'aal2' | null;
  mfaEnrolled: boolean;
  mfaRequired: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  refreshMfaStatus: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Temporalmente activado mientras se edita la aplicación.
 * Cambiar a `false` para reactivar el acceso con contraseña (Supabase Auth).
 */
export const DEV_BYPASS_AUTH = true;

const DEV_OWNER_PROFILE: Profile = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'iclomsinks@gmail.com',
  full_name: 'Juan Antonio Abelló Jiménez',
  company: 'iCLOM',
  role: 'owner',
  preferred_language: 'es',
  preferred_voice: 'Kore',
  nda_accepted: true,
  nda_accepted_at: '2026-01-01T00:00:00.000Z',
  invited_by: null,
  is_active: true,
  mfa_enforced: true,
  revoked_at: null,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

const DEV_OWNER_SESSION = {
  access_token: 'dev-bypass-token',
  refresh_token: 'dev-bypass-refresh',
  expires_in: 900,
  token_type: 'bearer',
  user: {
    id: DEV_OWNER_PROFILE.id,
    email: DEV_OWNER_PROFILE.email,
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: { full_name: DEV_OWNER_PROFILE.full_name },
    created_at: DEV_OWNER_PROFILE.created_at,
  },
} as unknown as Session;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(
    DEV_BYPASS_AUTH ? DEV_OWNER_SESSION : null
  );
  const [profile, setProfile] = useState<Profile | null>(
    DEV_BYPASS_AUTH ? DEV_OWNER_PROFILE : null
  );
  const [profileError, setProfileError] = useState<string | null>(null);
  const [hasRdAccess, setHasRdAccess] = useState(DEV_BYPASS_AUTH);
  const [aal, setAal] = useState<'aal1' | 'aal2' | null>(DEV_BYPASS_AUTH ? 'aal2' : null);
  const [mfaEnrolled, setMfaEnrolled] = useState(false);
  const [loading, setLoading] = useState(!DEV_BYPASS_AUTH);

  const refreshMfaStatus = useCallback(async () => {
    if (DEV_BYPASS_AUTH || !isSupabaseConfigured) {
      setAal('aal2');
      setMfaEnrolled(false);
      return;
    }

    try {
      const supabase = getSupabaseClient();
      const [{ data: aalData }, { data: factorsData }] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);

      const currentLevel = aalData?.currentLevel === 'aal2' ? 'aal2' : 'aal1';
      setAal(currentLevel);
      const verifiedTotp = (factorsData?.totp ?? []).some((f) => f.status === 'verified');
      setMfaEnrolled(verifiedTotp);
    } catch {
      setAal('aal1');
      setMfaEnrolled(false);
    }
  }, []);

  const loadProfileData = useCallback(
    async (uid: string) => {
      if (DEV_BYPASS_AUTH) {
        setProfile(DEV_OWNER_PROFILE);
        setHasRdAccess(true);
        setProfileError(null);
        return;
      }

      const supabase = getSupabaseClient();
      setProfileError(null);

      try {
        const { data: prof, error: profErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', uid)
          .maybeSingle();

        if (profErr) {
          setProfile(null);
          setHasRdAccess(false);
          setProfileError(profErr.message);
          return;
        }

        if (!prof) {
          setProfile(null);
          setHasRdAccess(false);
          setProfileError('Perfil de usuario no encontrado en la base de datos.');
          return;
        }

        if (prof.is_active === false) {
          await supabase.auth.signOut();
          setSession(null);
          setProfile(null);
          setHasRdAccess(false);
          setProfileError('Tu acceso ha sido revocado globalmente por la Dirección iCLOM.');
          return;
        }

        setProfile(prof as Profile);

        if (prof.role === 'owner') {
          setHasRdAccess(true);
        } else {
          const { data: rdFlag } = await supabase.rpc('user_has_any_rd_access', { uid });
          setHasRdAccess(Boolean(rdFlag));
        }

        await refreshMfaStatus();
      } catch (err) {
        setProfile(null);
        setHasRdAccess(false);
        setProfileError(err instanceof Error ? err.message : 'Error cargando el perfil');
      }
    },
    [refreshMfaStatus]
  );

  const refreshProfile = useCallback(async () => {
    if (DEV_BYPASS_AUTH) {
      setSession(DEV_OWNER_SESSION);
      setProfile(DEV_OWNER_PROFILE);
      setProfileError(null);
      setHasRdAccess(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      const { data } = await supabase.auth.getSession();
      const current = data.session;
      setSession(current);
      if (current?.user?.id) {
        await loadProfileData(current.user.id);
      } else {
        setProfile(null);
        setProfileError(null);
        setHasRdAccess(false);
      }
    } finally {
      setLoading(false);
    }
  }, [loadProfileData]);

  useEffect(() => {
    if (DEV_BYPASS_AUTH) {
      setSession(DEV_OWNER_SESSION);
      setProfile(DEV_OWNER_PROFILE);
      setHasRdAccess(true);
      setLoading(false);
      return;
    }

    const supabase = getSupabaseClient();
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        setSession(data.session);
        if (data.session?.user?.id) {
          await loadProfileData(data.session.user.id);
        }
      })
      .catch((err) => {
        if (active) {
          setProfileError(err instanceof Error ? err.message : 'Error verificando sesión');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        await loadProfileData(nextSession.user.id);
      } else {
        setProfile(null);
        setProfileError(null);
        setHasRdAccess(false);
      }
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfileData]);

  const signOut = async () => {
    if (DEV_BYPASS_AUTH) {
      return;
    }
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setProfileError(null);
    setHasRdAccess(false);
  };

  const mfaRequired = Boolean(
    !DEV_BYPASS_AUTH &&
      profile &&
      (profile.role === 'owner' || profile.role === 'partner' || profile.mfa_enforced) &&
      aal !== 'aal2'
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        profileError,
        hasRdAccess,
        aal,
        mfaEnrolled,
        mfaRequired,
        loading,
        refreshProfile,
        refreshMfaStatus,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
