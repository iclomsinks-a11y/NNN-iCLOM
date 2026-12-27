'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, Box, Download, Eye, Lock, Plus, Shield, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Cad3DViewer } from '@/components/Cad3DViewer';
import { DocumentUploadModal } from '@/components/DocumentUploadModal';
import { RdAccessModal } from '@/components/RdAccessModal';
import { RdImprovementModal } from '@/components/RdImprovementModal';
import { WatermarkedPdfViewer } from '@/components/WatermarkedPdfViewer';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { RD_IMPROVEMENTS, type RdImprovement } from '@/data/rdImprovements';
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

  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [accessDoc, setAccessDoc] = useState<VaultDocument | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<OpenedPdfPreview | null>(null);
  const [cadPreview, setCadPreview] = useState<OpenedCadPreview | null>(null);
  const [selectedImprovement, setSelectedImprovement] = useState<RdImprovement | null>(null);

  const isOwner = profile?.role === 'owner';
  const isZh = lang === 'zh';

  const loadRdDocs = useCallback(async () => {
    if (!profile || !hasRdAccess || !isSupabaseConfigured) {
      setDocs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = getSupabaseClient();
    const { data } = await supabase
      .from('documents')
      .select('*')
      .eq('module', 'rd')
      .eq('subsection', 'future_rd')
      .eq('is_latest', true)
      .order('created_at', { ascending: false });

    setDocs((data as VaultDocument[]) ?? []);
    setLoading(false);
  }, [profile, hasRdAccess]);

  useEffect(() => {
    loadRdDocs();
  }, [loadRdDocs]);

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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-400 text-[13px] font-semibold mb-2">
                <Sparkles className="w-3 h-3" />
                <span>{t.vault.rdPrivateBadge}</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">{t.vault.rd.title}</h1>
              <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
                {t.vault.rd.desc}
              </p>
            </div>

            {isOwner && (
              <button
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

          {/* Mejoras I+D del Producto (Incremental) */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                  {isZh ? '研发技术改进目录' : 'Mejoras de I+D en desarrollo'}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {isZh
                    ? '按项归档的下一代 iCLOM 机械与工程演进方案'
                    : 'Evoluciones mecánicas y técnicas documentadas paso a paso para próximas generaciones de iCLOM'}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap shrink-0">
                {RD_IMPROVEMENTS.length}{' '}
                {isZh ? '项改进' : RD_IMPROVEMENTS.length === 1 ? 'mejora' : 'mejoras'}
              </span>
            </div>

            <div className="space-y-4">
              {RD_IMPROVEMENTS.map((item) => {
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

                        <h3 className="text-lg sm:text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                          {item.index}. {title}
                        </h3>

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

          {/* Uploaded Vault Files */}
          <div className="apple-card rounded-3xl p-5">
            {loading ? (
              <div className="py-8 text-center text-xs text-neutral-600 dark:text-neutral-200">
                {t.loading}
              </div>
            ) : docs.length === 0 ? (
              <div className="py-8 text-center text-xs text-neutral-600 dark:text-neutral-200">
                {t.vault.emptyFolder}
              </div>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {docs.map((doc) => {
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
                          className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5"
                          suppressHydrationWarning
                        >
                          {doc.file_name} · {new Date(doc.created_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isCad && (
                          <button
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
                              onClick={() => handleOpen(doc, 'preview')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{t.vault.previewWatermarked}</span>
                            </button>
                            <button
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
                            onClick={() => handleOpen(doc, 'download')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t.vault.downloadSigned}</span>
                          </button>
                        )}
                        {isOwner && (
                          <button
                            onClick={() => setAccessDoc(doc)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-purple-500/15 text-purple-400 text-xs font-semibold cursor-pointer"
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

      {showUpload && (
        <DocumentUploadModal
          module="rd"
          subsection="future_rd"
          accept=".pdf,.step,.stp,.stl,.iges,.igs,.sldprt,.sldasm,.zip,.docx"
          onClose={() => setShowUpload(false)}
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
