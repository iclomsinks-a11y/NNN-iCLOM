'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  GitBranch,
  Lock,
  Plus,
  Printer,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { DocumentUploadModal } from '@/components/DocumentUploadModal';
import { StrategicDossierModal } from '@/components/StrategicDossierModal';
import { WatermarkedPdfViewer } from '@/components/WatermarkedPdfViewer';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchProtectedBinaryDownload,
  fetchProtectedPdf,
  type OpenedPdfPreview,
} from '@/lib/vaultAccess';
import type { VaultDocument, VaultSubsection } from '@/types/database';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export default function NegotiationVaultPage() {
  const { profile } = useAuth();
  const { lang, t } = useI18n();

  const [tab, setTab] = useState<'drafts' | 'signed_contract'>('drafts');
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [canUpload, setCanUpload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const [uploadTarget, setUploadTarget] = useState<{
    groupId: string | null;
    title: string;
    titleZh: string;
  } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<OpenedPdfPreview | null>(null);
  const [showDossier, setShowDossier] = useState(false);
  const [autoPrintDossier, setAutoPrintDossier] = useState(false);

  const isOwner = profile?.role === 'owner';

  const loadDocs = useCallback(
    async (sub: VaultSubsection) => {
      if (!isSupabaseConfigured) {
        setDocs([]);
        setCanUpload(profile?.role === 'owner' || profile?.role === 'partner');
        setLoading(false);
        return;
      }
      setLoading(true);
      const supabase = getSupabaseClient();
      const [{ data }, { data: writeOk }] = await Promise.all([
        supabase
          .from('documents')
          .select('*')
          .eq('module', 'negotiation')
          .eq('subsection', sub)
          .order('version_number', { ascending: false }),
        profile
          ? supabase.rpc('has_folder_access', {
              uid: profile.id,
              mod: 'negotiation',
              sub,
              need_write: true,
            })
          : Promise.resolve({ data: false }),
      ]);
      setDocs((data as VaultDocument[]) ?? []);
      setCanUpload(Boolean(writeOk));
      setLoading(false);
    },
    [profile]
  );

  useEffect(() => {
    if (profile) loadDocs(tab);
  }, [profile, tab, loadDocs]);

  const handleOpen = async (doc: VaultDocument, mode: 'preview' | 'download') => {
    setActionError(null);
    try {
      if (doc.file_extension.toLowerCase() === 'pdf') {
        const opened = await fetchProtectedPdf(doc, mode);
        if (mode === 'preview') {
          setPreviewDoc(opened);
        }
      } else {
        await fetchProtectedBinaryDownload(doc);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error abriendo archivo');
    }
  };

  // Agrupar versiones por version_group_id
  const groups = Object.values(
    docs.reduce<Record<string, VaultDocument[]>>((acc, doc) => {
      if (!acc[doc.version_group_id]) acc[doc.version_group_id] = [];
      acc[doc.version_group_id].push(doc);
      return acc;
    }, {})
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.vault.negotiation.title}</h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
              {t.vault.negotiation.desc}
            </p>
          </div>

          {canUpload && (
            <button
              onClick={() => setUploadTarget({ groupId: null, title: '', titleZh: '' })}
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

        {/* Owner-Only Private Strategic Dossier */}
        {isOwner && (
          <section className="apple-card rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="inline-flex items-center gap-1 font-semibold text-neutral-900 dark:text-neutral-100">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Solo Propietario</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>v2.1 Definitiva</span>
                <span aria-hidden="true">·</span>
                <span>Oculto para Partner, Legal e Ingeniería</span>
              </div>
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
                Dossier Estratégico de Negociación — iCLOM China
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
                Marco de licencia exclusiva versión Cocina, canon de entrada (500.000 €), dirección
                I+D (+20 % acumulativo), Anexo OEM, estándar técnico 304/316/Ti G5, blindaje
                transferencia ×3/año, escalabilidad multi-fase y red institucional.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAutoPrintDossier(false);
                  setShowDossier(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Abrir Dossier v2.1</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoPrintDossier(true);
                  setShowDossier(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-black/10 dark:hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir / PDF</span>
              </button>
            </div>
          </section>
        )}

        {/* Subsections */}
        <div className="inline-flex p-1 rounded-2xl bg-black/6 dark:bg-white/8 gap-1">
          {(['drafts', 'signed_contract'] as const).map((sub) => (
            <button
              key={sub}
              onClick={() => setTab(sub)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                tab === sub
                  ? 'bg-white dark:bg-[#242427] text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-200'
              }`}
            >
              {t.vault.negotiation[sub]}
            </button>
          ))}
        </div>

        {/* Document Groups */}
        {loading ? (
          <div className="apple-card rounded-3xl p-8 text-center text-xs text-neutral-600 dark:text-neutral-200">
            {t.loading}
          </div>
        ) : groups.length === 0 ? (
          <div className="apple-card rounded-3xl p-10 text-center text-xs text-neutral-600 dark:text-neutral-200">
            {t.vault.emptyFolder}
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((versions) => {
              const latest = versions.find((v) => v.is_latest) ?? versions[0];
              const older = versions.filter((v) => v.id !== latest.id);
              const showHist = Boolean(expandedGroups[latest.version_group_id]);

              return (
                <div key={latest.version_group_id} className="apple-card rounded-3xl p-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-black/6 dark:bg-white/10 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold">
                            {lang === 'zh' && latest.title_zh ? latest.title_zh : latest.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 text-[12px] font-semibold">
                            v{latest.version_number}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-black/6 dark:bg-white/10 text-[12px] font-medium uppercase">
                            {latest.status}
                          </span>
                        </div>
                        <div className="text-xs text-neutral-600 dark:text-neutral-200 mt-1">
                          {latest.file_name} · {formatBytes(latest.file_size_bytes)} ·{' '}
                          {new Date(latest.created_at).toLocaleString()}
                        </div>
                        {latest.change_notes && (
                          <p className="text-xs text-neutral-700 dark:text-neutral-200 mt-1">
                            {latest.change_notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {latest.file_extension.toLowerCase() === 'pdf' && (
                        <button
                          onClick={() => handleOpen(latest, 'preview')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer hover:bg-black/10 dark:hover:bg-white/15"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{t.vault.previewWatermarked}</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleOpen(latest, 'download')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer hover:bg-black/10 dark:hover:bg-white/15"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {latest.file_extension.toLowerCase() === 'pdf'
                            ? 'PDF Estampado'
                            : t.vault.downloadSigned}
                        </span>
                      </button>

                      {canUpload && tab === 'drafts' && (
                        <button
                          onClick={() =>
                            setUploadTarget({
                              groupId: latest.version_group_id,
                              title: latest.title,
                              titleZh: latest.title_zh,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-500/15 text-blue-500 text-xs font-semibold cursor-pointer hover:bg-blue-500/25"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>{t.vault.proposeBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {older.length > 0 && (
                    <div className="pt-2 border-t border-black/6 dark:border-white/8">
                      <button
                        onClick={() =>
                          setExpandedGroups((prev) => ({
                            ...prev,
                            [latest.version_group_id]: !prev[latest.version_group_id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-200 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                      >
                        {showHist ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {t.vault.versionsHistory} ({older.length})
                        </span>
                      </button>

                      {showHist && (
                        <div className="mt-2 space-y-2 pl-3 border-l-2 border-black/10 dark:border-white/10">
                          {older.map((oldDoc) => (
                            <div
                              key={oldDoc.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs py-1"
                            >
                              <div>
                                <span className="font-semibold">v{oldDoc.version_number}</span> ·{' '}
                                {oldDoc.file_name} ·{' '}
                                <span className="text-neutral-600 dark:text-neutral-200">
                                  {new Date(oldDoc.created_at).toLocaleString()}
                                </span>
                                {oldDoc.change_notes && (
                                  <span className="text-neutral-600 dark:text-neutral-200">
                                    {' '}
                                    — {oldDoc.change_notes}
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={() => handleOpen(oldDoc, 'download')}
                                className="text-blue-500 hover:underline cursor-pointer"
                              >
                                {oldDoc.file_extension.toLowerCase() === 'pdf'
                                  ? 'PDF Estampado'
                                  : t.vault.downloadSigned}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isOwner && showDossier && profile && (
        <StrategicDossierModal
          viewerName={profile.full_name}
          viewerEmail={profile.email}
          autoPrint={autoPrintDossier}
          onClose={() => {
            setShowDossier(false);
            setAutoPrintDossier(false);
          }}
        />
      )}

      {uploadTarget && (
        <DocumentUploadModal
          module="negotiation"
          subsection={tab}
          versionGroupId={uploadTarget.groupId}
          defaultTitle={uploadTarget.title}
          defaultTitleZh={uploadTarget.titleZh}
          notifyEvent={tab === 'drafts' ? 'negotiation_proposal' : null}
          onClose={() => setUploadTarget(null)}
          onUploaded={() => loadDocs(tab)}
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
    </AppShell>
  );
}
