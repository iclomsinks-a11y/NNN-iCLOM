'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as tus from 'tus-js-client';
import { Pause, Play, ShieldCheck, Upload, X } from 'lucide-react';
import {
  callEdgeFunction,
  getSupabaseClient,
  isSupabaseConfigured,
  supabaseAnonKey,
  supabaseUrl,
} from '@/lib/supabase';
import { useI18n } from '@/contexts/I18nContext';
import type { VaultModule, VaultSubsection } from '@/types/database';

interface DocumentUploadModalProps {
  module: VaultModule;
  subsection: VaultSubsection;
  versionGroupId?: string | null;
  defaultTitle?: string;
  defaultTitleZh?: string;
  defaultDescription?: string;
  sectionLabel?: string;
  accept?: string;
  notifyEvent?: 'technical_drawing_uploaded' | 'negotiation_proposal' | null;
  onClose: () => void;
  onUploaded: () => void;
}

const TUS_CHUNK_SIZE = 6 * 1024 * 1024; // 6 MB required by Supabase Storage TUS endpoint
const TUS_THRESHOLD_BYTES = 5 * 1024 * 1024; // Use TUS automatically for CAD/large files (>5MB) or CAD extensions
const CAD_EXTENSIONS = new Set(['step', 'stp', 'stl', 'iges', 'igs', 'sldprt', 'sldasm', 'zip']);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function DocumentUploadModal({
  module,
  subsection,
  versionGroupId = null,
  defaultTitle = '',
  defaultTitleZh = '',
  defaultDescription = '',
  sectionLabel,
  accept = '.pdf,.step,.stp,.stl,.iges,.igs,.sldprt,.sldasm,.zip,.doc,.docx',
  notifyEvent = null,
  onClose,
  onUploaded,
}: DocumentUploadModalProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState(defaultTitle);
  const [titleZh, setTitleZh] = useState(defaultTitleZh);
  const [changeNotes, setChangeNotes] = useState('');
  const [status, setStatus] = useState<'draft' | 'under_review' | 'approved' | 'signed' | 'active'>(
    module === 'negotiation' && subsection === 'drafts' ? 'draft' : 'active'
  );
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [useTusMode, setUseTusMode] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [bytesUploaded, setBytesUploaded] = useState(0);
  const [uploadPhase, setUploadPhase] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const tusUploadRef = useRef<tus.Upload | null>(null);

  useEffect(() => {
    return () => {
      if (tusUploadRef.current) {
        tusUploadRef.current.abort().catch(() => {});
        tusUploadRef.current = null;
      }
    };
  }, []);

  const uploadViaTus = async (
    targetFile: File,
    bucket: string,
    objectPath: string,
    accessToken: string
  ): Promise<void> => {
    const baseUrl = supabaseUrl.replace(/\/$/, '');
    const tusEndpoint = `${baseUrl}/storage/v1/upload/resumable`;

    return new Promise((resolve, reject) => {
      const upload = new tus.Upload(targetFile, {
        endpoint: tusEndpoint,
        retryDelays: [0, 1000, 3000, 5000, 10000],
        headers: {
          authorization: `Bearer ${accessToken}`,
          apikey: supabaseAnonKey,
          'x-upsert': 'false',
        },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        chunkSize: TUS_CHUNK_SIZE,
        metadata: {
          bucketName: bucket,
          objectName: objectPath,
          contentType: targetFile.type || 'application/octet-stream',
          cacheControl: '3600',
        },
        onError: (err) => {
          tusUploadRef.current = null;
          reject(new Error(`Error TUS reanudable: ${err.message}`));
        },
        onProgress: (uploaded, total) => {
          setBytesUploaded(uploaded);
          const pct = total > 0 ? Math.min(100, Math.round((uploaded / total) * 100)) : 0;
          setUploadPercent(pct);
          setUploadPhase(
            `Subiendo por bloques TUS (${formatBytes(uploaded)} / ${formatBytes(total)})`
          );
        },
        onSuccess: () => {
          setBytesUploaded(targetFile.size);
          setUploadPercent(100);
          setUploadPhase('Bloques TUS verificados. Registrando versión...');
          tusUploadRef.current = null;
          resolve();
        },
      });

      tusUploadRef.current = upload;

      upload
        .findPreviousUploads()
        .then((previousUploads) => {
          if (previousUploads.length > 0) {
            upload.resumeFromPreviousUpload(previousUploads[0]);
            setUploadPhase('Reanudando subida TUS desde último bloque verificado...');
          } else {
            setUploadPhase('Iniciando transferencia reanudable TUS (bloques de 6 MB)...');
          }
          upload.start();
        })
        .catch(() => {
          upload.start();
        });
    });
  };

  const togglePause = () => {
    const active = tusUploadRef.current;
    if (!active) return;
    if (paused) {
      active.start();
      setPaused(false);
      setUploadPhase('Transferencia TUS reanudada...');
    } else {
      active.abort();
      setPaused(true);
      setUploadPhase('Subida TUS en pausa. Puedes reanudar sin perder progreso.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Selecciona un archivo.');
      return;
    }

    const finalTitle = title.trim() || file.name;
    const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
    const shouldUseTus = file.size >= TUS_THRESHOLD_BYTES || CAD_EXTENSIONS.has(ext);

    setSubmitting(true);
    setPaused(false);
    setError(null);
    setUploadPercent(0);
    setBytesUploaded(0);
    setUseTusMode(shouldUseTus);

    try {
      if (!isSupabaseConfigured) {
        throw new Error(
          'Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY para subir archivos a la bóveda.'
        );
      }

      setUploadPhase('Validando permisos en servidor...');
      const signedInfo = await callEdgeFunction<{
        ok: boolean;
        bucket: string;
        storage_path: string;
        token: string;
      }>('vault-signed-url', {
        action: 'upload_document',
        module,
        subsection,
        file_name: file.name,
      });

      const supabase = getSupabaseClient();

      if (shouldUseTus) {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (!accessToken) {
          throw new Error('Sesión expirada. Inicia sesión nuevamente para subir mediante TUS.');
        }

        await uploadViaTus(file, signedInfo.bucket, signedInfo.storage_path, accessToken);
      } else {
        setUploadPhase('Subiendo documento cifrado...');
        setUploadPercent(35);
        const { error: upErr } = await supabase.storage
          .from(signedInfo.bucket)
          .uploadToSignedUrl(signedInfo.storage_path, signedInfo.token, file, {
            contentType: file.type || 'application/octet-stream',
          });

        if (upErr) {
          throw new Error(upErr.message);
        }
        setBytesUploaded(file.size);
        setUploadPercent(100);
      }

      setUploadPhase('Registrando metadatos y trazabilidad...');
      const { data: docData, error: rpcErr } = await supabase.rpc('create_document_version', {
        p_module: module,
        p_subsection: subsection,
        p_title: finalTitle,
        p_title_zh: titleZh.trim(),
        p_description: defaultDescription,
        p_file_name: file.name,
        p_file_extension: ext,
        p_mime_type: file.type || 'application/octet-stream',
        p_file_size_bytes: file.size,
        p_storage_bucket: signedInfo.bucket,
        p_storage_path: signedInfo.storage_path,
        p_version_group_id: versionGroupId,
        p_status: status,
        p_change_notes: changeNotes.trim(),
      });

      if (rpcErr) {
        throw new Error(rpcErr.message);
      }

      if (notifyEvent) {
        await callEdgeFunction('send-notification', {
          event: notifyEvent,
          document_title: finalTitle,
          subsection,
          version_number: (docData as { version_number?: number })?.version_number ?? 1,
          change_notes: changeNotes.trim(),
        }).catch(() => {});
      }

      onUploaded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo documento');
    } finally {
      setSubmitting(false);
      setPaused(false);
    }
  };

  const selectedExt = file?.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
  const willUseTus = Boolean(
    file && (file.size >= TUS_THRESHOLD_BYTES || CAD_EXTENSIONS.has(selectedExt))
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="apple-card w-full max-w-lg rounded-3xl p-6 animate-modal">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">
              {versionGroupId ? t.uploadModal.newVersionTitle : t.uploadModal.title}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {sectionLabel
                ? `Sección destino: ${sectionLabel} · Soporte TUS reanudable (>50 MB)`
                : 'Soporte TUS reanudable para archivos CAD STEP/STL de gran tamaño (>50 MB)'}
            </p>
          </div>
          <button
            onClick={() => {
              if (tusUploadRef.current) {
                tusUploadRef.current.abort().catch(() => {});
              }
              onClose();
            }}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
              {t.uploadModal.docTitleEs}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
              placeholder="Ej. Plano Retranqueo V2.0 / Ensamblaje Titanio STEP"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
              {t.uploadModal.docTitleZh}
            </label>
            <input
              type="text"
              value={titleZh}
              onChange={(e) => setTitleZh(e.target.value)}
              disabled={submitting}
              placeholder="例如：齐平水槽 V2.0 技术图纸"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                {t.uploadModal.status}
              </label>
              <select
                value={status}
                disabled={submitting}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/4 dark:bg-[#1c1c1e] border border-black/10 dark:border-white/10 text-sm outline-none"
              >
                <option value="active">Activo / 生效</option>
                <option value="draft">Borrador / 草案</option>
                <option value="under_review">En revisión / 审核中</option>
                <option value="approved">Aprobado / 已批准</option>
                <option value="signed">Firmado / 已签署</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
                {t.uploadModal.selectFile}
              </label>
              <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-black/20 dark:border-white/20 text-xs font-medium cursor-pointer hover:bg-black/4 dark:hover:bg-white/6 truncate">
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">{file ? file.name : t.uploadModal.selectFile}</span>
                <input
                  type="file"
                  disabled={submitting}
                  accept={accept}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {file && (
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-black/3 dark:bg-white/5 text-xs">
              <span className="truncate font-medium">
                {file.name} ({formatBytes(file.size)})
              </span>
              {willUseTus && (
                <span className="shrink-0 ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  TUS Reanudable
                </span>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-200 mb-1">
              {t.uploadModal.changeNotes}
            </label>
            <textarea
              rows={2}
              disabled={submitting}
              value={changeNotes}
              onChange={(e) => setChangeNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {/* Real-time TUS Progress Bar */}
          {submitting && (
            <div className="p-3.5 rounded-2xl bg-black/4 dark:bg-white/6 border border-black/10 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium truncate">{uploadPhase || 'Subiendo...'}</span>
                <span className="font-mono font-semibold shrink-0">{uploadPercent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-600 dark:bg-blue-400 transition-all duration-200"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-neutral-500">
                <span>
                  {file ? `${formatBytes(bytesUploaded)} / ${formatBytes(file.size)}` : ''}
                </span>
                {useTusMode && tusUploadRef.current && (
                  <button
                    type="button"
                    onClick={togglePause}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/8 dark:bg-white/12 text-neutral-800 dark:text-neutral-100 font-medium cursor-pointer"
                  >
                    {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    {paused ? 'Reanudar' : 'Pausar'}
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-500 bg-red-500/10 px-3 py-2 rounded-xl">{error}</div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                if (tusUploadRef.current) {
                  tusUploadRef.current.abort().catch(() => {});
                }
                onClose();
              }}
              className="px-4 py-2 rounded-full text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              {t.uploadModal.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? `${uploadPercent}% · ${t.uploadModal.uploading}` : t.uploadModal.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
