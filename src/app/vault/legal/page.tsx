'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Plus, Scale, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { DocumentUploadModal } from '@/components/DocumentUploadModal';
import { WatermarkedPdfViewer } from '@/components/WatermarkedPdfViewer';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchProtectedBinaryDownload,
  fetchProtectedPdf,
  type OpenedPdfPreview,
} from '@/lib/vaultAccess';
import type { NdaAcceptance, VaultDocument, VaultSubsection } from '@/types/database';

export default function LegalVaultPage() {
  const { profile } = useAuth();
  const { lang, t } = useI18n();

  const [tab, setTab] = useState<'nnn_agreements' | 'ip_patents'>('nnn_agreements');
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [signatures, setSignatures] = useState<NdaAcceptance[]>([]);
  const [canUpload, setCanUpload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<OpenedPdfPreview | null>(null);

  const loadLegalData = useCallback(
    async (sub: VaultSubsection) => {
      if (!isSupabaseConfigured) {
        setDocs([]);
        setSignatures([]);
        setCanUpload(profile?.role === 'owner' || profile?.role === 'legal');
        setLoading(false);
        return;
      }
      setLoading(true);
      const supabase = getSupabaseClient();
      const [{ data: docsData }, { data: writeOk }, { data: ndaData }] = await Promise.all([
        supabase
          .from('documents')
          .select('*')
          .eq('module', 'legal')
          .eq('subsection', sub)
          .eq('is_latest', true)
          .order('created_at', { ascending: false }),
        profile
          ? supabase.rpc('has_folder_access', {
              uid: profile.id,
              mod: 'legal',
              sub,
              need_write: true,
            })
          : Promise.resolve({ data: false }),
        sub === 'nnn_agreements'
          ? supabase.from('nda_acceptances').select('*').order('signed_at', { ascending: false })
          : Promise.resolve({ data: [] }),
      ]);

      setDocs((docsData as VaultDocument[]) ?? []);
      setCanUpload(Boolean(writeOk));
      setSignatures((ndaData as NdaAcceptance[]) ?? []);
      setLoading(false);
    },
    [profile]
  );

  useEffect(() => {
    if (profile) loadLegalData(tab);
  }, [profile, tab, loadLegalData]);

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
      setActionError(err instanceof Error ? err.message : 'Sin permiso de acceso');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.vault.legal.title}</h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
              {t.vault.legal.desc}
            </p>
          </div>
          {canUpload && (
            <button
              onClick={() => setShowUpload(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer self-start"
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

        <div className="inline-flex p-1 rounded-2xl bg-black/6 dark:bg-white/8 gap-1">
          {(['nnn_agreements', 'ip_patents'] as const).map((sub) => (
            <button
              key={sub}
              onClick={() => setTab(sub)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                tab === sub
                  ? 'bg-white dark:bg-[#242427] text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-200'
              }`}
            >
              {t.vault.legal[sub]}
            </button>
          ))}
        </div>

        {/* Documents list */}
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
              {docs.map((doc) => (
                <div
                  key={doc.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-black/6 dark:bg-white/10 flex items-center justify-center shrink-0">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">
                        {lang === 'zh' && doc.title_zh ? doc.title_zh : doc.title}
                      </div>
                      <div className="text-xs text-neutral-600 dark:text-neutral-200 mt-0.5">
                        {doc.file_name} · {new Date(doc.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {doc.file_extension.toLowerCase() === 'pdf' && (
                      <button
                        onClick={() => handleOpen(doc, 'preview')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.vault.previewWatermarked}</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleOpen(doc, 'download')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {doc.file_extension.toLowerCase() === 'pdf'
                          ? 'PDF Estampado'
                          : t.vault.downloadSigned}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Signatures registry for NNN Agreements */}
        {tab === 'nnn_agreements' && signatures.length > 0 && (
          <div className="apple-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <h2 className="text-sm font-semibold">{t.vault.legal.signaturesRegistry}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-neutral-600 dark:text-neutral-200 border-b border-black/8 dark:border-white/10">
                  <tr>
                    <th className="py-2 pr-4">Firmante / 签署人</th>
                    <th className="py-2 pr-4">Empresa / 公司</th>
                    <th className="py-2 pr-4">ID</th>
                    <th className="py-2 pr-4">Versión</th>
                    <th className="py-2 pr-4">Fecha / 日期</th>
                    <th className="py-2">SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6 dark:divide-white/8">
                  {signatures.map((sig) => (
                    <tr key={sig.id}>
                      <td className="py-2.5 pr-4 font-medium">{sig.signer_full_name}</td>
                      <td className="py-2.5 pr-4">{sig.signer_company}</td>
                      <td className="py-2.5 pr-4">{sig.signer_id_document}</td>
                      <td className="py-2.5 pr-4">{sig.nda_version}</td>
                      <td className="py-2.5 pr-4">{new Date(sig.signed_at).toLocaleString()}</td>
                      <td className="py-2.5 font-mono text-[12px] text-neutral-600 dark:text-neutral-300">
                        {sig.agreement_hash.slice(0, 14)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {showUpload && (
        <DocumentUploadModal
          module="legal"
          subsection={tab}
          onClose={() => setShowUpload(false)}
          onUploaded={() => loadLegalData(tab)}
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
