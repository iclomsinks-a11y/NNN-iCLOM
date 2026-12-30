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
    id: '10000000-0000-0000-0000-000000000001',
    id_clausula: 'CL-PAT-01',
    titulo: 'Titularidad PCT, Patente EE. UU., Registro CNIPA y Blindaje NNN (v2.1)',
    categoria: 'Patente',
    propuesta_titular:
      'Titularidad 100 % del inventor (PCT ES2012/070492 + patente vigente en EE. UU.). Carl tramita en China a nombre de Juan Antonio las nuevas patentes/MU y el registro CNIPA multi-clase (11, 20, 19, 37, 42) de iCLOM, Kitchen, Bath, Caravan, Yacht, Stone, Peripherals y Living. Cero cotitularidad en los 4 avances; tolerancias críticas (2–3 mm, R31/R32, doble eje hueco) y código protegidos bajo Acuerdo Marco NNN.',
    contrapropuesta_inversor:
      'Pendiente de respuesta formal de Carl tras entrega del Dossier Estratégico v2.1.',
    estado: 'abierto',
    aprobado_titular: true,
    aprobado_titular_at: '2026-12-28T15:30:00.000Z',
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        timestamp: '2026-12-28T15:30:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        party: 'titular',
        action: 'created',
        note: 'Actualizado al Marco Definitivo v2.1',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
    created_at: '2026-12-28T15:30:00.000Z',
    updated_at: '2026-12-28T15:30:00.000Z',
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    id_clausula: 'CL-ROY-01',
    titulo: 'Canon 500.000 €, Royalties 10% / 15% PVP, Calidad y Transferencia ×3 (v2.1)',
    categoria: 'Royalties',
    propuesta_titular:
      'Canon de entrada 500.000 € netos (posibilidad de socio inicial al arranque sin coste, sugerido marmolista; retracto Año 1: 10 % = 50.000 € retenidos / 90 % = 450.000 € solo con subrogación). Royalty 10 % en estándar lujo (acero inox 304/316/Titanio G5, cristal cuarzo UVC, PVD según plano) o 15 % sobre PVP si rebaja calidades. Escalado +50 % (15 % / 22,5 % PVP) con nuevo socio parcial, +100 % (20 % / 30 % PVP) en venta total y canon exponencial ×3/año (300k € → 24,3 M€).',
    contrapropuesta_inversor:
      'Pendiente de contraoferta por escrito de Carl.',
    estado: 'abierto',
    aprobado_titular: true,
    aprobado_titular_at: '2026-12-28T15:30:00.000Z',
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        timestamp: '2026-12-28T15:30:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        party: 'titular',
        action: 'created',
        note: 'Actualizado a canon 500.000 € y royalty gama barata 15 % PVP (v2.1)',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
    created_at: '2026-12-28T15:30:00.000Z',
    updated_at: '2026-12-28T15:30:00.000Z',
  },
  {
    id: '10000000-0000-0000-0000-000000000003',
    id_clausula: 'CL-SAL-01',
    titulo: 'Dirección Diseño I+D (6.000 €/mes +20 % Acumulativo por Hitos y Socio)',
    categoria: 'Salario',
    propuesta_titular:
      'Contrato mercantil internacional B2B (3 años prorrogables, exento IVA): 6.000 € netos/mes + incremento +20 % acumulativo por entrada de nuevo socio además de Carl y por cada nuevo hito: patentes/MU, lanzamiento de iCLOM Bath, Caravan, Yacht, Stone, Peripherals (ósmosis + bomba gel, sin UVC) y mejoras considerables (motor en puerta, versión Full Touch sin manillas, Bluetooth/Wi-Fi/App).',
    contrapropuesta_inversor:
      'Pendiente de validación de Carl.',
    estado: 'abierto',
    aprobado_titular: true,
    aprobado_titular_at: '2026-12-28T15:30:00.000Z',
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        timestamp: '2026-12-28T15:30:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        party: 'titular',
        action: 'created',
        note: 'Actualizado a 6.000 €/mes +20 % acumulativo (v2.1)',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
    created_at: '2026-12-28T15:30:00.000Z',
    updated_at: '2026-12-28T15:30:00.000Z',
  },
  {
    id: '10000000-0000-0000-0000-000000000004',
    id_clausula: 'CL-TER-01',
    titulo: 'Licencia China Solo iCLOM Kitchen (5 + 3/5 años) y Anexo OEM Resto del Mundo',
    categoria: 'Territorialidad',
    propuesta_titular:
      'Licencia exclusiva en RPC sin cogestión limitada a iCLOM Kitchen (Fase 1) por 5 años + prórrogas de 3 o 5 años (mínimos desde Año 2). Excluidos iCLOM Bath (mismas condiciones de entrada), Caravan, Yacht, Isla/Living y Stone (contrato propio). 100 % Resto del Mundo del titular (objetivo final EE. UU.) con Anexo OEM (3 + 2/3 años, PO expresa, CE/cUPC/NSF a nombre de iCLOM, dual-sourcing) + 2 unidades exposición España (Titanio G5 y Acero 316 V2.0).',
    contrapropuesta_inversor:
      'Pendiente de confirmación de Carl.',
    estado: 'abierto',
    aprobado_titular: true,
    aprobado_titular_at: '2026-12-28T15:30:00.000Z',
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        timestamp: '2026-12-28T15:30:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        party: 'titular',
        action: 'approve',
        note: 'Actualizado al Marco Definitivo v2.1 (Kitchen + OEM Resto del Mundo)',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
    created_at: '2026-12-28T15:30:00.000Z',
    updated_at: '2026-12-28T15:30:00.000Z',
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
      .order('id_clausula', { ascending: true });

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
    if (term.locked_at) return;
    setEditingId(term.id);
    setDraftTitular(term.propuesta_titular);
    setDraftInversor(term.contrapropuesta_inversor);
  };

  const saveProposalEdit = async (term: NegotiationTerm) => {
    if (term.locked_at || !profile) return;
    setBusyId(term.id);
    setBannerError(null);

    const nowIso = new Date().toISOString();
    const historyEntry: NegotiationChangeEntry = {
      timestamp: nowIso,
      actor_id: profile.id,
      actor_name: profile.full_name,
      party: profile.role === 'owner' ? 'titular' : 'inversor',
      action: 'proposal_updated',
      note: 'Actualización de redacción de cláusula comercial',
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
            aprobado_titular: false,
            aprobado_titular_at: null,
            aprobado_inversor: false,
            aprobado_inversor_at: null,
            estado: 'abierto',
            updated_at: nowIso,
          })
          .eq('id', term.id)
          .select('*')
          .single();

        if (error) throw new Error(error.message);
        if (data) {
          setTerms((prev) => prev.map((t) => (t.id === term.id ? (data as NegotiationTerm) : t)));
        }
      } else {
        setTerms((prev) =>
          prev.map((t) =>
            t.id === term.id
              ? {
                  ...t,
                  propuesta_titular: draftTitular.trim(),
                  contrapropuesta_inversor: draftInversor.trim(),
                  historial_cambios: nextHistory,
                  aprobado_titular: false,
                  aprobado_titular_at: null,
                  aprobado_inversor: false,
                  aprobado_inversor_at: null,
                  estado: 'abierto',
                  updated_at: nowIso,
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
   * Executes bilateral approval or rejection:
   * - Approval in connected mode invokes SECURITY DEFINER RPC `approve_negotiation_term(p_term_id, p_note)`
   *   which seals the immutable JSON deed with SHA-256 and locks the clause row.
   * - Rejection updates `estado = 'rechazado'` and appends the event to `historial_cambios`.
   */
  const handleDecision = async (
    term: NegotiationTerm,
    decision: 'aceptado' | 'rechazado',
    simulateCounterparty = false
  ) => {
    if (term.locked_at || !profile) return;
    setBusyId(term.id);
    setBannerError(null);

    const nowIso = new Date().toISOString();

    try {
      if (isSupabaseConfigured && !simulateCounterparty) {
        const supabase = getSupabaseClient();
        if (decision === 'aceptado') {
          const { data, error } = await supabase.rpc('approve_negotiation_term', {
            p_term_id: term.id,
            p_note: 'Aprobación registrada desde Tablero de Negociación',
          });
          if (error) throw new Error(error.message);
          if (data) {
            const updated = data as NegotiationTerm;
            setTerms((prev) => prev.map((t) => (t.id === term.id ? updated : t)));
            if (updated.locked_at && updated.acta_inmutable_json) {
              setSelectedDeed(updated);
            }
          }
        } else {
          const entry: NegotiationChangeEntry = {
            timestamp: nowIso,
            actor_id: profile.id,
            actor_name: profile.full_name,
            party: profile.role === 'owner' ? 'titular' : 'inversor',
            action: 'reject',
            note: 'Cláusula rechazada para renegociación',
          };
          const { data, error } = await supabase
            .from('negotiation_terms')
            .update({
              estado: 'rechazado',
              aprobado_titular: false,
              aprobado_titular_at: null,
              aprobado_inversor: false,
              aprobado_inversor_at: null,
              historial_cambios: [...(term.historial_cambios || []), entry],
              updated_at: nowIso,
            })
            .eq('id', term.id)
            .select('*')
            .single();
          if (error) throw new Error(error.message);
          if (data) {
            setTerms((prev) => prev.map((t) => (t.id === term.id ? (data as NegotiationTerm) : t)));
          }
        }
        return;
      }

      // Local preview / simulation mode with real Web Crypto SHA-256 signing
      if (decision === 'rechazado') {
        const entry: NegotiationChangeEntry = {
          timestamp: nowIso,
          actor_id: profile.id,
          actor_name: profile.full_name,
          party: profile.role === 'owner' ? 'titular' : 'inversor',
          action: 'reject',
          note: 'Cláusula rechazada para nueva revisión',
        };
        setTerms((prev) =>
          prev.map((t) =>
            t.id === term.id
              ? {
                  ...t,
                  estado: 'rechazado',
                  aprobado_titular: false,
                  aprobado_titular_at: null,
                  aprobado_inversor: false,
                  aprobado_inversor_at: null,
                  historial_cambios: [...(t.historial_cambios || []), entry],
                  updated_at: nowIso,
                }
              : t
          )
        );
        return;
      }

      const actingParty = simulateCounterparty
        ? 'inversor'
        : profile.role === 'owner'
          ? 'titular'
          : 'inversor';
      const nextTitular = term.aprobado_titular || actingParty === 'titular';
      const nextTitularAt =
        actingParty === 'titular' ? term.aprobado_titular_at || nowIso : term.aprobado_titular_at;
      const nextInversor = term.aprobado_inversor || actingParty === 'inversor';
      const nextInversorAt =
        actingParty === 'inversor' ? term.aprobado_inversor_at || nowIso : term.aprobado_inversor_at;

      const bothApproved = nextTitular && nextInversor;

      const entry: NegotiationChangeEntry = {
        timestamp: nowIso,
        actor_name: simulateCounterparty ? 'Carl (Inversor China)' : profile.full_name,
        party: actingParty,
        action: bothApproved ? 'sealed_bilateral_deed' : 'approve',
        note: bothApproved
          ? 'Acta inmutable bilateral sellada con firma SHA-256 (modificación bloqueada)'
          : `Aprobación unilateral (${actingParty}); pendiente contraparte`,
      };
      const nextHistory = [...(term.historial_cambios || []), entry];

      let deedJson: Record<string, unknown> | null = term.acta_inmutable_json;
      let deedHash: string | null = term.acta_sha256;

      if (bothApproved) {
        deedJson = {
          schema: 'iCLOM-NEGOTIATION-DEED-v1',
          term_id: term.id,
          id_clausula: term.id_clausula,
          categoria: term.categoria,
          titulo: term.titulo,
          propuesta_titular: term.propuesta_titular,
          contrapropuesta_inversor: term.contrapropuesta_inversor,
          aprobado_titular_at: nextTitularAt,
          aprobado_inversor_at: nextInversorAt,
          sealed_at: nowIso,
          historial_cambios: nextHistory,
        };
        deedHash = await computeSha256Hex(JSON.stringify(deedJson));
      }

      const nextTerm: NegotiationTerm = {
        ...term,
        aprobado_titular: nextTitular,
        aprobado_titular_at: nextTitularAt,
        aprobado_inversor: nextInversor,
        aprobado_inversor_at: nextInversorAt,
        estado: bothApproved ? 'aceptado' : 'abierto',
        acta_inmutable_json: deedJson,
        acta_sha256: deedHash,
        locked_at: bothApproved ? nowIso : null,
        historial_cambios: nextHistory,
        updated_at: nowIso,
      };

      setTerms((prev) => prev.map((t) => (t.id === term.id ? nextTerm : t)));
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
        timestamp: nowIso,
        actor_id: profile.id,
        actor_name: profile.full_name,
        party: profile.role === 'owner' ? 'titular' : 'inversor',
        action: 'created',
        note: `Cláusula ${newCode.trim().toUpperCase()} creada en categoría ${newCategory}`,
      },
    ];

    try {
      if (isSupabaseConfigured) {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('negotiation_terms')
          .insert({
            id_clausula: newCode.trim().toUpperCase(),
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
          id: crypto.randomUUID(),
          id_clausula: newCode.trim().toUpperCase(),
          titulo: newTitle.trim(),
          categoria: newCategory,
          propuesta_titular: newPropTitular.trim(),
          contrapropuesta_inversor: newPropInversor.trim(),
          estado: 'abierto',
          aprobado_titular: false,
          aprobado_titular_at: null,
          aprobado_inversor: false,
          aprobado_inversor_at: null,
          historial_cambios: initialHistory,
          acta_inmutable_json: null,
          acta_sha256: null,
          locked_at: null,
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

  const sealedCount = terms.filter((t) => Boolean(t.locked_at)).length;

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
              const isLocked = Boolean(term.locked_at);
              const isEditing = editingId === term.id;
              const isBusy = busyId === term.id;
              const showHist = Boolean(expandedHistory[term.id]);

              return (
                <article
                  key={term.id}
                  className={`apple-card rounded-3xl p-5 sm:p-6 space-y-4 border ${
                    isLocked ? 'border-emerald-500/35' : 'border-transparent'
                  }`}
                >
                  {/* Clause Header */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-md bg-black/8 dark:bg-white/10 font-mono text-[11px] font-semibold">
                          {term.id_clausula}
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
                          {isLocked && <Lock className="w-3 h-3" />}
                          {term.estado.toUpperCase()}
                        </span>
                      </div>
                      <h2 className="text-base font-semibold tracking-tight">{term.titulo}</h2>
                    </div>

                    {/* Bilateral Approval Badges */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`px-2.5 py-1 rounded-full font-medium inline-flex items-center gap-1 ${
                          term.aprobado_titular
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-black/5 dark:bg-white/8 text-neutral-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Titular: {term.aprobado_titular ? 'Aprobado' : 'Pendiente'}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full font-medium inline-flex items-center gap-1 ${
                          term.aprobado_inversor
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-black/5 dark:bg-white/8 text-neutral-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Inversor: {term.aprobado_inversor ? 'Aprobado' : 'Pendiente'}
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
                  {isLocked && term.acta_sha256 && (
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
                          [term.id]: !prev[term.id],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Historial de cambios ({term.historial_cambios?.length ?? 0})</span>
                    </button>

                    {!isLocked && canActExecutive && (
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
                            {!isSupabaseConfigured && term.aprobado_titular && !term.aprobado_inversor && (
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
                            key={`${term.id}-hist-${i}`}
                            className="text-xs flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/3 dark:bg-white/4"
                          >
                            <div>
                              <span className="font-semibold">{h.actor_name}</span>{' '}
                              <span className="text-neutral-500 uppercase text-[10px]">
                                ({h.party})
                              </span>{' '}
                              — {h.note || h.action}
                            </div>
                            <span className="text-[11px] text-neutral-500" suppressHydrationWarning>
                              {new Date(h.timestamp).toLocaleString()}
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
                  Acta Inmutable Firmada — {selectedDeed.id_clausula}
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
