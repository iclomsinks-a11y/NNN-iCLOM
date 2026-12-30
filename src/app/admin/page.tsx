'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  KeyRound,
  Loader2,
  Mail,
  MessageSquareLock,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { MfaEnrollmentModal } from '@/components/MfaEnrollmentModal';
import { DEV_BYPASS_AUTH, useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { callEdgeFunction, getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type {
  AppRole,
  ChannelMember,
  ChatChannel,
  DocumentAccessLog,
  FolderPermission,
  Invitation,
  Profile,
  VaultModule,
  VaultSubsection,
} from '@/types/database';

const FOLDER_MATRIX: Array<{ module: VaultModule; subsection: VaultSubsection; label: string }> = [
  { module: 'negotiation', subsection: 'drafts', label: 'Negociación · Borradores' },
  { module: 'negotiation', subsection: 'signed_contract', label: 'Negociación · Contrato Firme' },
  { module: 'legal', subsection: 'nnn_agreements', label: 'Legal · Acuerdos NNN' },
  { module: 'legal', subsection: 'ip_patents', label: 'Legal · Patentes' },
  { module: 'engineering', subsection: 'v1_0', label: 'Ingeniería · 01 V1.0' },
  { module: 'engineering', subsection: 'v2_0', label: 'Ingeniería · 02 V2.0' },
  { module: 'engineering', subsection: 'titanium_series', label: 'Ingeniería · 03 Titanium' },
  { module: 'engineering', subsection: 'peripherals', label: 'Ingeniería · 04 Peripherals' },
  { module: 'engineering', subsection: 'pick_tea', label: 'Ingeniería · 05 Pick Tea' },
  { module: 'engineering', subsection: 'stone', label: 'Ingeniería · 06 Stone' },
  { module: 'engineering', subsection: 'island', label: 'Ingeniería · 07 Island' },
  { module: 'engineering', subsection: 'full_kitchen', label: 'Ingeniería · 08 Full Kitchen' },
  { module: 'engineering', subsection: 'caravan_yacht', label: 'Ingeniería · 09 Caravan & Yacht' },
  { module: 'engineering', subsection: 'bath', label: 'Ingeniería · 10 Bath' },
  { module: 'engineering', subsection: 'full_bath', label: 'Ingeniería · 11 Full Bath' },
];

export default function AdminPage() {
  const { profile, mfaEnrolled, aal, refreshMfaStatus } = useAuth();
  const { t } = useI18n();

  const [users, setUsers] = useState<Profile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [permissions, setPermissions] = useState<FolderPermission[]>([]);
  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [channelMembers, setChannelMembers] = useState<ChannelMember[]>([]);
  const [logs, setLogs] = useState<DocumentAccessLog[]>([]);

  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invCompany, setInvCompany] = useState('');
  const [invRole, setInvRole] = useState<AppRole>('engineer');
  const [invFolders, setInvFolders] = useState<VaultSubsection[]>([
    'v1_0',
    'v2_0',
    'titanium_series',
  ]);
  const [sending, setSending] = useState(false);
  const [revokingUserId, setRevokingUserId] = useState<string | null>(null);
  const [showMfaModal, setShowMfaModal] = useState(false);
  const [expiryDaysByUser, setExpiryDaysByUser] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwner = profile?.role === 'owner';
  const canInvite = profile?.role === 'owner' || profile?.role === 'partner';

  const loadAdminData = useCallback(async () => {
    if (!profile || !canInvite) return;
    if (!isSupabaseConfigured || DEV_BYPASS_AUTH) {
      try {
        const raw = localStorage.getItem('iclom_local_invitations_v1');
        if (raw) {
          setInvitations(JSON.parse(raw) as Invitation[]);
        }
      } catch {}
      return;
    }
    const supabase = getSupabaseClient();
    const [uRes, iRes, pRes, cRes, cmRes, lRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: true }),
      supabase.from('invitations').select('*').order('created_at', { ascending: false }).limit(20),
      isOwner ? supabase.from('folder_permissions').select('*') : Promise.resolve({ data: [] }),
      isOwner ? supabase.from('channels').select('*').order('slug') : Promise.resolve({ data: [] }),
      isOwner ? supabase.from('channel_members').select('*') : Promise.resolve({ data: [] }),
      isOwner
        ? supabase
            .from('document_access_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(30)
        : Promise.resolve({ data: [] }),
    ]);

    setUsers((uRes.data as Profile[]) ?? []);
    setInvitations((iRes.data as Invitation[]) ?? []);
    setPermissions((pRes.data as FolderPermission[]) ?? []);
    setChannels((cRes.data as ChatChannel[]) ?? []);
    setChannelMembers((cmRes.data as ChannelMember[]) ?? []);
    setLogs((lRes.data as DocumentAccessLog[]) ?? []);
  }, [profile, canInvite, isOwner]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    setError(null);
    try {
      if (!isSupabaseConfigured || DEV_BYPASS_AUTH) {
        const email = invEmail.trim().toLowerCase();
        const token = `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
        const localInv = {
          id: token,
          email,
          full_name: invName.trim(),
          company: invCompany.trim(),
          role: invRole,
          default_folders: invFolders,
          invited_by: profile?.id ?? null,
          token,
          status: 'pending',
          expires_at: expiresAt,
          created_at: new Date().toISOString(),
        } as unknown as Invitation;

        const next = [localInv, ...invitations];
        setInvitations(next);
        try {
          localStorage.setItem('iclom_local_invitations_v1', JSON.stringify(next));
        } catch {}

        const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';
        const inviteUrl = `${origin}/login?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
        setFeedback(`Invitación local creada (TTL 48h). Enlace de prueba: ${inviteUrl}`);
        setInvEmail('');
        setInvName('');
        setInvCompany('');
        return;
      }

      const res = await callEdgeFunction<{
        ok: boolean;
        invite_url: string;
        email_sent: boolean;
        email_warning?: string | null;
      }>('invite-collaborator', {
        email: invEmail.trim().toLowerCase(),
        full_name: invName.trim(),
        company: invCompany.trim(),
        role: invRole,
        default_folders: invFolders,
      });

      setFeedback(
        `${t.admin.inviteSentOk} (${res.email_sent ? 'Email enviado (TTL 48h)' : res.email_warning ?? 'Enlace de un solo uso (48h) listo'})`
      );
      setInvEmail('');
      setInvName('');
      setInvCompany('');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error enviando invitación');
    } finally {
      setSending(false);
    }
  };

  /**
   * Revokes or restores user access via `admin-user-security` Edge Function.
   * Setting is_active = false immediately triggers global admin.signOut, bans GoTrue account,
   * and invalidates all active JWTs/refresh tokens.
   */
  const handleToggleUserActive = async (target: Profile) => {
    if (!isOwner) return;
    setRevokingUserId(target.id);
    setError(null);
    setFeedback(null);
    try {
      const nextActive = !target.is_active;
      await callEdgeFunction('admin-user-security', {
        action: 'set_user_active',
        target_user_id: target.id,
        is_active: nextActive,
        reason: nextActive
          ? 'Reactivación autorizada desde Panel Ejecutivo'
          : 'Revocación inmediata con cierre global de sesiones',
      });

      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, is_active: nextActive } : u))
      );
      setFeedback(
        nextActive
          ? `Acceso restaurado para ${target.full_name}.`
          : `Acceso revocado y sesiones globales cerradas para ${target.full_name}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cambiando estado de seguridad');
    } finally {
      setRevokingUserId(null);
    }
  };

  const togglePermission = async (
    targetUserId: string,
    mod: VaultModule,
    sub: VaultSubsection,
    field: 'can_read' | 'can_upload'
  ) => {
    if (!isOwner || !profile) return;
    const supabase = getSupabaseClient();
    const current = permissions.find(
      (p) => p.user_id === targetUserId && p.module === mod && p.subsection === sub
    );
    const nextRead =
      field === 'can_read' ? !(current?.can_read ?? false) : current?.can_read ?? true;
    const nextUpload =
      field === 'can_upload' ? !(current?.can_upload ?? false) : current?.can_upload ?? false;

    const { data } = await supabase
      .from('folder_permissions')
      .upsert(
        {
          user_id: targetUserId,
          module: mod,
          subsection: sub,
          can_read: nextRead || nextUpload,
          can_upload: nextUpload,
          granted_by: profile.id,
        },
        { onConflict: 'user_id,module,subsection' }
      )
      .select('*')
      .single();

    if (data) {
      setPermissions((prev) => {
        const filtered = prev.filter(
          (p) => !(p.user_id === targetUserId && p.module === mod && p.subsection === sub)
        );
        return [...filtered, data as FolderPermission];
      });
    }
  };

  /**
   * Least-privilege channel_members grant/revoke:
   * External advisors can only read messages created AT OR AFTER `invited_at`
   * and before optional `expires_at`.
   */
  const toggleChannelMembership = async (targetUserId: string, channelId: string) => {
    if (!isOwner || !profile) return;
    const supabase = getSupabaseClient();
    const existing = channelMembers.find(
      (m) => m.user_id === targetUserId && m.channel_id === channelId
    );

    if (existing) {
      const { error: revErr } = await supabase
        .from('channel_members')
        .delete()
        .eq('id', existing.id);

      if (!revErr) {
        setChannelMembers((prev) => prev.filter((m) => m.id !== existing.id));
        setFeedback('Acceso al canal revocado inmediatamente.');
      }
      return;
    }

    const daysRaw = Number(expiryDaysByUser[targetUserId] || '0');
    const expiresAt =
      daysRaw > 0 ? new Date(Date.now() + daysRaw * 86400 * 1000).toISOString() : null;
    const nowIso = new Date().toISOString();

    const { data, error: insErr } = await supabase
      .from('channel_members')
      .upsert(
        {
          channel_id: channelId,
          user_id: targetUserId,
          can_post: true,
          invited_by: profile.id,
          invited_at: nowIso,
          expires_at: expiresAt,
        },
        { onConflict: 'channel_id,user_id' }
      )
      .select('*')
      .single();

    if (!insErr && data) {
      setChannelMembers((prev) => {
        const filtered = prev.filter(
          (m) => !(m.user_id === targetUserId && m.channel_id === channelId)
        );
        return [...filtered, data as ChannelMember];
      });
      setFeedback(
        'Acceso al canal concedido por mínimo privilegio (solo historial a partir de este instante).'
      );
    }
  };

  if (!canInvite) {
    return (
      <AppShell>
        <div className="apple-card rounded-3xl p-8 text-center text-xs text-neutral-600 dark:text-neutral-200">
          {t.vault.noPermission}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.admin.title}</h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
              {t.admin.subtitle}
            </p>
          </div>

          <button
            onClick={() => setShowMfaModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer self-start"
          >
            <KeyRound className="w-4 h-4" />
            <span>{mfaEnrolled ? 'MFA TOTP Activo (AAL2)' : 'Configurar 2FA / MFA Obligatorio'}</span>
          </button>
        </div>

        {/* Executive Security Posture Card */}
        <section className="apple-card rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">
                Política de Seguridad Ejecutiva (JWT 15 min · MFA TOTP · Revocación Global)
              </h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5 leading-relaxed">
                Sesiones con caducidad máxima de 900 s, aislamiento de canales por fecha de invitación (
                <code>invited_at</code>) y cierre global instantáneo al desactivar una cuenta.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs">
            <span className="px-3 py-1 rounded-full bg-black/6 dark:bg-white/10 font-mono font-semibold">
              Nivel: {(aal || 'aal1').toUpperCase()}
            </span>
          </div>
        </section>

        {/* Invite Form */}
        <section className="apple-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-500" />
              <h2 className="text-base font-semibold">{t.admin.inviteSection}</h2>
            </div>
            <span className="text-[11px] text-neutral-500">
              Token de un solo uso · Caducidad 48h · HTML saneado anti-phishing
            </span>
          </div>

          <form
            onSubmit={handleInvite}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <input
              type="email"
              required
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder={t.admin.inviteEmail}
              className="px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
            />
            <input
              type="text"
              required
              value={invName}
              onChange={(e) => setInvName(e.target.value)}
              placeholder={t.admin.inviteName}
              className="px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
            />
            <input
              type="text"
              value={invCompany}
              onChange={(e) => setInvCompany(e.target.value)}
              placeholder={t.admin.inviteCompany}
              className="px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
            />
            <select
              value={invRole}
              onChange={(e) => setInvRole(e.target.value as AppRole)}
              className="px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-sm outline-none"
            >
              {isOwner && <option value="partner">Partner (Carl)</option>}
              <option value="legal">Legal</option>
              <option value="engineer">Engineer</option>
            </select>

            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap gap-2 pt-1">
              {FOLDER_MATRIX.map((f) => {
                const checked = invFolders.includes(f.subsection);
                return (
                  <button
                    key={f.subsection}
                    type="button"
                    onClick={() =>
                      setInvFolders((prev) =>
                        checked ? prev.filter((x) => x !== f.subsection) : [...prev, f.subsection]
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-blue-500/15 text-blue-500 font-semibold'
                        : 'bg-black/5 dark:bg-white/8 text-neutral-600 dark:text-neutral-200'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mail className="w-4 h-4" />
                )}
                <span>{t.admin.sendInvite}</span>
              </button>

              {feedback && <span className="text-xs text-emerald-500 font-medium">{feedback}</span>}
              {error && <span className="text-xs text-red-500">{error}</span>}
            </div>
          </form>
        </section>

        {/* Recent Invitations */}
        <section className="apple-card rounded-3xl p-6 space-y-3">
          <h2 className="text-base font-semibold">{t.admin.invitationsSection}</h2>
          <div className="divide-y divide-black/6 dark:divide-white/8 text-xs">
            {invitations.length === 0 ? (
              <div className="py-4 text-neutral-500">Sin invitaciones registradas.</div>
            ) : (
              invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold">{inv.full_name}</span> · {inv.email} ·{' '}
                    <span className="uppercase font-medium">{inv.role}</span> ·{' '}
                    <span className="text-neutral-500">
                      Caduca: {new Date(inv.expires_at).toLocaleString()}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-semibold ${
                      inv.status === 'accepted'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : inv.status === 'revoked'
                          ? 'bg-red-500/15 text-red-500'
                          : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Granular Folder Permissions + Least-Privilege Channel Members + Global Session Revocation (Owner only) */}
        {isOwner && (
          <section className="apple-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-500" />
                <h2 className="text-base font-semibold">
                  {t.admin.usersSection} · Canales (Mínimo Privilegio) y Revocación Global
                </h2>
              </div>
            </div>

            {users.filter((u) => u.role !== 'owner').length === 0 ? (
              <div className="text-xs text-neutral-500 py-4">
                Los colaboradores invitados aparecerán aquí para gestionar carpetas, canales temporales y revocación inmediata.
              </div>
            ) : (
              <div className="space-y-4">
                {users
                  .filter((u) => u.role !== 'owner')
                  .map((u) => (
                    <div
                      key={u.id}
                      className={`p-4 rounded-2xl bg-black/4 dark:bg-white/5 space-y-4 border ${
                        u.is_active ? 'border-transparent' : 'border-red-500/35 opacity-80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold">{u.full_name}</span>
                          <span className="text-xs text-neutral-600 dark:text-neutral-200 ml-2">
                            {u.email} · {u.role.toUpperCase()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[12px] font-semibold px-2.5 py-0.5 rounded-full ${
                              u.nda_accepted
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-amber-500/15 text-amber-500'
                            }`}
                          >
                            {u.nda_accepted ? 'NNN OK' : 'NNN Pendiente'}
                          </span>
                          <button
                            disabled={revokingUserId === u.id}
                            onClick={() => handleToggleUserActive(u)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                              u.is_active
                                ? 'bg-red-500/15 text-red-500 hover:bg-red-500/25'
                                : 'bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25'
                            }`}
                          >
                            {u.is_active ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                Revocar &amp; Cerrar Sesiones
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Reactivar Cuenta
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Least-Privilege Channel Access (channel_members with invited_at & expires_at) */}
                      <div className="p-3 rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/8 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold flex items-center gap-1.5">
                            <MessageSquareLock className="w-3.5 h-3.5 text-blue-500" />
                            Canales asignados (oculto historial previo a fecha de invitación)
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-neutral-400" />
                            <select
                              value={expiryDaysByUser[u.id] || '0'}
                              onChange={(e) =>
                                setExpiryDaysByUser((prev) => ({
                                  ...prev,
                                  [u.id]: e.target.value,
                                }))
                              }
                              className="px-2 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[11px] outline-none"
                            >
                              <option value="0">Sin caducidad</option>
                              <option value="7">Caduca en 7 días</option>
                              <option value="30">Caduca en 30 días</option>
                              <option value="90">Caduca en 90 días</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {channels.map((ch) => {
                            const membership = channelMembers.find(
                              (m) => m.user_id === u.id && m.channel_id === ch.id
                            );
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => toggleChannelMembership(u.id, ch.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                                  membership
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-black/5 dark:bg-white/8 text-neutral-600 dark:text-neutral-300'
                                }`}
                              >
                                {ch.name_es}
                                {membership && (
                                  <span className="ml-1.5 text-[10px] opacity-85" suppressHydrationWarning>
                                    (desde {new Date(membership.invited_at).toLocaleDateString()})
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Folder permissions */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                        {FOLDER_MATRIX.map((f) => {
                          const perm = permissions.find(
                            (p) =>
                              p.user_id === u.id &&
                              p.module === f.module &&
                              p.subsection === f.subsection
                          );
                          return (
                            <div
                              key={f.subsection}
                              className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/8 text-xs"
                            >
                              <span className="truncate pr-2">{f.label}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() =>
                                    togglePermission(u.id, f.module, f.subsection, 'can_read')
                                  }
                                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                                    perm?.can_read
                                      ? 'bg-blue-500/20 text-blue-500'
                                      : 'bg-black/5 dark:bg-white/10 text-neutral-600 dark:text-neutral-300'
                                  }`}
                                >
                                  Ver
                                </button>
                                <button
                                  onClick={() =>
                                    togglePermission(u.id, f.module, f.subsection, 'can_upload')
                                  }
                                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                                    perm?.can_upload
                                      ? 'bg-emerald-500/20 text-emerald-500'
                                      : 'bg-black/5 dark:bg-white/10 text-neutral-600 dark:text-neutral-300'
                                  }`}
                                >
                                  Subir
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        )}

        {/* Watermark & Access Audit Logs */}
        {isOwner && logs.length > 0 && (
          <section className="apple-card rounded-3xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-semibold">{t.admin.auditSection}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-neutral-600 dark:text-neutral-200 border-b border-black/8 dark:border-white/10">
                  <tr>
                    <th className="py-2 pr-4">Acción</th>
                    <th className="py-2 pr-4">IP Cliente</th>
                    <th className="py-2 pr-4">Sello / Marca de agua</th>
                    <th className="py-2">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6 dark:divide-white/8">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-4 font-semibold">{l.action}</td>
                      <td className="py-2 pr-4 font-mono">{l.client_ip || '—'}</td>
                      <td className="py-2 pr-4 text-neutral-600 dark:text-neutral-200">
                        {l.watermark_stamp}
                      </td>
                      <td className="py-2">{new Date(l.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {showMfaModal && (
        <MfaEnrollmentModal
          onClose={() => setShowMfaModal(false)}
          onEnrolled={() => refreshMfaStatus()}
        />
      )}
    </AppShell>
  );
}
