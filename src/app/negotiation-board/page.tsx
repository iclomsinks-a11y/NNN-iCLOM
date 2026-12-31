'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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

const CATEGORY_LABELS: Record<NegotiationCategory, string> = {
  Patente: 'Patentes',
  Royalties: 'Royalties',
  Salario: 'Dirección técnica y knowhow',
  Territorialidad: 'Ámbito, facultades y arbitraje',
};

const CLAUSE_NUMBER_BY_CODE: Record<string, string> = {
  'CL-PAT-01': '1',
  'CL-ROY-01': '2',
  'CL-SAL-01': '3',
  'CL-TER-01': '4',
};

const TERMS_CACHE_KEY = 'iclom_negotiation_terms_v1';

const INITIAL_DEMO_TERMS: NegotiationTerm[] = [
  {
    id: '10000000-0000-0000-0000-000000000001',
    id_clausula: 'CL-PAT-01',
    titulo: 'Patentes',
    categoria: 'Patente',
    propuesta_titular:
      'iCLOM retiene el 100% de la titularidad de la patente base, prioridad PCT y modelos de utilidad. Licencia exclusiva condicionada a hitos de facturación.',
    contrapropuesta_inversor:
      'Licencia exclusiva de fabricación en China por 10 años; cotitularidad 50/50 únicamente en mejoras financiadas íntegramente por la planta.',
    estado: 'abierto',
    aprobado_titular: false,
    aprobado_titular_at: null,
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        timestamp: '2026-06-01T09:00:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        party: 'titular',
        action: 'created',
        note: 'Cláusula base de propiedad industrial registrada',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
    created_at: '2026-06-01T09:00:00.000Z',
    updated_at: '2026-06-01T09:00:00.000Z',
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    id_clausula: 'CL-ROY-01',
    titulo: 'Royalties',
    categoria: 'Royalties',
    propuesta_titular:
      'Royalty del 6.5% sobre precio ex-factory con mínimo anual garantizado de 180.000 EUR a partir del mes 12.',
    contrapropuesta_inversor:
      'Royalty escalonado: 5.0% hasta 10.000 uds/año y 4.25% a partir de 10.001 uds/año, con mínimo anual de 120.000 EUR.',
    estado: 'abierto',
    aprobado_titular: false,
    aprobado_titular_at: null,
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        timestamp: '2026-06-02T11:30:00.000Z',
        actor_name: 'Carl (Partner China)',
        party: 'inversor',
        action: 'counterproposal',
        note: 'Propuesta de tramo escalonado por volumen',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
    created_at: '2026-06-02T11:30:00.000Z',
    updated_at: '2026-06-02T11:30:00.000Z',
  },
  {
    id: '10000000-0000-0000-0000-000000000003',
    id_clausula: 'CL-SAL-01',
    titulo: 'Dirección técnica y knowhow',
    categoria: 'Salario',
    propuesta_titular:
      'Retribución anual de 140.000 EUR + cobertura de desplazamientos técnicos y dietas en planta China.',
    contrapropuesta_inversor:
      '120.000 EUR fijos anuales + bonus de 30.000 EUR al validar lote piloto Serie Titanio (tolerancia holgura ±0.15 mm).',
    estado: 'abierto',
    aprobado_titular: false,
    aprobado_titular_at: null,
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
    created_at: '2026-06-03T10:00:00.000Z',
    updated_at: '2026-06-03T10:00:00.000Z',
  },
  {
    id: '10000000-0000-0000-0000-000000000004',
    id_clausula: 'CL-TER-01',
    titulo: 'Ámbito, facultades y arbitraje',
    categoria: 'Territorialidad',
    propuesta_titular:
      'Exclusividad comercial en Asia-Pacífico para el inversor; Europa y América reservadas a iCLOM. Controversias ante arbitraje CIETAC (Shanghái) en inglés.',
    contrapropuesta_inversor:
      'Aceptado reparto territorial Asia-Pacífico / Europa-América y sumisión a arbitraje CIETAC.',
    estado: 'abierto',
    aprobado_titular: true,
    aprobado_titular_at: '2026-06-04T14:00:00.000Z',
    aprobado_inversor: false,
    aprobado_inversor_at: null,
    historial_cambios: [
      {
        timestamp: '2026-06-04T14:00:00.000Z',
        actor_name: 'Juan Antonio Abelló Jiménez',
        party: 'titular',
        action: 'approve',
        note: 'Aprobación del Titular registrada; pendiente confirmación del Inversor',
      },
    ],
    acta_inmutable_json: null,
    acta_sha256: null,
    locked_at: null,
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
  const [terms, setTerms] = useState<NegotiationTerm[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = window.sessionStorage.getItem(TERMS_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as NegotiationTerm[];
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // fallback to default clauses
      }
    }
    return INITIAL_DEMO_TERMS;
  });
  const [activeTermId, setActiveTermId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitular, setDraftTitular] = useState('');
  const [draftInversor, setDraftInversor] = useState('');
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});
  const [selectedDeed, setSelectedDeed] = useState<NegotiationTerm | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastWheelNavRef = useRef<number>(0);
  const enteredFromBoardRef = useRef(false);

  // New clause form
  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<NegotiationCategory>('Patente');
  const [newPropTitular, setNewPropTitular] = useState('');
  const [newPropInversor, setNewPropInversor] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const canActExecutive = profile?.role === 'owner' || profile?.role === 'partner';

  // Background refresh from Supabase without blocking initial paint
  const loadTerms = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('negotiation_terms')
        .select('*')
        .order('id_clausula', { ascending: true });

      if (error) {
        setBannerError(error.message);
      } else {
        const rows = (data as NegotiationTerm[]) ?? [];
        if (rows.length > 0) {
          setTerms(rows);
          try {
            window.sessionStorage.setItem(TERMS_CACHE_KEY, JSON.stringify(rows));
          } catch {
            // ignore storage quota
          }
        }
      }
    } catch {
      // keep instant cached/default clauses visible
    }
  }, []);

  useEffect(() => {
    loadTerms();
  }, [loadTerms]);

  // Direct deep-link selection via URL hash (e.g. #CL-PAT-01, #CL-ROY-01, #CL-SAL-01, #CL-TER-01)
  useEffect(() => {
    const applyHash = () => {
      const rawHash = decodeURIComponent(window.location.hash.replace(/^#/, '')).trim();
      if (!rawHash) {
        setActiveTermId(null);
        return;
      }
      const match = terms.find(
        (item) =>
          item.id_clausula.toLowerCase() === rawHash.toLowerCase() ||
          item.categoria.toLowerCase() === rawHash.toLowerCase() ||
          item.id === rawHash
      );
      if (match) {
        enteredFromBoardRef.current = false;
        setEditingId(null);
        setActiveTermId(match.id);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [terms]);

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
            p_note: 'Aprobación registrada desde Cláusulas',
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

  const activeIdx = activeTermId ? terms.findIndex((t) => t.id === activeTermId) : -1;
  const activeTerm = activeIdx >= 0 ? terms[activeIdx] : null;

  const stepClause = useCallback(
    (delta: number) => {
      if (terms.length <= 1) return;
      setEditingId(null);
      setActiveTermId((currId) => {
        const idx = currId ? terms.findIndex((t) => t.id === currId) : -1;
        if (idx < 0) return currId;
        const nextIdx = (idx + delta + terms.length) % terms.length;
        return terms[nextIdx]?.id ?? currId;
      });
    },
    [terms]
  );

  // Keyboard navigation while viewing a clause (ArrowLeft/ArrowRight to step, Escape to return)
  useEffect(() => {
    if (!activeTerm || selectedDeed || showNewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepClause(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepClause(-1);
      } else if (e.key === 'Escape') {
        setEditingId(null);
        setActiveTermId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTerm, selectedDeed, showNewModal, stepClause]);

  const handleClauseWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (terms.length <= 1 || editingId) return;
    const horizDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY)
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0;
    if (Math.abs(horizDelta) < 28) return;

    const now = Date.now();
    if (now - lastWheelNavRef.current < 420) return;
    lastWheelNavRef.current = now;
    stepClause(horizDelta > 0 ? 1 : -1);
  };

  const handleClauseTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (editingId) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleClauseTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (editingId || !touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      stepClause(dx < 0 ? 1 : -1);
    }
  };

  return (
    <AppShell
      onBack={
        activeTerm && enteredFromBoardRef.current
          ? () => {
              enteredFromBoardRef.current = false;
              setEditingId(null);
              setActiveTermId(null);
              if (typeof window !== 'undefined' && window.location.hash) {
                window.history.replaceState(null, '', '/negotiation-board');
              }
            }
          : undefined
      }
      disableModuleSwipe={Boolean(activeTerm)}
    >
      <div className="space-y-5">
        {bannerError && (
          <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
            {bannerError}
          </div>
        )}

        {!activeTerm ? (
          /* BOARD VIEW: Only Clause Buttons */
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white truncate">
                Cláusulas
              </h1>

              {canActExecutive && (
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nueva Cláusula</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {terms.map((term, idx) => {
                const isLocked = Boolean(term.locked_at);
                const clauseNumber = CLAUSE_NUMBER_BY_CODE[term.id_clausula] ?? String(idx + 1);
                const statusColor =
                  term.estado === 'aceptado'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : term.estado === 'rechazado'
                      ? 'text-red-500'
                      : 'text-amber-600 dark:text-amber-400';

                return (
                  <button
                    key={term.id}
                    type="button"
                    onClick={() => {
                      enteredFromBoardRef.current = true;
                      setEditingId(null);
                      setActiveTermId(term.id);
                    }}
                    className={`group apple-card text-left rounded-3xl p-5 sm:p-6 border transition-all duration-150 hover:scale-[1.01] active:scale-[0.99] cursor-pointer flex items-center justify-between gap-4 ${
                      isLocked
                        ? 'border-emerald-500/35 hover:border-emerald-500/55'
                        : 'border-black/8 dark:border-white/10 hover:border-black/20 dark:hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                          {clauseNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{term.id_clausula}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`inline-flex items-center gap-1 font-semibold uppercase ${statusColor}`}>
                          {isLocked && <Lock className="w-3 h-3" />}
                          {term.estado}
                        </span>
                      </div>

                      <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white leading-snug">
                        {clauseNumber}. {term.titulo}
                      </h2>
                    </div>

                    <ChevronRight className="w-5 h-5 text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-transform group-hover:translate-x-0.5 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* SINGLE CLAUSE DETAIL VIEW WITH LATERAL SCROLL/SWIPE */
          (() => {
            const term = activeTerm;
            const isLocked = Boolean(term.locked_at);
            const isEditing = editingId === term.id;
            const isBusy = busyId === term.id;
            const showHist = Boolean(expandedHistory[term.id]);
            const clauseNumber = CLAUSE_NUMBER_BY_CODE[term.id_clausula] ?? String(activeIdx + 1);

            return (
              <div
                onWheel={handleClauseWheel}
                onTouchStart={handleClauseTouchStart}
                onTouchEnd={handleClauseTouchEnd}
                className="space-y-4"
              >
                {/* Clause Position & Prev/Next Controls */}
                {terms.length > 1 && (
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                      {activeIdx + 1} / {terms.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => stepClause(-1)}
                      aria-label="Cláusula anterior"
                      className="p-2 rounded-full bg-black/6 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-neutral-900 dark:text-white transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepClause(1)}
                      aria-label="Cláusula siguiente"
                      className="p-2 rounded-full bg-black/6 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-neutral-900 dark:text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Focused Clause Card */}
                <article
                  key={term.id}
                  className={`apple-card rounded-3xl p-5 sm:p-7 space-y-5 border animate-appear ${
                    isLocked ? 'border-emerald-500/35' : 'border-black/8 dark:border-white/10'
                  }`}
                >
                  {/* Clause Header */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                          {term.id_clausula}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[term.categoria] ?? term.categoria}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold uppercase ${
                            term.estado === 'aceptado'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : term.estado === 'rechazado'
                                ? 'text-red-500'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isLocked && <Lock className="w-3 h-3" />}
                          {term.estado}
                        </span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                        {clauseNumber}. {term.titulo}
                      </h2>
                    </div>

                    {/* Bilateral Approval Status */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          term.aprobado_titular
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Titular: {term.aprobado_titular ? 'Aprobado' : 'Pendiente'}
                      </span>
                      <span aria-hidden="true" className="text-neutral-400">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          term.aprobado_inversor
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-neutral-500 dark:text-neutral-400'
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
                      <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Propuesta Titular (iCLOM)
                      </div>
                      {isEditing ? (
                        <textarea
                          rows={4}
                          value={draftTitular}
                          onChange={(e) => setDraftTitular(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/15 text-xs outline-none"
                        />
                      ) : (
                        <p className="text-sm leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                          {term.propuesta_titular || 'Sin propuesta registrada'}
                        </p>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-black/4 dark:bg-white/5 space-y-1.5">
                      <div className="text-xs font-semibold text-purple-600 dark:text-purple-400">
                        Contrapropuesta Inversor (China)
                      </div>
                      {isEditing ? (
                        <textarea
                          rows={4}
                          value={draftInversor}
                          onChange={(e) => setDraftInversor(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/10 dark:border-white/15 text-xs outline-none"
                        />
                      ) : (
                        <p className="text-sm leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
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
                        type="button"
                        onClick={() => setSelectedDeed(term)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
                      >
                        <FileJson className="w-3.5 h-3.5" />
                        Ver Acta JSON
                      </button>
                    </div>
                  )}

                  {/* Actions Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-black/6 dark:border-white/8">
                    <button
                      type="button"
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
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3.5 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => saveProposalEdit(term)}
                              className="px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Guardar Cambios
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditing(term)}
                              className="px-4 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                            >
                              Editar Propuestas
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDecision(term, 'rechazado')}
                              className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-red-500/12 text-red-500 hover:bg-red-500/20 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Rechazar
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDecision(term, 'aceptado')}
                              className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aprobar ({profile?.role === 'owner' ? 'Titular' : 'Inversor'})
                            </button>
                            {!isSupabaseConfigured && term.aprobado_titular && !term.aprobado_inversor && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDecision(term, 'aceptado', true)}
                                className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold cursor-pointer"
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
                    <div className="pt-3 space-y-2 border-t border-black/6 dark:border-white/8">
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
                            <span className="text-[11px] text-neutral-500 font-mono tabular-nums" suppressHydrationWarning>
                              {new Date(h.timestamp).toLocaleString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>

                {/* Clause Step Indicator Dots */}
                {terms.length > 1 && (
                  <div className="flex items-center justify-center gap-1.5 pt-1">
                    {terms.map((item) => {
                      const isCurr = item.id === term.id;
                      return (
                        <button
                          key={`dot-${item.id}`}
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setActiveTermId(item.id);
                          }}
                          aria-label={`${item.id_clausula}: ${item.titulo}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            isCurr
                              ? 'w-6 bg-neutral-900 dark:bg-white'
                              : 'w-1.5 bg-neutral-400/45 hover:bg-neutral-500'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()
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
                      {CATEGORY_LABELS[c]}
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
