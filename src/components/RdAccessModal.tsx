'use client';

import React, { useEffect, useState } from 'react';
import { Shield, X } from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Profile, RdFilePermission, VaultDocument } from '@/types/database';

interface RdAccessModalProps {
  document: VaultDocument;
  onClose: () => void;
}

export function RdAccessModal({ document, onClose }: RdAccessModalProps) {
  const { profile } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [grants, setGrants] = useState<Record<string, RdFilePermission>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseClient();
    Promise.all([
      supabase.from('profiles').select('*').neq('role', 'owner').eq('is_active', true).order('full_name'),
      supabase.from('rd_file_permissions').select('*').eq('document_id', document.id),
    ]).then(([uRes, gRes]) => {
      setUsers((uRes.data as Profile[]) ?? []);
      const map: Record<string, RdFilePermission> = {};
      for (const g of (gRes.data as RdFilePermission[]) ?? []) {
        map[g.user_id] = g;
      }
      setGrants(map);
      setLoading(false);
    });
  }, [document.id]);

  const toggleGrant = async (targetUser: Profile) => {
    const supabase = getSupabaseClient();
    const existing = grants[targetUser.id];
    if (existing) {
      await supabase.from('rd_file_permissions').delete().eq('id', existing.id);
      const next = { ...grants };
      delete next[targetUser.id];
      setGrants(next);
      if (profile) {
        await supabase.from('document_access_logs').insert({
          document_id: document.id,
          user_id: profile.id,
          action: 'rd_revoke',
          watermark_stamp: targetUser.email,
        });
      }
    } else {
      const { data } = await supabase
        .from('rd_file_permissions')
        .insert({
          document_id: document.id,
          user_id: targetUser.id,
          granted_by: profile?.id ?? null,
        })
        .select('*')
        .single();
      if (data) {
        setGrants({ ...grants, [targetUser.id]: data as RdFilePermission });
        if (profile) {
          await supabase.from('document_access_logs').insert({
            document_id: document.id,
            user_id: profile.id,
            action: 'rd_grant',
            watermark_stamp: targetUser.email,
          });
        }
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="apple-card w-full max-w-md rounded-3xl p-6 animate-modal">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-500" />
            <h3 className="text-base font-semibold">Acceso I+D · {document.title}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-200 mb-4">
          Solo los usuarios marcados (con Acuerdo NNN firmado) podrán ver este archivo en I+D (Futuro).
        </p>

        {loading ? (
          <div className="text-xs text-neutral-600 dark:text-neutral-200 py-6 text-center">Cargando colaboradores...</div>
        ) : users.length === 0 ? (
          <div className="text-xs text-neutral-600 dark:text-neutral-200 py-6 text-center">No hay otros colaboradores activos todavía.</div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {users.map((u) => {
              const granted = Boolean(grants[u.id]);
              return (
                <button
                  key={u.id}
                  onClick={() => toggleGrant(u)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-black/4 dark:bg-white/5 hover:bg-black/8 dark:hover:bg-white/10 transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{u.full_name}</div>
                    <div className="text-[13px] text-neutral-600 dark:text-neutral-200 truncate">
                      {u.email} · {u.role}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[13px] font-semibold shrink-0 ${
                      granted
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-neutral-500/15 text-neutral-600 dark:text-neutral-200'
                    }`}
                  >
                    {granted ? 'Autorizado' : 'Oculto'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
