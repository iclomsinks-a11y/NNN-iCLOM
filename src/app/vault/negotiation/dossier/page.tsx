'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StrategicDossierView } from '@/components/StrategicDossierView';
import { useAuth } from '@/contexts/AuthContext';

export default function StrategicDossierPage() {
  const { profile } = useAuth();
  const isOwner = profile?.role === 'owner';

  return (
    <AppShell>
      {!isOwner ? (
        <div className="apple-card rounded-3xl p-10 max-w-lg mx-auto my-8 text-center space-y-3">
          <Lock className="w-8 h-8 mx-auto text-neutral-600 dark:text-neutral-300" />
          <p className="text-sm font-medium text-neutral-800 dark:text-neutral-100">
            Acceso restringido exclusivamente al Propietario de iCLOM.
          </p>
          <Link
            href="/vault/negotiation"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a Negociación y Contrato</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <Link
            href="/vault/negotiation"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors print:hidden"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a Negociación y Contrato</span>
          </Link>

          <StrategicDossierView
            viewerName={profile.full_name}
            viewerEmail={profile.email}
          />
        </div>
      )}
    </AppShell>
  );
}
