'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Box, Download, Eye, FileText, Lock, Plus, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Cad3DViewer } from '@/components/Cad3DViewer';
import { DocumentUploadModal } from '@/components/DocumentUploadModal';
import { NdaGateBanner } from '@/components/NdaGateBanner';
import { WatermarkedPdfViewer } from '@/components/WatermarkedPdfViewer';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchCadReadonlySession,
  fetchProtectedBinaryDownload,
  fetchProtectedPdf,
  isCad3DFile,
  type OpenedCadPreview,
  type OpenedPdfPreview,
} from '@/lib/vaultAccess';
import type { VaultDocument, VaultSubsection } from '@/types/database';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export default function EngineeringVaultPage() {
  const { profile } = useAuth();
  const { lang, t } = useI18n();

  const [tab, setTab] = useState<'v1_0' | 'v2_0' | 'titanium_series'>('titanium_series');
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [canUpload, setCanUpload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<OpenedPdfPreview | null>(null);
  const [cadPreview, setCadPreview] = useState<OpenedCadPreview | null>(null);

  const ndaCleared = profile ? profile.role === 'owner' || profile.nda_accepted : false;
  const isOwner = profile?.role === 'owner';

  const loadEngineeringDocs = useCallback(
    async (sub: VaultSubsection) => {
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
      const supabase = getSupabaseClient();
      const [{ data }, { data: writeOk }] = await Promise.all([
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
      setDocs((data as VaultDocument[]) ?? []);
      setCanUpload(Boolean(writeOk));
      setLoading(false);
    },
    [profile, ndaCleared]
  );

  useEffect(() => {
    loadEngineeringDocs(tab);
  }, [tab, loadEngineeringDocs]);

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

  return (
    <AppShell>
      {!ndaCleared ? (
        <NdaGateBanner blocking />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {t.vault.engineering.title}
              </h1>
              <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
                {t.vault.engineering.desc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start">
              <button
                onClick={openDemoTitanium3D}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Box className="w-4 h-4" />
                <span>Visor 3D CAD (Demo Titanio)</span>
              </button>

              {canUpload && (
                <button
                  onClick={() => setShowUpload(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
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

          {/* Series Tabs: V1.0 | V2.0 | Titanium Series */}
          <div className="inline-flex p-1 rounded-2xl bg-black/6 dark:bg-white/8 gap-1">
            {(['v1_0', 'v2_0', 'titanium_series'] as const).map((sub) => (
              <button
                key={sub}
                onClick={() => setTab(sub)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  tab === sub
                    ? 'bg-white dark:bg-[#242427] text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-200'
                }`}
              >
                {t.vault.engineering[sub]}
              </button>
            ))}
          </div>

          <div className="apple-card rounded-3xl p-5">
            {loading ? (
              <div className="py-8 text-center text-xs text-neutral-600 dark:text-neutral-200">
                {t.loading}
              </div>
            ) : docs.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-xs text-neutral-600 dark:text-neutral-200">{t.vault.emptyFolder}</p>
                <button
                  onClick={openDemoTitanium3D}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-semibold cursor-pointer hover:bg-blue-500/25"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>Abrir ensamblaje 3D Titanio (solo lectura)</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {docs.map((doc) => {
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
                            <span className="px-2 py-0.5 rounded-full bg-black/6 dark:bg-white/10 text-[12px] font-semibold uppercase">
                              .{doc.file_extension || 'file'}
                            </span>
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5 truncate">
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
                              disabled={busy}
                              onClick={() => handleOpenCad3D(doc)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-600 text-white hover:bg-blue-500 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Box className="w-3.5 h-3.5" />
                              <span>Inspeccionar 3D (Sin descarga)</span>
                            </button>
                            {!isOwner && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 text-[11px] font-medium">
                                <Lock className="w-3 h-3" />
                                Descarga bloqueada
                              </span>
                            )}
                          </>
                        )}

                        {isPdf && (
                          <>
                            <button
                              disabled={busy}
                              onClick={() => handleOpenPdf(doc, 'preview')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-500/15 text-blue-500 hover:bg-blue-500/25 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{t.vault.previewWatermarked}</span>
                            </button>
                            <button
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
          accept=".pdf,.step,.stp,.stl,.iges,.igs,.sldprt,.sldasm,.zip"
          notifyEvent="technical_drawing_uploaded"
          onClose={() => setShowUpload(false)}
          onUploaded={() => loadEngineeringDocs(tab)}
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
