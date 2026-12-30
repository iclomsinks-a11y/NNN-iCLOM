'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Box,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Layers,
  Lock,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Cad3DViewer } from '@/components/Cad3DViewer';
import { DocumentUploadModal } from '@/components/DocumentUploadModal';
import { NdaGateBanner } from '@/components/NdaGateBanner';
import { ProductSectionSelector } from '@/components/ProductSectionSelector';
import { WatermarkedPdfViewer } from '@/components/WatermarkedPdfViewer';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import {
  ENGINEERING_SECTIONS,
  getEngineeringSection,
  pickText,
} from '@/data/engineeringSections';
import type { ProductSectionItem } from '@/data/vaultProductSections';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchCadReadonlySession,
  fetchProtectedBinaryDownload,
  fetchProtectedPdf,
  isCad3DFile,
  type OpenedCadPreview,
  type OpenedPdfPreview,
} from '@/lib/vaultAccess';
import type { EngineeringSubsection, VaultDocument } from '@/types/database';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

const ENGINEERING_SELECTOR_ITEMS: ProductSectionItem<EngineeringSubsection>[] =
  ENGINEERING_SECTIONS.map((sec) => ({
    id: sec.id,
    code: sec.code,
    family: sec.family,
    name: sec.name,
    shortLabel: sec.shortLabel,
    subtitle: sec.categoryLabel,
  }));

export default function EngineeringVaultPage() {
  const { profile } = useAuth();
  const { lang, t } = useI18n();

  const [tab, setTab] = useState<EngineeringSubsection>('v1_0');
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [countsBySection, setCountsBySection] = useState<
    Partial<Record<EngineeringSubsection, number>>
  >({});
  const [canUpload, setCanUpload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<OpenedPdfPreview | null>(null);
  const [cadPreview, setCadPreview] = useState<OpenedCadPreview | null>(null);

  const ndaCleared = profile ? profile.role === 'owner' || profile.nda_accepted : false;
  const isOwner = profile?.role === 'owner';
  const activeSection = useMemo(() => getEngineeringSection(tab), [tab]);

  const loadSectionCounts = useCallback(async () => {
    if (!profile || !ndaCleared || !isSupabaseConfigured) {
      setCountsBySection({});
      return;
    }
    try {
      const supabase = getSupabaseClient();
      const { data } = await supabase
        .from('documents')
        .select('subsection')
        .eq('module', 'engineering')
        .eq('is_latest', true);

      const next: Partial<Record<EngineeringSubsection, number>> = {};
      for (const row of (data as Array<{ subsection: EngineeringSubsection }>) ?? []) {
        next[row.subsection] = (next[row.subsection] ?? 0) + 1;
      }
      setCountsBySection(next);
    } catch {
      setCountsBySection({});
    }
  }, [profile, ndaCleared]);

  const loadEngineeringDocs = useCallback(
    async (sub: EngineeringSubsection) => {
      if (!profile || !ndaCleared) {
        setLoading(false);
        return;
      }
      if (!isSupabaseConfigured) {
        setDocs([]);
        setCanUpload(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const supabase = getSupabaseClient();
        const [{ data, error: docsError }, { data: writeOk, error: permError }] = await Promise.all([
          supabase
            .from('documents')
            .select('*')
            .eq('module', 'engineering')
            .eq('subsection', sub)
            .eq('is_latest', true)
            .order('created_at', { ascending: false }),
          supabase.rpc('has_folder_access', {
            uid: profile.id,
            mod: 'engineering',
            sub,
            need_write: true,
          }),
        ]);
        setDocs(docsError ? [] : ((data as VaultDocument[]) ?? []));
        setCanUpload(permError ? isOwner : Boolean(writeOk) || isOwner);
      } catch {
        setDocs([]);
        setCanUpload(isOwner);
      } finally {
        setLoading(false);
      }
    },
    [profile, ndaCleared, isOwner]
  );

  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace(/^#/, '') as EngineeringSubsection;
      if (ENGINEERING_SECTIONS.some((s) => s.id === hash)) {
        setTab(hash);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  useEffect(() => {
    loadSectionCounts();
  }, [loadSectionCounts]);

  useEffect(() => {
    setSearchQuery('');
    loadEngineeringDocs(tab);
  }, [tab, loadEngineeringDocs]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.file_name.toLowerCase().includes(q) ||
        (d.change_notes && d.change_notes.toLowerCase().includes(q))
    );
  }, [docs, searchQuery]);

  const handleOpenPdf = async (doc: VaultDocument, mode: 'preview' | 'download') => {
    setActionError(null);
    setOpeningId(doc.id);
    try {
      const opened = await fetchProtectedPdf(doc, mode);
      if (mode === 'preview') {
        setPreviewDoc(opened);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error abriendo PDF protegido');
    } finally {
      setOpeningId(null);
    }
  };

  const handleOpenCad3D = async (doc: VaultDocument) => {
    setActionError(null);
    setOpeningId(doc.id);
    try {
      const session = await fetchCadReadonlySession(doc);
      setCadPreview(session);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error abriendo visor 3D CAD');
    } finally {
      setOpeningId(null);
    }
  };

  const handleOwnerBinaryDownload = async (doc: VaultDocument) => {
    setActionError(null);
    setOpeningId(doc.id);
    try {
      await fetchProtectedBinaryDownload(doc);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error descargando binario');
    } finally {
      setOpeningId(null);
    }
  };

  const openDemoTitanium3D = () => {
    setCadPreview({
      documentId: 'demo-titanium-step',
      fileName: 'iCLOM_Titanium_FlushSink_DoubleHollowShaft_v2.step',
      fileExtension: 'step',
      readonlyUrl: '',
      watermark: `CONFIDENCIAL iCLOM | ${profile?.full_name || 'Dirección iCLOM'} | ${new Date().toISOString().slice(0, 16)} UTC`,
    });
  };

  const handleUploaded = () => {
    loadEngineeringDocs(tab);
    loadSectionCounts();
  };

  return (
    <AppShell>
      {!ndaCleared ? (
        <NdaGateBanner blocking />
      ) : (
        <div className="space-y-6">
          {/* Top Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {t.vault.engineering.title}
              </h1>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5">
                {t.vault.engineering.desc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
              <button
                type="button"
                onClick={openDemoTitanium3D}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Box className="w-4 h-4" />
                <span>Visor 3D CAD (Demo Titanio)</span>
              </button>

              {canUpload && (
                <button
                  type="button"
                  onClick={() => setShowUpload(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.vault.uploadBtn}</span>
                </button>
              )}
            </div>
          </div>

          {/* Security notice for CAD & PDF server watermarking */}
          <div className="apple-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-neutral-700 dark:text-neutral-200">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                Los PDFs se estampan en el servidor con tu identidad e IP. Los planos STEP/STL se inspeccionan en 3D sin descarga local.
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
              <Lock className="w-3.5 h-3.5" />
              Subidas TUS Reanudables (&gt;50 MB)
            </span>
          </div>

          {actionError && (
            <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
              {actionError}
            </div>
          )}

          {/* Product Line Sections Index: 01 V1.0 -> 11 Full Bath */}
          <ProductSectionSelector
            items={ENGINEERING_SELECTOR_ITEMS}
            selectedId={tab}
            onSelect={setTab}
            lang={lang}
            countsBySection={countsBySection}
            heading={
              lang === 'zh'
                ? '产品线工程目录 (01 V1.0 — 11 Full Bath)'
                : lang === 'en'
                  ? 'Product Line Engineering Sections (01 V1.0 — 11 Full Bath)'
                  : 'Secciones de Producto e Ingeniería (01 V1.0 — 11 Full Bath)'
            }
            subheading={
              lang === 'zh'
                ? '按产品线与业务模块独立归档技术规范、CAD 3D 模型与加工图纸'
                : lang === 'en'
                  ? 'Select any product line or module to review its engineering architecture and CAD/PDF files'
                  : 'Selecciona cualquier versión o línea de negocio para consultar su alcance técnico y su carpeta de planos y CAD'
            }
          />

          {/* Selected Product Engineering Architecture Overview */}
          <article
            className={`apple-card ${
              tab === 'stone' ? 'vault-rim-gold-glow' : 'vault-rim-silver'
            } rounded-3xl overflow-hidden transition-all`}
          >
            <div
              className={
                activeSection.image
                  ? 'grid grid-cols-1 lg:grid-cols-12 items-stretch'
                  : 'block'
              }
            >
              {activeSection.image && (
                <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-[320px] bg-black overflow-hidden">
                  <Image
                    src={activeSection.image}
                    alt={
                      activeSection.imageAlt
                        ? pickText(activeSection.imageAlt, lang)
                        : activeSection.name
                    }
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 42vw"
                  />
                  {activeSection.imageCaption && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-5 pt-10 pb-4">
                      <p className="text-[11px] leading-relaxed text-neutral-200">
                        {pickText(activeSection.imageCaption, lang)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div
                className={`${activeSection.image ? 'lg:col-span-7' : ''} p-6 sm:p-7 space-y-5`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                    <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                      {activeSection.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{pickText(activeSection.categoryLabel, lang)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pickText(activeSection.stageLabel, lang)}</span>
                  </div>

                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    {activeSection.name}
                  </h2>

                  <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    {pickText(activeSection.summary, lang)}
                  </p>
                </div>

                {/* Technical Specifications Grid */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 pt-4 border-t border-black/8 dark:border-white/10 text-xs">
                  {activeSection.specs.map((spec) => (
                    <div key={spec.label.es}>
                      <dt className="text-neutral-500 dark:text-neutral-400">
                        {pickText(spec.label, lang)}
                      </dt>
                      <dd className="font-medium text-neutral-900 dark:text-neutral-100 mt-0.5 leading-snug">
                        {pickText(spec.value, lang)}
                      </dd>
                    </div>
                  ))}
                </dl>

                {/* Deliverables expected in this section */}
                <div className="pt-4 border-t border-black/8 dark:border-white/10 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                    <Layers className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                    <span>
                      {lang === 'zh'
                        ? '本分区归档的技术文档范围'
                        : lang === 'en'
                          ? 'Technical documentation archived in this section'
                          : 'Documentación técnica prevista en esta sección'}
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {activeSection.deliverables.map((deliv) => (
                      <li
                        key={deliv.es}
                        className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{pickText(deliv, lang)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {activeSection.upgradeNote && (
                  <p className="text-xs text-neutral-700 dark:text-neutral-200 pt-3 border-t border-black/8 dark:border-white/10 leading-relaxed">
                    {pickText(activeSection.upgradeNote, lang)}
                  </p>
                )}
              </div>
            </div>
          </article>

          {/* Documents Vault for Active Product Section */}
          <div
            className={`apple-card ${
              tab === 'stone' ? 'vault-rim-gold' : 'vault-rim-silver'
            } rounded-3xl p-5 sm:p-6 space-y-4 transition-all`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/8 dark:border-white/10">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-neutral-950 dark:text-white">
                  <FolderOpen className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                  <span>
                    {lang === 'zh'
                      ? `技术文档库 · ${activeSection.name}`
                      : lang === 'en'
                        ? `Technical Files · ${activeSection.name}`
                        : `Repositorio Técnico · ${activeSection.name}`}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono tabular-nums">
                  {activeSection.code} · {docs.length}{' '}
                  {lang === 'zh'
                    ? '份已归档文件'
                    : lang === 'en'
                      ? docs.length === 1
                        ? 'archived file'
                        : 'archived files'
                      : docs.length === 1
                        ? 'documento archivado'
                        : 'documentos archivados'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {docs.length > 0 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={lang === 'zh' ? '筛选图纸...' : 'Filtrar planos...'}
                      className="pl-8 pr-3 py-1.5 rounded-full bg-black/4 dark:bg-white/8 border border-black/10 dark:border-white/10 text-xs outline-none focus:border-blue-500 w-44"
                    />
                  </div>
                )}

                {canUpload && (
                  <button
                    type="button"
                    onClick={() => setShowUpload(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'zh'
                        ? `上传至 ${activeSection.shortLabel}`
                        : lang === 'en'
                          ? `Upload to ${activeSection.shortLabel}`
                          : `Subir a ${activeSection.shortLabel}`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-neutral-600 dark:text-neutral-300">
                {t.loading}
              </div>
            ) : filteredDocs.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm font-medium text-neutral-800 dark:text-neutral-100">
                  {docs.length === 0
                    ? lang === 'zh'
                      ? `${activeSection.name} 分区已就绪，待上传 CAD 与工程图纸`
                      : lang === 'en'
                        ? `${activeSection.name} section ready — awaiting CAD files & technical drawings`
                        : `Sección ${activeSection.name} preparada · A falta de añadir planos y archivos CAD`
                    : lang === 'zh'
                      ? '没有匹配的文档'
                      : 'No hay documentos que coincidan con el filtro'}
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                  {lang === 'zh'
                    ? '支持上传 .STEP、.STL、.IGES、.SLDPRT/.SLDASM 与带水印 PDF 技术图纸。'
                    : lang === 'en'
                      ? 'Upload .STEP, .STL, .IGES, .SLDPRT/.SLDASM assemblies and watermarked .PDF drawings directly to this product section.'
                      : 'Sube aquí planos .PDF con marca de agua y ensamblajes 3D (.STEP, .STL, .IGES, .SLDPRT/.SLDASM, .DXF) específicos de esta línea.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {canUpload && (
                    <button
                      type="button"
                      onClick={() => setShowUpload(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'zh'
                          ? '上传首批技术文件'
                          : lang === 'en'
                            ? 'Upload first technical file'
                            : 'Añadir primer plano o CAD'}
                      </span>
                    </button>
                  )}
                  {activeSection.supportsTitanium3DDemo && (
                    <button
                      type="button"
                      onClick={openDemoTitanium3D}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-semibold cursor-pointer hover:bg-blue-500/25"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>Abrir ensamblaje 3D Titanio (solo lectura)</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {filteredDocs.map((doc) => {
                  const ext = doc.file_extension.toLowerCase();
                  const isCad = isCad3DFile(ext);
                  const isPdf = ext === 'pdf';
                  const busy = openingId === doc.id;

                  return (
                    <div
                      key={doc.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-black/6 dark:bg-white/10 flex items-center justify-center shrink-0">
                          {isCad ? (
                            <Box className="w-5 h-5 text-blue-500" />
                          ) : (
                            <FileText className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold">
                              {lang === 'zh' && doc.title_zh ? doc.title_zh : doc.title}
                            </span>
                            <span className="text-xs font-mono uppercase text-neutral-500 dark:text-neutral-400">
                              .{doc.file_extension || 'file'}
                            </span>
                          </div>
                          <div
                            className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5 truncate font-mono tabular-nums"
                            suppressHydrationWarning
                          >
                            {doc.file_name} · {formatBytes(doc.file_size_bytes)} ·{' '}
                            {new Date(doc.created_at).toLocaleString()}
                          </div>
                          {doc.change_notes && (
                            <p className="text-xs text-neutral-700 dark:text-neutral-200 mt-1">
                              {doc.change_notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isCad && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleOpenCad3D(doc)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-600 text-white hover:bg-blue-500 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Box className="w-3.5 h-3.5" />
                              <span>Inspeccionar 3D (Sin descarga)</span>
                            </button>
                            {!isOwner && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                <Lock className="w-3 h-3" />
                                Descarga bloqueada
                              </span>
                            )}
                          </>
                        )}

                        {isPdf && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleOpenPdf(doc, 'preview')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-500/25 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{t.vault.previewWatermarked}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleOpenPdf(doc, 'download')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/6 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-xs font-medium cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF Estampado</span>
                            </button>
                          </>
                        )}

                        {!isPdf && !isCad && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOwnerBinaryDownload(doc)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/6 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t.vault.downloadSigned}</span>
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

      {showUpload && (
        <DocumentUploadModal
          module="engineering"
          subsection={tab}
          sectionLabel={`${activeSection.code} · ${activeSection.name}`}
          accept=".pdf,.step,.stp,.stl,.iges,.igs,.sldprt,.sldasm,.dxf,.zip"
          notifyEvent="technical_drawing_uploaded"
          onClose={() => setShowUpload(false)}
          onUploaded={handleUploaded}
        />
      )}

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
