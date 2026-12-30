'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  Plus,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { DocumentUploadModal } from '@/components/DocumentUploadModal';
import { ProductSectionSelector } from '@/components/ProductSectionSelector';
import { WatermarkedPdfViewer } from '@/components/WatermarkedPdfViewer';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { pickText } from '@/data/engineeringSections';
import {
  getLegalSection,
  LEGAL_SELECTOR_ITEMS,
  makeProductTag,
  matchesProductSection,
  type LegalProductSectionId,
} from '@/data/vaultProductSections';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchProtectedBinaryDownload,
  fetchProtectedPdf,
  type OpenedPdfPreview,
} from '@/lib/vaultAccess';
import type { NdaAcceptance, VaultDocument } from '@/types/database';

type LegalTrack = 'ip_patents' | 'nnn_agreements';

export default function LegalVaultPage() {
  const { profile } = useAuth();
  const { lang, t } = useI18n();

  const [selectedProduct, setSelectedProduct] = useState<LegalProductSectionId>('v1_0');
  const [patentDocs, setPatentDocs] = useState<VaultDocument[]>([]);
  const [agreementDocs, setAgreementDocs] = useState<VaultDocument[]>([]);
  const [signatures, setSignatures] = useState<NdaAcceptance[]>([]);
  const [canUploadPatents, setCanUploadPatents] = useState(false);
  const [canUploadAgreements, setCanUploadAgreements] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploadTargetTrack, setUploadTargetTrack] = useState<LegalTrack | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<OpenedPdfPreview | null>(null);

  const activeSection = useMemo(() => getLegalSection(selectedProduct), [selectedProduct]);
  const isOwner = profile?.role === 'owner';

  const loadLegalData = useCallback(async () => {
    if (!profile) {
      setLoading(false);
      return;
    }
    if (!isSupabaseConfigured) {
      setPatentDocs([]);
      setAgreementDocs([]);
      setSignatures([]);
      const allowed = profile.role === 'owner' || profile.role === 'legal';
      setCanUploadPatents(allowed);
      setCanUploadAgreements(allowed);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      const [docsRes, writePatentsRes, writeNnnRes, ndaRes] = await Promise.all([
        supabase
          .from('documents')
          .select('*')
          .eq('module', 'legal')
          .in('subsection', ['ip_patents', 'nnn_agreements'])
          .eq('is_latest', true)
          .order('created_at', { ascending: false }),
        supabase.rpc('has_folder_access', {
          uid: profile.id,
          mod: 'legal',
          sub: 'ip_patents',
          need_write: true,
        }),
        supabase.rpc('has_folder_access', {
          uid: profile.id,
          mod: 'legal',
          sub: 'nnn_agreements',
          need_write: true,
        }),
        supabase.from('nda_acceptances').select('*').order('signed_at', { ascending: false }),
      ]);

      const allLegalDocs = (docsRes.data as VaultDocument[]) ?? [];
      setPatentDocs(allLegalDocs.filter((d) => d.subsection === 'ip_patents'));
      setAgreementDocs(allLegalDocs.filter((d) => d.subsection === 'nnn_agreements'));
      setCanUploadPatents(Boolean(writePatentsRes.data) || isOwner);
      setCanUploadAgreements(Boolean(writeNnnRes.data) || isOwner);
      setSignatures((ndaRes.data as NdaAcceptance[]) ?? []);
    } catch {
      setPatentDocs([]);
      setAgreementDocs([]);
      setCanUploadPatents(isOwner);
      setCanUploadAgreements(isOwner);
    } finally {
      setLoading(false);
    }
  }, [profile, isOwner]);

  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace(/^#/, '') as LegalProductSectionId;
      if (LEGAL_SELECTOR_ITEMS.some((s) => s.id === hash)) {
        setSelectedProduct(hash);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  useEffect(() => {
    if (profile) loadLegalData();
  }, [profile, loadLegalData]);

  const countsBySection = useMemo(() => {
    const counts: Partial<Record<LegalProductSectionId, number>> = {};
    const allDocs = [...patentDocs, ...agreementDocs];
    for (const item of LEGAL_SELECTOR_ITEMS) {
      counts[item.id] = allDocs.filter((doc) =>
        matchesProductSection(doc, item.id, 'general')
      ).length;
    }
    return counts;
  }, [patentDocs, agreementDocs]);

  const sectionPatentDocs = useMemo(
    () => patentDocs.filter((doc) => matchesProductSection(doc, selectedProduct, 'general')),
    [patentDocs, selectedProduct]
  );

  const sectionAgreementDocs = useMemo(
    () => agreementDocs.filter((doc) => matchesProductSection(doc, selectedProduct, 'general')),
    [agreementDocs, selectedProduct]
  );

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

  const renderDocRow = (doc: VaultDocument) => (
    <div
      key={doc.id}
      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-black/6 dark:bg-white/10 flex items-center justify-center shrink-0">
          <Scale className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">
            {lang === 'zh' && doc.title_zh ? doc.title_zh : doc.title}
          </div>
          <div
            className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5 font-mono tabular-nums truncate"
            suppressHydrationWarning
          >
            {doc.file_name} · {new Date(doc.created_at).toLocaleDateString()}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {doc.file_extension.toLowerCase() === 'pdf' && (
          <button
            type="button"
            onClick={() => handleOpen(doc, 'preview')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{t.vault.previewWatermarked}</span>
          </button>
        )}
        <button
          type="button"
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
  );

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.vault.legal.title}</h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5">
              {t.vault.legal.desc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
            {canUploadPatents && (
              <button
                type="button"
                onClick={() => setUploadTargetTrack('ip_patents')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {lang === 'zh'
                    ? '上传专利/商标'
                    : lang === 'en'
                      ? 'Upload Patent / IP'
                      : 'Subir Patente / PI'}
                </span>
              </button>
            )}
            {canUploadAgreements && (
              <button
                type="button"
                onClick={() => setUploadTargetTrack('nnn_agreements')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-black/8 dark:bg-white/12 text-neutral-900 dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {lang === 'zh'
                    ? '上传已签署协议'
                    : lang === 'en'
                      ? 'Upload Signed Agreement'
                      : 'Subir Acuerdo Firmado'}
                </span>
              </button>
            )}
          </div>
        </div>

        {actionError && (
          <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
            {actionError}
          </div>
        )}

        {/* Product Sections Selector: 00 General + 01 V1.0 -> 11 Full Bath */}
        <ProductSectionSelector
          items={LEGAL_SELECTOR_ITEMS}
          selectedId={selectedProduct}
          onSelect={setSelectedProduct}
          lang={lang}
          countsBySection={countsBySection}
          extraFamilyFilter={{
            id: 'general',
            label: { es: 'Marco General', en: 'General', zh: '通用框架' },
          }}
          heading={
            lang === 'zh'
              ? '按产品线划分的专利与法务分区 (00 通用 — 11 Full Bath)'
              : lang === 'en'
                ? 'Legal & IP Sections by Product Line (00 General — 11 Full Bath)'
                : 'Secciones de Patentes y Acuerdos por Producto (00 General — 11 Full Bath)'
          }
          subheading={
            lang === 'zh'
              ? '每一产品线均预留专利/知识产权与已签署协议双档案区，待上传正式文件'
              : lang === 'en'
                ? 'Each product line has dedicated slots for patents/IP filings and signed agreements'
                : 'Cada versión y módulo dispone de su propio espacio de patentes, propiedad industrial y acuerdos firmados'
          }
        />

        {/* Selected Product Legal & IP Scope Card */}
        <article
          className={`apple-card ${
            selectedProduct === 'stone' ? 'vault-rim-gold-glow' : 'vault-rim-white'
          } rounded-3xl p-6 sm:p-7 space-y-5 transition-all`}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                {activeSection.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{pickText(activeSection.categoryLabel, lang)}</span>
            </div>

            <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
              {activeSection.name}
            </h2>

            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {pickText(activeSection.explanation, lang)}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-black/8 dark:border-white/10">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-white">
                <Scale className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                <span>{pickText(activeSection.scope.ipHeadline, lang)}</span>
              </div>
              <ul className="space-y-1.5">
                {activeSection.scope.ipItems.map((item) => (
                  <li
                    key={item.es}
                    className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                    <span>{pickText(item, lang)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-white">
                <FileCheck2 className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                <span>{pickText(activeSection.scope.agreementsHeadline, lang)}</span>
              </div>
              <ul className="space-y-1.5">
                {activeSection.scope.agreementsItems.map((item) => (
                  <li
                    key={item.es}
                    className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{pickText(item, lang)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </article>

        {/* Dual Legal Trays for Active Product: 1. Patents & IP | 2. Signed Agreements & NNN */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Tray 1: Propiedad Industrial y Patentes */}
          <section
            className={`apple-card ${
              selectedProduct === 'stone' ? 'vault-rim-gold' : 'vault-rim-white'
            } rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-black/8 dark:border-white/10">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                    {t.vault.legal.ip_patents}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono tabular-nums">
                    {activeSection.code} · {activeSection.name} · {sectionPatentDocs.length}{' '}
                    {lang === 'zh' ? '份文件' : 'doc'}
                  </p>
                </div>
                {canUploadPatents && (
                  <button
                    type="button"
                    onClick={() => setUploadTargetTrack('ip_patents')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'zh' ? '添加专利' : 'Añadir patente'}</span>
                  </button>
                )}
              </div>

              {loading ? (
                <div className="py-8 text-center text-xs text-neutral-500">{t.loading}</div>
              ) : sectionPatentDocs.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-xs font-medium text-neutral-700 dark:text-neutral-200">
                    {lang === 'zh'
                      ? `待上传 ${activeSection.name} 的专利、实用新型及商标证书`
                      : lang === 'en'
                        ? `Awaiting patent, utility model, and trademark documents for ${activeSection.name}`
                        : `A falta de añadir documentos de patente, modelos de utilidad o registros de marca de ${activeSection.name}`}
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {lang === 'zh'
                      ? '支持带动态水印的 PDF 归档与版本追踪。'
                      : 'Custodia cifrada de PDFs oficiales con marca de agua dinámica y control de versiones.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-black/6 dark:divide-white/8">
                  {sectionPatentDocs.map(renderDocRow)}
                </div>
              )}
            </div>
          </section>

          {/* Tray 2: Acuerdos NNN y Acuerdos Firmados */}
          <section
            className={`apple-card ${
              selectedProduct === 'stone' ? 'vault-rim-gold' : 'vault-rim-white'
            } rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-black/8 dark:border-white/10">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                    {lang === 'zh'
                      ? 'NNN 与已签署协议'
                      : lang === 'en'
                        ? 'NNN & Signed Agreements'
                        : 'Acuerdos NNN y Acuerdos Firmados'}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono tabular-nums">
                    {activeSection.code} · {activeSection.name} · {sectionAgreementDocs.length}{' '}
                    {lang === 'zh' ? '份文件' : 'doc'}
                  </p>
                </div>
                {canUploadAgreements && (
                  <button
                    type="button"
                    onClick={() => setUploadTargetTrack('nnn_agreements')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'zh' ? '添加协议' : 'Añadir acuerdo'}</span>
                  </button>
                )}
              </div>

              {loading ? (
                <div className="py-8 text-center text-xs text-neutral-500">{t.loading}</div>
              ) : sectionAgreementDocs.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-xs font-medium text-neutral-700 dark:text-neutral-200">
                    {lang === 'zh'
                      ? `待上传 ${activeSection.name} 的已签署 NNN 或商业协议`
                      : lang === 'en'
                        ? `Awaiting signed NNN agreements or executed contracts for ${activeSection.name}`
                        : `A falta de añadir acuerdos NNN o contratos firmados vinculados a ${activeSection.name}`}
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {lang === 'zh'
                      ? '上传后将按产品线清晰归档并受访问审计保护。'
                      : 'Archiva aquí contratos firmados, adendas de licencia o acuerdos NNN específicos de este producto.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-black/6 dark:divide-white/8">
                  {sectionAgreementDocs.map(renderDocRow)}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Immutable Signatures Registry for NNN Agreements */}
        {signatures.length > 0 && (
          <div className="apple-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <h2 className="text-sm font-semibold">{t.vault.legal.signaturesRegistry}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-neutral-600 dark:text-neutral-300 border-b border-black/8 dark:border-white/10">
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
                      <td className="py-2.5 pr-4 font-mono tabular-nums">{sig.nda_version}</td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums" suppressHydrationWarning>
                        {new Date(sig.signed_at).toLocaleString()}
                      </td>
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

      {uploadTargetTrack && (
        <DocumentUploadModal
          module="legal"
          subsection={uploadTargetTrack}
          defaultDescription={makeProductTag(selectedProduct)}
          sectionLabel={`${activeSection.code} · ${activeSection.name} (${
            uploadTargetTrack === 'ip_patents'
              ? t.vault.legal.ip_patents
              : 'Acuerdos NNN y Firmados'
          })`}
          accept=".pdf,.doc,.docx,.zip"
          onClose={() => setUploadTargetTrack(null)}
          onUploaded={loadLegalData}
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
