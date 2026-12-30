'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  ArrowUpRight,
  Box,
  CheckCircle2,
  Download,
  Eye,
  Layers,
  Lightbulb,
  Lock,
  Plus,
  Shield,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Cad3DViewer } from '@/components/Cad3DViewer';
import { DocumentUploadModal } from '@/components/DocumentUploadModal';
import { ProductSectionSelector } from '@/components/ProductSectionSelector';
import { RdAccessModal } from '@/components/RdAccessModal';
import { RdCapsuleModal, type LocalCapsuleItem } from '@/components/RdCapsuleModal';
import { RdImprovementModal } from '@/components/RdImprovementModal';
import { WatermarkedPdfViewer } from '@/components/WatermarkedPdfViewer';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { pickText } from '@/data/engineeringSections';
import { RD_IMPROVEMENTS, type RdImprovement } from '@/data/rdImprovements';
import {
  getRdSection,
  makeProductTag,
  matchesProductSection,
  RD_SELECTOR_ITEMS,
  type RdProductSectionId,
} from '@/data/vaultProductSections';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchCadReadonlySession,
  fetchProtectedBinaryDownload,
  fetchProtectedPdf,
  isCad3DFile,
  type OpenedCadPreview,
  type OpenedPdfPreview,
} from '@/lib/vaultAccess';
import type { VaultDocument } from '@/types/database';

export default function RdVaultPage() {
  const { profile, hasRdAccess } = useAuth();
  const { lang, t } = useI18n();

  const [selectedSection, setSelectedSection] = useState<RdProductSectionId>('v2_0');
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [accessDoc, setAccessDoc] = useState<VaultDocument | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<OpenedPdfPreview | null>(null);
  const [cadPreview, setCadPreview] = useState<OpenedCadPreview | null>(null);
  const [selectedImprovement, setSelectedImprovement] = useState<RdImprovement | null>(null);
  const [showNewCapsule, setShowNewCapsule] = useState(false);
  const [activeCapsuleId, setActiveCapsuleId] = useState<string | null>(null);
  const [uploadCapsuleTag, setUploadCapsuleTag] = useState<string | null>(null);
  const [localCapsules, setLocalCapsules] = useState<LocalCapsuleItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('iclom_rd_capsules_v1');
      return raw ? (JSON.parse(raw) as LocalCapsuleItem[]) : [];
    } catch {
      return [];
    }
  });

  const isOwner = profile?.role === 'owner';
  const isZh = lang === 'zh';
  const activeRdSection = useMemo(() => getRdSection(selectedSection), [selectedSection]);

  const loadRdDocs = useCallback(async () => {
    if (!profile || !hasRdAccess || !isSupabaseConfigured) {
      setDocs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      const { data } = await supabase
        .from('documents')
        .select('*')
        .eq('module', 'rd')
        .eq('subsection', 'future_rd')
        .eq('is_latest', true)
        .order('created_at', { ascending: false });

      setDocs((data as VaultDocument[]) ?? []);
    } catch {
      setDocs([]);
    } finally {
      setLoading(false);
    }
  }, [profile, hasRdAccess]);

  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace(/^#/, '') as RdProductSectionId;
      if (RD_SELECTOR_ITEMS.some((s) => s.id === hash)) {
        setSelectedSection(hash);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  useEffect(() => {
    loadRdDocs();
  }, [loadRdDocs]);

  const countsBySection = useMemo(() => {
    const counts: Partial<Record<RdProductSectionId, number>> = {};
    for (const item of RD_SELECTOR_ITEMS) {
      const fileCount = docs.filter((doc) =>
        matchesProductSection(doc, item.id, 'ideas_hub')
      ).length;
      const improvementCount = RD_IMPROVEMENTS.filter(
        (imp) => imp.productSection === item.id
      ).length;
      counts[item.id] = fileCount + improvementCount;
    }
    return counts;
  }, [docs]);

  const sectionImprovements = useMemo(
    () => RD_IMPROVEMENTS.filter((imp) => imp.productSection === selectedSection),
    [selectedSection]
  );

  const sectionDocs = useMemo(
    () => docs.filter((doc) => matchesProductSection(doc, selectedSection, 'ideas_hub')),
    [docs, selectedSection]
  );

  // Agrupar cápsulas de la sección activa: mejoras documentadas + cápsulas subidas (BD o local)
  const sectionCapsules = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      description: string;
      improvement?: RdImprovement;
      files: VaultDocument[];
      localFiles?: LocalCapsuleItem['files'];
    }> = [];

    for (const imp of sectionImprovements) {
      items.push({
        id: `imp:${imp.id}`,
        title: `${imp.code} · ${isZh ? imp.titleZh : imp.titleEs}`,
        description: isZh ? imp.summaryZh : imp.summaryEs,
        improvement: imp,
        files: sectionDocs.filter((d) =>
          (d.change_notes ?? '').includes(`[CAPSULA:imp:${imp.id}]`)
        ),
      });
    }

    const byCapsuleTag = new Map<string, VaultDocument[]>();
    for (const doc of sectionDocs) {
      const match = (doc.change_notes ?? '').match(/\[CAPSULA:([^\]]+)\]/);
      if (match && !match[1].startsWith('imp:')) {
        const list = byCapsuleTag.get(match[1]) ?? [];
        list.push(doc);
        byCapsuleTag.set(match[1], list);
      }
    }
    for (const [capId, capFiles] of byCapsuleTag.entries()) {
      const first = capFiles[0];
      const cleanDesc = (first.change_notes ?? '')
        .replace(/\[PRODUCTO:[^\]]+\]/g, '')
        .replace(/\[CAPSULA:[^\]]+\]/g, '')
        .trim();
      items.push({
        id: capId,
        title: first.title,
        description: cleanDesc || 'Sin descripción adicional.',
        files: capFiles,
      });
    }

    for (const lc of localCapsules.filter((c) => c.sectionId === selectedSection)) {
      items.push({
        id: lc.id,
        title: lc.title,
        description: lc.description || 'Sin descripción adicional.',
        files: [],
        localFiles: lc.files,
      });
    }

    return items;
  }, [sectionImprovements, sectionDocs, localCapsules, selectedSection, isZh]);

  const activeCapsule = useMemo(
    () => sectionCapsules.find((c) => c.id === activeCapsuleId) ?? sectionCapsules[0] ?? null,
    [sectionCapsules, activeCapsuleId]
  );

  const handleOpen = async (doc: VaultDocument, mode: 'preview' | 'download') => {
    setActionError(null);
    try {
      const ext = doc.file_extension.toLowerCase();
      if (isCad3DFile(ext)) {
        const cad = await fetchCadReadonlySession(doc);
        setCadPreview(cad);
      } else if (ext === 'pdf') {
        const opened = await fetchProtectedPdf(doc, mode);
        if (mode === 'preview') setPreviewDoc(opened);
      } else {
        await fetchProtectedBinaryDownload(doc);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Acceso denegado');
    }
  };

  return (
    <AppShell>
      {!hasRdAccess ? (
        <div className="apple-card rounded-3xl p-10 max-w-lg mx-auto my-8 text-center">
          <Lock className="w-8 h-8 mx-auto text-neutral-600 dark:text-neutral-300 mb-3" />
          <p className="text-sm text-neutral-600 dark:text-neutral-200">{t.vault.noPermission}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-purple-600 dark:text-purple-400 mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.vault.rdPrivateBadge}</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">{t.vault.rd.title}</h1>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5">
                {t.vault.rd.desc}
              </p>
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => setShowUpload(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer self-start whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t.vault.uploadBtn}</span>
              </button>
            )}
          </div>

          {actionError && (
            <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
              {actionError}
            </div>
          )}

          {/* Product R&D Sections Selector: 01 V1.0 -> 11 Full Bath + 12 Hub de Ideas */}
          <ProductSectionSelector
            items={RD_SELECTOR_ITEMS}
            selectedId={selectedSection}
            onSelect={setSelectedSection}
            lang={lang}
            countsBySection={countsBySection}
            extraFamilyFilter={{
              id: 'ideas',
              label: { es: 'Hub de Ideas', en: 'Ideas Hub', zh: '创意孵化中心' },
            }}
            heading={
              isZh
                ? '未来研发分区 (01 V1.0 — 11 Full Bath + 12 创意孵化中心)'
                : lang === 'en'
                  ? 'Future R&D Sections (01 V1.0 — 11 Full Bath + 12 Ideas Hub)'
                  : 'Secciones de I+D Futuro (01 V1.0 — 11 Full Bath + 12 Hub de Ideas)'
            }
            subheading={
              isZh
                ? '覆盖各产品线演进路线，并预留开放式创意孵化中心用于全新构想与未来实施'
                : lang === 'en'
                  ? 'Evolution tracks for every product line plus an open Ideas Hub for future implementations'
                  : 'Todas las líneas de producto preparadas con su alcance de innovación, dejando la puerta abierta a nuevas implementaciones en el Hub de Ideas'
            }
          />

          {/* Selected R&D Section Explanation & Focus Card */}
          <article
            className={`apple-card ${
              selectedSection === 'stone'
                ? 'vault-rim-gold-glow'
                : selectedSection === 'ideas_hub'
                  ? 'vault-rim-purple-glow'
                  : 'vault-rim-purple'
            } rounded-3xl p-6 sm:p-7 space-y-5 transition-all`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                    {activeRdSection.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{pickText(activeRdSection.categoryLabel, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{pickText(activeRdSection.stageLabel, lang)}</span>
                </div>

                <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white flex items-center gap-2">
                  {selectedSection === 'ideas_hub' && (
                    <Lightbulb className="w-5 h-5 text-amber-500 shrink-0" />
                  )}
                  <span>{activeRdSection.name}</span>
                </h2>

                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {pickText(activeRdSection.explanation, lang)}
                </p>
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setShowUpload(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {isZh
                      ? `上传至 ${activeRdSection.name}`
                      : lang === 'en'
                        ? `Upload to ${activeRdSection.name}`
                        : `Subir a ${activeRdSection.name}`}
                  </span>
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-black/8 dark:border-white/10 space-y-2">
              <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                {selectedSection === 'ideas_hub'
                  ? isZh
                    ? '开放式未来构想方向'
                    : lang === 'en'
                      ? 'Open exploration & future implementation tracks'
                      : 'Líneas abiertas para nuevas implementaciones'
                  : isZh
                    ? '本分区核心研发方向'
                    : lang === 'en'
                      ? 'Planned R&D focus areas for this section'
                      : 'En qué consiste la I+D prevista en esta sección'}
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {activeRdSection.focusAreas.map((focus) => (
                  <li
                    key={focus.es}
                    className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />
                    <span>{pickText(focus, lang)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-neutral-500 dark:text-neutral-400 pt-3 border-t border-black/8 dark:border-white/10">
              {pickText(activeRdSection.ipRule, lang)}
            </p>
          </article>

          {/* Cápsulas de implementación / mejora de la sección */}
          <section className="apple-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-neutral-950 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-purple-500" />
                  <span>Cápsulas de implementación · {activeRdSection.name}</span>
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Selecciona una cápsula para ver su descripción, planos/archivos y autorizar accesos.
                </p>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setShowNewCapsule(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Subir cápsula</span>
                </button>
              )}
            </div>

            {sectionCapsules.length === 0 ? (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 py-3">
                Todavía no hay cápsulas en esta sección. Pulsa &ldquo;Subir cápsula&rdquo; para crear la primera.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {sectionCapsules.map((cap) => {
                    const isSelected = activeCapsule?.id === cap.id;
                    return (
                      <button
                        key={cap.id}
                        type="button"
                        onClick={() => setActiveCapsuleId(cap.id)}
                        className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-sm'
                            : 'bg-black/6 dark:bg-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-black/10 dark:hover:bg-white/15'
                        }`}
                      >
                        {cap.title}
                      </button>
                    );
                  })}
                </div>

                {activeCapsule && (
                  <div className="mt-2 p-4 sm:p-5 rounded-2xl bg-black/4 dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 max-w-3xl">
                        <h4 className="text-base font-semibold text-neutral-950 dark:text-white">
                          {activeCapsule.title}
                        </h4>
                        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                          {activeCapsule.description}
                        </p>
                      </div>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setUploadCapsuleTag(activeCapsule.id);
                            setShowUpload(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/8 dark:bg-white/12 text-xs font-semibold cursor-pointer hover:bg-black/12 dark:hover:bg-white/20"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Subir archivo</span>
                        </button>
                      )}
                    </div>

                    {activeCapsule.files.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-black/8 dark:border-white/10">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                          Archivos de la cápsula ({activeCapsule.files.length})
                        </div>
                        <div className="divide-y divide-black/6 dark:divide-white/8">
                          {activeCapsule.files.map((f) => (
                            <div
                              key={f.id}
                              className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">{f.file_name}</div>
                                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 uppercase">
                                  .{f.file_extension || 'file'}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleOpen(f, 'preview')}
                                  className="px-3 py-1.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-medium cursor-pointer"
                                >
                                  Ver
                                </button>
                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => setAccessDoc(f)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 text-xs font-semibold cursor-pointer"
                                  >
                                    <Shield className="w-3 h-3" />
                                    <span>Autorizar</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeCapsule.localFiles && activeCapsule.localFiles.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-black/8 dark:border-white/10">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                          Archivos adjuntos ({activeCapsule.localFiles.length})
                        </div>
                        {activeCapsule.localFiles.map((lf) => (
                          <div key={lf.id} className="text-xs text-neutral-700 dark:text-neutral-200 flex items-center justify-between py-1">
                            <span>{lf.name}</span>
                            <span className="text-[11px] uppercase text-neutral-500">.{lf.extension}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/8 dark:border-white/10">
                      {activeCapsule.improvement ? (
                        <button
                          type="button"
                          onClick={() => setSelectedImprovement(activeCapsule.improvement!)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-semibold cursor-pointer"
                        >
                          <span>Ver ficha técnica completa</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          Cápsula confidencial I+D
                        </span>
                      )}

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            if (activeCapsule.files[0]) {
                              setAccessDoc(activeCapsule.files[0]);
                            } else {
                              setActionError('Sube al menos un archivo a la cápsula para asignar permisos individuales en Supabase.');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>Autorizar</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Documented R&D Improvements belonging to this section (e.g., ID-01 under V2.0) */}
          {sectionImprovements.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                    {isZh
                      ? `${activeRdSection.name} · 已归档研发技术改进`
                      : `Mejoras de I+D documentadas · ${activeRdSection.name}`}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {isZh
                      ? '按项归档的下一代 iCLOM 机械与工程演进方案'
                      : 'Evoluciones mecánicas y técnicas documentadas paso a paso para esta línea'}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap shrink-0">
                  {sectionImprovements.length}{' '}
                  {isZh
                    ? '项改进'
                    : sectionImprovements.length === 1
                      ? 'mejora'
                      : 'mejoras'}
                </span>
              </div>

              <div className="space-y-4">
                {sectionImprovements.map((item) => {
                  const title = isZh ? item.titleZh : item.titleEs;
                  const summary = isZh ? item.summaryZh : item.summaryEs;
                  const stage = isZh ? item.stageZh : item.stageEs;
                  return (
                    <article
                      key={item.id}
                      className="apple-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedImprovement(item)}
                        className="lg:col-span-6 relative aspect-video lg:aspect-auto lg:min-h-[290px] bg-black overflow-hidden group cursor-pointer text-left"
                        aria-label={`Ampliar ${title}`}
                      >
                        <Image
                          src={item.imagePath}
                          alt={isZh ? item.imageAltZh : item.imageAltEs}
                          fill
                          unoptimized
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          sizes="(max-width: 1024px) 100vw, 50vw"
                        />
                      </button>

                      <div className="lg:col-span-6 p-6 sm:p-7 flex flex-col justify-between gap-5">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                            <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                              {item.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{stage}</span>
                          </div>

                          <h4 className="text-lg sm:text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                            {item.index}. {title}
                          </h4>

                          <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                            {summary}
                          </p>

                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-black/8 dark:border-white/10 text-xs">
                            {item.specs.slice(0, 2).map((spec) => (
                              <div key={spec.labelEs}>
                                <dt className="text-neutral-500 dark:text-neutral-400">
                                  {isZh ? spec.labelZh : spec.labelEs}
                                </dt>
                                <dd className="font-medium text-neutral-900 dark:text-neutral-100 mt-0.5">
                                  {isZh ? spec.valueZh : spec.valueEs}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => setSelectedImprovement(item)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>{isZh ? '查看完整技术文档' : 'Ver ficha técnica'}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>

                          <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                            {isZh ? '专利申请前保密' : 'Confidencial · Pre-patente'}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Uploaded Confidential R&D Files for Selected Section */}
          <div
            className={`apple-card ${
              selectedSection === 'stone' ? 'vault-rim-gold' : 'vault-rim-purple'
            } rounded-3xl p-5 sm:p-6 space-y-4 transition-all`}
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-black/8 dark:border-white/10">
              <div>
                <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  {isZh
                    ? `保密研发档案 · ${activeRdSection.name}`
                    : `Archivos confidenciales I+D · ${activeRdSection.name}`}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono tabular-nums">
                  {activeRdSection.code} · {sectionDocs.length}{' '}
                  {isZh ? '份文件' : sectionDocs.length === 1 ? 'archivo' : 'archivos'}
                </p>
              </div>
              {selectedSection !== 'v2_0' && (
                <button
                  type="button"
                  onClick={() => setSelectedSection('v2_0')}
                  className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                >
                  {isZh ? '查看 ID-01 (V2.0) →' : 'Ver ID-01 en V2.0 →'}
                </button>
              )}
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-neutral-600 dark:text-neutral-300">
                {t.loading}
              </div>
            ) : sectionDocs.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs font-medium text-neutral-700 dark:text-neutral-200">
                  {selectedSection === 'ideas_hub'
                    ? isZh
                      ? '创意孵化中心已就绪 — 随时记录新功能构想、草图或未来业务原型'
                      : 'Hub de Ideas preparado · Espacio abierto a futuras implementaciones, bocetos y conceptos pre-patente'
                    : isZh
                      ? `${activeRdSection.name} 研发区已就绪 — 待上传原型图纸与技术方案`
                      : `Sección I+D ${activeRdSection.name} preparada · A falta de añadir documentos, bocetos o prototipos`}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {isZh
                    ? '所有上传文件默认仅所有者可见，可按单个文件授权。'
                    : 'Cada archivo subido queda protegido bajo autorización selectiva individual desde Gestión de acceso I+D.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {sectionDocs.map((doc) => {
                  const ext = doc.file_extension.toLowerCase();
                  const isCad = isCad3DFile(ext);
                  const isPdf = ext === 'pdf';
                  return (
                    <div
                      key={doc.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold">
                          {lang === 'zh' && doc.title_zh ? doc.title_zh : doc.title}
                        </div>
                        <div
                          className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5 font-mono tabular-nums"
                          suppressHydrationWarning
                        >
                          {doc.file_name} · {new Date(doc.created_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isCad && (
                          <button
                            type="button"
                            onClick={() => handleOpen(doc, 'preview')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Box className="w-3.5 h-3.5" />
                            <span>Inspeccionar 3D</span>
                          </button>
                        )}
                        {isPdf && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpen(doc, 'preview')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{t.vault.previewWatermarked}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpen(doc, 'download')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF Estampado</span>
                            </button>
                          </>
                        )}
                        {!isPdf && !isCad && (
                          <button
                            type="button"
                            onClick={() => handleOpen(doc, 'download')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t.vault.downloadSigned}</span>
                          </button>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => setAccessDoc(doc)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 text-xs font-semibold cursor-pointer"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>{t.vault.manageRdAccess}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedImprovement && profile && (
        <RdImprovementModal
          improvement={selectedImprovement}
          viewerName={profile.full_name}
          viewerEmail={profile.email}
          onClose={() => setSelectedImprovement(null)}
        />
      )}

      {showNewCapsule && (
        <RdCapsuleModal
          sectionId={selectedSection}
          sectionName={activeRdSection.name}
          onClose={() => setShowNewCapsule(false)}
          onCreated={(localCap) => {
            if (localCap) {
              const next = [localCap, ...localCapsules];
              setLocalCapsules(next);
              try {
                localStorage.setItem('iclom_rd_capsules_v1', JSON.stringify(next));
              } catch {}
              setActiveCapsuleId(localCap.id);
            } else {
              loadRdDocs();
            }
          }}
        />
      )}

      {showUpload && (
        <DocumentUploadModal
          module="rd"
          subsection="future_rd"
          defaultDescription={
            uploadCapsuleTag
              ? `${makeProductTag(selectedSection)} [CAPSULA:${uploadCapsuleTag}]`
              : makeProductTag(selectedSection)
          }
          sectionLabel={`${activeRdSection.code} · ${activeRdSection.name}`}
          accept=".txt,.md,.pdf,.png,.jpg,.jpeg,.webp,.svg,.dwg,.dxf,.step,.stp,.stl,.iges,.igs,.sldprt,.sldasm,.zip,.docx"
          onClose={() => {
            setShowUpload(false);
            setUploadCapsuleTag(null);
          }}
          onUploaded={loadRdDocs}
        />
      )}

      {accessDoc && <RdAccessModal document={accessDoc} onClose={() => setAccessDoc(null)} />}

      {previewDoc && (
        <WatermarkedPdfViewer
          pdfData={previewDoc.bytes}
          fileName={previewDoc.fileName}
          watermarkStamp={previewDoc.watermark}
          onClose={() => setPreviewDoc(null)}
        />
      )}

      {cadPreview && (
        <Cad3DViewer
          documentId={cadPreview.documentId}
          fileName={cadPreview.fileName}
          fileExtension={cadPreview.fileExtension}
          readonlyUrl={cadPreview.readonlyUrl}
          watermarkStamp={cadPreview.watermark}
          onClose={() => setCadPreview(null)}
        />
      )}
    </AppShell>
  );
}
