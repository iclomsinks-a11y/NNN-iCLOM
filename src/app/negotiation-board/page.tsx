'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileJson,
  History,
  Lock,
  Plus,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/contexts/AuthContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type {
  NegotiationCategory,
  NegotiationChangeEntry,
  NegotiationTerm,
} from '@/types/database';

const CATEGORIES: NegotiationCategory[] = ['Patente', 'Royalties', 'Salario', 'Territorialidad'];

const INITIAL_DEMO_TERMS: NegotiationTerm[] = [
  {
    id_clausula: '10000000-0000-0000-0000-000000000001',
    codigo_clausula: 'CL-PAT-01',
    titulo: 'Titularidad PCT y Patentes de Mejora (Doble Eje Hueco)',
    categoria: 'Patente',
    propuesta_titular:
      'iCLOM retiene el 100% de la titularidad de la patente base, prioridad PCT y modelos de utilidad. Licencia exclusiva condicionada a hitos de facturación.',
    contrapropuesta_inversor:
      'Licencia exclusiva de fabricación en China por 10 años; cotitularidad 50/50 únicamente en mejoras financiadas íntegramente por la planta.',
    estado: 'abierto',
    aprobado_titular_por: null,
    aprobado_titular_at: null,
    aprobado_inversor_por: null,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        at: '2026-06-01T09:00:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        actor_role: 'owner',
        action: 'created',
        summary: 'Cláusula base de propiedad industrial registrada',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    is_locked: false,
    created_at: '2026-06-01T09:00:00.000Z',
    updated_at: '2026-06-01T09:00:00.000Z',
  },
  {
    id_clausula: '10000000-0000-0000-0000-000000000002',
    codigo_clausula: 'CL-ROY-01',
    titulo: 'Estructura de Royalties sobre Ventas Netas (Serie Titanio)',
    categoria: 'Royalties',
    propuesta_titular:
      'Royalty del 6.5% sobre precio ex-factory con mínimo anual garantizado de 180.000 EUR a partir del mes 12.',
    contrapropuesta_inversor:
      'Royalty escalonado: 5.0% hasta 10.000 uds/año y 4.25% a partir de 10.001 uds/año, con mínimo anual de 120.000 EUR.',
    estado: 'abierto',
    aprobado_titular_por: null,
    aprobado_titular_at: null,
    aprobado_inversor_por: null,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        at: '2026-06-02T11:30:00.000Z',
        actor_name: 'Carl (Partner China)',
        actor_role: 'partner',
        action: 'counterproposal',
        summary: 'Propuesta de tramo escalonado por volumen',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    is_locked: false,
    created_at: '2026-06-02T11:30:00.000Z',
    updated_at: '2026-06-02T11:30:00.000Z',
  },
  {
    id_clausula: '10000000-0000-0000-0000-000000000003',
    codigo_clausula: 'CL-SAL-01',
    titulo: 'Compensación Ejecutiva y Dirección Técnica (Transferencia Know-How)',
    categoria: 'Salario',
    propuesta_titular:
      'Retribución anual de 140.000 EUR + cobertura de desplazamientos técnicos y dietas en planta China.',
    contrapropuesta_inversor:
      '120.000 EUR fijos anuales + bonus de 30.000 EUR al validar lote piloto Serie Titanio (tolerancia holgura ±0.15 mm).',
    estado: 'abierto',
    aprobado_titular_por: null,
    aprobado_titular_at: null,
    aprobado_inversor_por: null,
    aprobado_inversor_at: null,
    historial_cambios: [],
    acta_inmutable_json: null,
    acta_sha256: null,
    is_locked: false,
    created_at: '2026-06-03T10:00:00.000Z',
    updated_at: '2026-06-03T10:00:00.000Z',
  },
  {
    id_clausula: '10000000-0000-0000-0000-000000000004',
    codigo_clausula: 'CL-TER-01',
    titulo: 'Territorialidad Comercial y Arbitraje CIETAC',
    categoria: 'Territorialidad',
    propuesta_titular:
      'Exclusividad comercial en Asia-Pacífico para el inversor; Europa y América reservadas a iCLOM. Controversias ante arbitraje CIETAC (Shanghái) en inglés.',
    contrapropuesta_inversor:
      'Aceptado reparto territorial Asia-Pacífico / Europa-América y sumisión a arbitraje CIETAC.',
    estado: 'abierto',
    aprobado_titular_por: '00000000-0000-0000-0000-000000000001',
    aprobado_titular_at: '2026-06-04T14:00:00.000Z',
    aprobado_inversor_por: null,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        at: '2026-06-04T14:00:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        actor_role: 'owner',
        action: 'approved_titular',
        summary: 'Aprobación del Titular registrada; pendiente confirmación del Inversor',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    is_locked: false,
    created_at: '2026-06-04T14:00:00.000Z',
    updated_at: '2026-06-04T14:00:00.000Z',
  },
];

async function computeSha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default function NegotiationBoardPage() {
  const { profile } = useAuth();
  const [terms, setTerms] = useState<NegotiationTerm[]>([]);
  const [filterCat, setFilterCat] = useState<'Todas' | NegotiationCategory>('Todas');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitular, setDraftTitular] = useState('');
  const [draftInversor, setDraftInversor] = useState('');
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});
  const [selectedDeed, setSelectedDeed] = useState<NegotiationTerm | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);

  // New clause form
  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<NegotiationCategory>('Patente');
  const [newPropTitular, setNewPropTitular] = useState('');
  const [newPropInversor, setNewPropInversor] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const canActExecutive = profile?.role === 'owner' || profile?.role === 'partner';

  const loadTerms = useCallback(async () => {
    setLoading(true);
    if (!isSupabaseConfigured) {
      setTerms(INITIAL_DEMO_TERMS);
      setLoading(false);
      return;
    }
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('negotiation_terms')
      .select('*')
      .order('categoria', { ascending: true })
      .order('codigo_clausula', { ascending: true });

    if (error) {
      setBannerError(error.message);
      setTerms(INITIAL_DEMO_TERMS);
    } else {
      const rows = (data as NegotiationTerm[]) ?? [];
      setTerms(rows.length > 0 ? rows : INITIAL_DEMO_TERMS);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTerms();
  }, [loadTerms]);

  const startEditing = (term: NegotiationTerm) => {
    if (term.is_locked) return;
    setEditingId(term.id_clausula);
    setDraftTitular(term.propuesta_titular);
    setDraftInversor(term.contrapropuesta_inversor);
  };

  const saveProposalEdit = async (term: NegotiationTerm) => {
    if (term.is_locked || !profile) return;
    setBusyId(term.id_clausula);
    setBannerError(null);

    const historyEntry: NegotiationChangeEntry = {
      at: new Date().toISOString(),
      actor_id: profile.id,
      actor_name: profile.full_name,
      actor_role: profile.role,
      action: 'proposal_updated',
      summary: 'Actualización de redacción de cláusula comercial',
    };

    const nextHistory = [...(term.historial_cambios || []), historyEntry];

    try {
      if (isSupabaseConfigured) {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('negotiation_terms')
          .update({
            propuesta_titular: draftTitular.trim(),
            contrapropuesta_inversor: draftInversor.trim(),
            historial_cambios: nextHistory,
            // Reset pending single-side approval if text changed
            aprobado_titular_por: null,
            aprobado_titular_at: null,
            aprobado_inversor_por: null,
            aprobado_inversor_at: null,
            estado: 'abierto',
          })
          .eq('id_clausula', term.id_clausula)
          .select('*')
          .single();

        if (error) throw new Error(error.message);
        if (data) {
          setTerms((prev) =>
            prev.map((t) => (t.id_clausula === term.id_clausula ? (data as NegotiationTerm) : t))
          );
        }
      } else {
        setTerms((prev) =>
          prev.map((t) =>
            t.id_clausula === term.id_clausula
              ? {
                  ...t,
                  propuesta_titular: draftTitular.trim(),
                  contrapropuesta_inversor: draftInversor.trim(),
                  historial_cambios: nextHistory,
                  aprobado_titular_por: null,
                  aprobado_titular_at: null,
                  aprobado_inversor_por: null,
                  aprobado_inversor_at: null,
                  estado: 'abierto',
                  updated_at: new Date().toISOString(),
                }
              : t
          )
        );
      }
      setEditingId(null);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'No se pudo guardar la cláusula');
    } finally {
      setBusyId(null);
    }
  };

  /**
   * Executes bilateral approval:
   * - Connected mode: invokes Postgres SECURITY DEFINER RPC `approve_negotiation_term`
   *   which stamps immutable JSON deed + SHA-256 hash and locks the clause row.
   * - Local preview mode: simulates bilateral seal with real Web Crypto SHA-256 digest.
   */
  const handleDecision = async (
    term: NegotiationTerm,
    decision: 'aceptado' | 'rechazado',
    simulateCounterparty = false
  ) => {
    if (term.is_locked || !profile) return;
    setBusyId(term.id_clausula);
    setBannerError(null);

    try {
      if (isSupabaseConfigured && !simulateCounterparty) {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.rpc('approve_negotiation_term', {
          p_id_clausula: term.id_clausula,
          p_decision: decision,
          p_note:
            decision === 'aceptado'
              ? 'Aprobación registrada desde Tablero de Negociación'
              : 'Cláusula rechazada para renegociación',
        });

        if (error) throw new Error(error.message);
        if (data) {
          const updated = data as NegotiationTerm;
          setTerms((prev) =>
            prev.map((t) => (t.id_clausula === term.id_clausula ? updated : t))
          );
          if (updated.is_locked && updated.acta_inmutable_json) {
            setSelectedDeed(updated);
          }
        }
        return;
      }

      // Local preview / simulation mode with real cryptographic SHA-256 signing
      const nowIso = new Date().toISOString();
      if (decision === 'rechazado') {
        const entry: NegotiationChangeEntry = {
          at: nowIso,
          actor_id: profile.id,
          actor_name: profile.full_name,
          actor_role: profile.role,
          action: 'rejected',
          summary: 'Cláusula rechazada para nueva revisión',
        };
        setTerms((prev) =>
          prev.map((t) =>
            t.id_clausula === term.id_clausula
              ? {
                  ...t,
                  estado: 'rechazado',
                  aprobado_titular_por: null,
                  aprobado_titular_at: null,
                  aprobado_inversor_por: null,
                  aprobado_inversor_at: null,
                  historial_cambios: [...(t.historial_cambios || []), entry],
                  updated_at: nowIso,
                }
              : t
          )
        );
        return;
      }

      const actingRole = simulateCounterparty ? 'partner' : profile.role;
      const nextTitularBy =
        actingRole === 'owner' ? profile.id : term.aprobado_titular_por;
      const nextTitularAt =
        actingRole === 'owner' ? nowIso : term.aprobado_titular_at;
      const nextInversorBy =
        actingRole === 'partner' ? 'partner-china-id' : term.aprobado_inversor_por;
      const nextInversorAt =
        actingRole === 'partner' ? nowIso : term.aprobado_inversor_at;

      const bothApproved = Boolean(nextTitularBy && nextInversorBy);

      let deedJson: Record<string, unknown> | null = term.acta_inmutable_json;
      let deedHash: string | null = term.acta_sha256;

      if (bothApproved) {
        deedJson = {
          schema: 'iclom.negotiation_deed.v1',
          id_clausula: term.id_clausula,
          codigo_clausula: term.codigo_clausula,
          titulo: term.titulo,
          categoria: term.categoria,
          propuesta_titular: term.propuesta_titular,
          contrapropuesta_inversor: term.contrapropuesta_inversor,
          estado: 'aceptado',
          aprobado_titular_por: nextTitularBy,
          aprobado_titular_at: nextTitularAt,
          aprobado_inversor_por: nextInversorBy,
          aprobado_inversor_at: nextInversorAt,
          sealed_at: nowIso,
        };
        deedHash = await computeSha256Hex(JSON.stringify(deedJson));
      }

      const entry: NegotiationChangeEntry = {
        at: nowIso,
        actor_name: simulateCounterparty ? 'Carl (Inversor China)' : profile.full_name,
        actor_role: actingRole,
        action: bothApproved ? 'sealed_bilateral_deed' : `approved_${actingRole}`,
        summary: bothApproved
          ? 'Acta inmutable bilateral sellada con firma SHA-256 (modificación bloqueada)'
          : `Aprobación unilateral (${actingRole}); pendiente contraparte`,
        deed_sha256: deedHash ?? undefined,
      };

      const nextTerm: NegotiationTerm = {
        ...term,
        aprobado_titular_por: nextTitularBy,
        aprobado_titular_at: nextTitularAt,
        aprobado_inversor_por: nextInversorBy,
        aprobado_inversor_at: nextInversorAt,
        estado: bothApproved ? 'aceptado' : 'abierto',
        acta_inmutable_json: deedJson,
        acta_sha256: deedHash,
        is_locked: bothApproved,
        historial_cambios: [...(term.historial_cambios || []), entry],
        updated_at: nowIso,
      };

      setTerms((prev) => prev.map((t) => (t.id_clausula === term.id_clausula ? nextTerm : t)));
      if (bothApproved) {
        setSelectedDeed(nextTerm);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Error procesando aprobación');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateClause = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newTitle.trim() || !profile) return;
    setBannerError(null);

    const nowIso = new Date().toISOString();
    const initialHistory: NegotiationChangeEntry[] = [
      {
        at: nowIso,
        actor_id: profile.id,
        actor_name: profile.full_name,
        actor_role: profile.role,
        action: 'created',
        summary: `Cláusula ${newCode.trim().toUpperCase()} creada en categoría ${newCategory}`,
      },
    ];

    try {
      if (isSupabaseConfigured) {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('negotiation_terms')
          .insert({
            codigo_clausula: newCode.trim().toUpperCase(),
            titulo: newTitle.trim(),
            categoria: newCategory,
            propuesta_titular: newPropTitular.trim(),
            contrapropuesta_inversor: newPropInversor.trim(),
            estado: 'abierto',
            historial_cambios: initialHistory,
            created_by: profile.id,
          })
          .select('*')
          .single();

        if (error) throw new Error(error.message);
        if (data) setTerms((prev) => [data as NegotiationTerm, ...prev]);
      } else {
        const created: NegotiationTerm = {
          id_clausula: crypto.randomUUID(),
          codigo_clausula: newCode.trim().toUpperCase(),
          titulo: newTitle.trim(),
          categoria: newCategory,
          propuesta_titular: newPropTitular.trim(),
          contrapropuesta_inversor: newPropInversor.trim(),
          estado: 'abierto',
          aprobado_titular_por: null,
          aprobado_titular_at: null,
          aprobado_inversor_por: null,
          aprobado_inversor_at: null,
          historial_cambios: initialHistory,
          acta_inmutable_json: null,
          acta_sha256: null,
          is_locked: false,
          created_at: nowIso,
          updated_at: nowIso,
        };
        setTerms((prev) => [created, ...prev]);
      }

      setShowNewModal(false);
      setNewCode('');
      setNewTitle('');
      setNewPropTitular('');
      setNewPropInversor('');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Error creando cláusula');
    }
  };

  const visibleTerms =
    filterCat === 'Todas' ? terms : terms.filter((term) => term.categoria === filterCat);

  const sealedCount = terms.filter((t) => t.is_locked).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Tablero de Términos de Negociación
            </h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
              Matriz estructurada de cláusulas comerciales iCLOM con sello criptográfico bilateral SHA-256
            </p>
          </div>

          {canActExecutive && (
            <button
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer self-start"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Cláusula</span>
            </button>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="apple-card rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-neutral-500">Cláusulas Activas</div>
              <div className="text-xl font-semibold mt-0.5">{terms.length}</div>
            </div>
            <ClipboardCheck className="w-5 h-5 text-blue-500" />
          </div>
          <div className="apple-card rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-neutral-500">Actas Selladas (SHA-256)</div>
              <div className="text-xl font-semibold mt-0.5 text-emerald-500">{sealedCount}</div>
            </div>
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="apple-card rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-neutral-500">Pendientes de Acuerdo</div>
              <div className="text-xl font-semibold mt-0.5 text-amber-500">
                {terms.length - sealedCount}
              </div>
            </div>
            <Clock className="w-5 h-5 text-amber-500" />
          </div>
        </div>

        {bannerError && (
          <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
            {bannerError}
          </div>
        )}

        {/* Category filter tabs */}
        <div className="inline-flex flex-wrap p-1 rounded-2xl bg-black/6 dark:bg-white/8 gap-1">
          {(['Todas', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                filterCat === cat
                  ? 'bg-white dark:bg-[#242427] text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Clauses Matrix */}
        {loading ? (
          <div className="apple-card rounded-3xl p-8 text-center text-xs text-neutral-500">
            Cargando matriz de términos...
          </div>
        ) : (
          <div className="space-y-4">
            {visibleTerms.map((term) => {
              const isEditing = editingId === term.id_clausula;
              const isBusy = busyId === term.id_clausula;
              const showHist = Boolean(expandedHistory[term.id_clausula]);

              return (
                <article
                  key={term.id_clausula}
                  className={`apple-card rounded-3xl p-5 sm:p-6 space-y-4 border ${
                    term.is_locked
                      ? 'border-emerald-500/35'
                      : 'border-transparent'
                  }`}
                >
                  {/* Clause Header */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-md bg-black/8 dark:bg-white/10 font-mono text-[11px] font-semibold">
                          {term.codigo_clausula}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-500/12 text-blue-600 dark:text-blue-400 text-[11px] font-semibold">
                          {term.categoria}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${
                            term.estado === 'aceptado'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : term.estado === 'rechazado'
                                ? 'bg-red-500/15 text-red-500'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {term.is_locked && <Lock className="w-3 h-3" />}
                          {term.estado.toUpperCase()}
                        </span>
                      </div>
                      <h2 className="text-base font-semibold tracking-tight">{term.titulo}</h2>
                    </div>

                    {/* Bilateral Approval Badges */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`px-2.5 py-1 rounded-full font-medium inline-flex items-center gap-1 ${
                          term.aprobado_titular_por
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-black/5 dark:bg-white/8 text-neutral-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Titular: {term.aprobado_titular_por ? 'Aprobado' : 'Pendiente'}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full font-medium inline-flex items-center gap-1 ${
                          term.aprobado_inversor_por
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-black/5 dark:bg-white/8 text-neutral-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Inversor: {term.aprobado_inversor_por ? 'Aprobado' : 'Pendiente'}
                      </span>
                    </div>
                  </div>

                  {/* Side-by-side Proposals */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-black/4 dark:bg-white/5 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        Propuesta Titular (iCLOM)
                      </div>
                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={draftTitular}
                          onChange={(e) => setDraftTitular(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/15 text-xs outline-none"
                        />
                      ) : (
                        <p className="text-xs leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                          {term.propuesta_titular || 'Sin propuesta registrada'}
                        </p>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-black/4 dark:bg-white/5 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                        Contrapropuesta Inversor (China)
                      </div>
                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={draftInversor}
                          onChange={(e) => setDraftInversor(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/15 text-xs outline-none"
                        />
                      ) : (
                        <p className="text-xs leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                          {term.contrapropuesta_inversor || 'Sin contrapropuesta registrada'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Sealed SHA-256 Strip */}
                  {term.is_locked && term.acta_sha256 && (
                    <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Acta Inmutable Sellada Bilateralmente · Edición Bloqueada</span>
                        </div>
                        <div className="font-mono text-[11px] text-emerald-700/80 dark:text-emerald-300/80 truncate mt-0.5">
                          SHA-256: {term.acta_sha256}
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedDeed(term)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
                      >
                        <FileJson className="w-3.5 h-3.5" />
                        Ver Acta JSON
                      </button>
                    </div>
                  )}

                  {/* Actions Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8">
                    <button
                      onClick={() =>
                        setExpandedHistory((prev) => ({
                          ...prev,
                          [term.id_clausula]: !prev[term.id_clausula],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Historial de cambios ({term.historial_cambios?.length ?? 0})</span>
                    </button>

                    {!term.is_locked && canActExecutive && (
                      <div className="flex flex-wrap items-center gap-2">
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => saveProposalEdit(term)}
                              className="px-3.5 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Guardar Cambios
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => startEditing(term)}
                              className="px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                            >
                              Editar Propuestas
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => handleDecision(term, 'rechazado')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-500/12 text-red-500 hover:bg-red-500/20 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Rechazar
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => handleDecision(term, 'aceptado')}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aprobar ({profile?.role === 'owner' ? 'Titular' : 'Inversor'})
                            </button>
                            {!isSupabaseConfigured && term.aprobado_titular_por && !term.aprobado_inversor_por && (
                              <button
                                disabled={isBusy}
                                onClick={() => handleDecision(term, 'aceptado', true)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Sellar como Inversor (Demo SHA-256)
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* JSONB Change History Timeline */}
                  {showHist && (
                    <div className="pt-2 space-y-2 border-t border-black/6 dark:border-white/8">
                      {!term.historial_cambios || term.historial_cambios.length === 0 ? (
                        <div className="text-xs text-neutral-500">Sin registros en el historial.</div>
                      ) : (
                        term.historial_cambios.map((h, i) => (
                          <div
                            key={`${term.id_clausula}-hist-${i}`}
                            className="text-xs flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/3 dark:bg-white/4"
                          >
                            <div>
                              <span className="font-semibold">{h.actor_name}</span>{' '}
                              <span className="text-neutral-500 uppercase text-[10px]">
                                ({h.actor_role})
                              </span>{' '}
                              — {h.summary}
                            </div>
                            <span className="text-[11px] text-neutral-500" suppressHydrationWarning>
                              {new Date(h.at).toLocaleString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Immutable SHA-256 Deed JSON Modal */}
      {selectedDeed && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="apple-card w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl p-6 animate-modal">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-semibold flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-500" />
                  Acta Inmutable Firmada — {selectedDeed.codigo_clausula}
                </h3>
                <p className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 break-all">
                  SHA-256: {selectedDeed.acta_sha256}
                </p>
              </div>
              <button
                onClick={() => setSelectedDeed(null)}
                className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-4 rounded-2xl bg-neutral-950 text-emerald-300 text-xs font-mono leading-relaxed">
              {JSON.stringify(selectedDeed.acta_inmutable_json, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* Create New Clause Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="apple-card w-full max-w-lg rounded-3xl p-6 animate-modal">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">Nueva Cláusula de Negociación</h3>
              <button
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateClause} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="Código (ej. CL-PAT-02)"
                  className="px-3.5 py-2 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as NegotiationCategory)}
                  className="px-3.5 py-2 rounded-xl bg-black/4 dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-sm outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Título de la cláusula"
                className="w-full px-3.5 py-2 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none"
              />
              <textarea
                rows={3}
                value={newPropTitular}
                onChange={(e) => setNewPropTitular(e.target.value)}
                placeholder="Propuesta del Titular (iCLOM)..."
                className="w-full px-3.5 py-2 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-xs outline-none"
              />
              <textarea
                rows={3}
                value={newPropInversor}
                onChange={(e) => setNewPropInversor(e.target.value)}
                placeholder="Contrapropuesta del Inversor (China)..."
                className="w-full px-3.5 py-2 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-xs outline-none"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-full text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
                >
                  Crear Cláusula
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
