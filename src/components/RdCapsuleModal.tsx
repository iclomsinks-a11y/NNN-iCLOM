'use client';

import React, { useState } from 'react';
import { FileUp, Layers, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { callEdgeFunction, getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { makeProductTag, type RdProductSectionId } from '@/data/vaultProductSections';

export interface LocalCapsuleItem {
  id: string;
  sectionId: RdProductSectionId;
  title: string;
  description: string;
  createdAt: string;
  files: Array<{
    id: string;
    name: string;
    sizeBytes: number;
    extension: string;
  }>;
}

interface RdCapsuleModalProps {
  sectionId: RdProductSectionId;
  sectionName: string;
  onClose: () => void;
  onCreated: (localCapsule?: LocalCapsuleItem) => void;
}

const ACCEPTED_CAD_AND_DOCS =
  '.txt,.md,.pdf,.png,.jpg,.jpeg,.webp,.svg,.dwg,.dxf,.step,.stp,.stl,.iges,.igs,.sldprt,.sldasm,.zip';

export function RdCapsuleModal({
  sectionId,
  sectionName,
  onClose,
  onCreated,
}: RdCapsuleModalProps) {
  const { profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (!cleanTitle) {
      setError('El título de la cápsula es obligatorio.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const capsuleId =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `cap-${Date.now()}`;
      const productTag = makeProductTag(sectionId);
      const capsuleTag = `[CAPSULA:${capsuleId}]`;

      if (!isSupabaseConfigured || !profile) {
        onCreated({
          id: capsuleId,
          sectionId,
          title: cleanTitle,
          description: cleanDesc,
          createdAt: new Date().toISOString(),
          files: files.map((f, idx) => ({
            id: `${capsuleId}-f-${idx}`,
            name: f.name,
            sizeBytes: f.size,
            extension: f.name.split('.').pop()?.toLowerCase() ?? 'file',
          })),
        });
        onClose();
        return;
      }

      const supabase = getSupabaseClient();

      // Si no hay archivos aún, creamos un archivo de especificación .txt con título y descripción
      const filesToUpload: File[] =
        files.length > 0
          ? files
          : [
              new File(
                [`# ${cleanTitle}\n\n${cleanDesc || 'Sin descripción adicional.'}\n`],
                `${cleanTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'capsula'}.txt`,
                { type: 'text/plain' }
              ),
            ];

      for (const file of filesToUpload) {
        const signRes = await callEdgeFunction<{
          ok: boolean;
          bucket: string;
          storage_path: string;
          token: string;
        }>('vault-signed-url', {
          action: 'upload_document',
          module: 'rd',
          subsection: 'future_rd',
          file_name: file.name,
        });

        const { error: upErr } = await supabase.storage
          .from(signRes.bucket)
          .uploadToSignedUrl(signRes.storage_path, signRes.token, file, {
            contentType: file.type || 'application/octet-stream',
          });
        if (upErr) throw upErr;

        const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
        const { error: insErr } = await supabase.from('documents').insert({
          module: 'rd',
          subsection: 'future_rd',
          title: cleanTitle,
          title_zh: cleanTitle,
          file_name: file.name,
          file_extension: ext,
          file_size_bytes: file.size,
          mime_type: file.type || 'application/octet-stream',
          storage_bucket: signRes.bucket,
          storage_path: signRes.storage_path,
          version_number: 1,
          is_latest: true,
          change_notes: `${productTag} ${capsuleTag} ${cleanDesc}`.trim(),
          uploaded_by: profile.id,
        });
        if (insErr) throw insErr;
      }

      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cápsula.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="apple-card w-full max-w-lg rounded-3xl p-6 animate-modal space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-500" />
            <h3 className="text-base font-semibold">Nueva Cápsula · {sectionName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Título de la cápsula *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Rediseño válvula cerámica silenciosa"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/8 text-sm outline-none focus:ring-2 focus:ring-purple-500/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Descripción de la implementación o mejora
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe el objetivo técnico, materiales, tolerancias o alcance de esta cápsula..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/8 text-sm outline-none focus:ring-2 focus:ring-purple-500/40 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Archivos (texto, dibujo, planos, PDF, DWG, DXF, STEP, STL...)
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-dashed border-black/15 dark:border-white/20 hover:bg-black/3 dark:hover:bg-white/5 cursor-pointer text-xs">
              <FileUp className="w-4 h-4 text-purple-500" />
              <span>
                {files.length > 0
                  ? `${files.length} archivo(s) seleccionado(s)`
                  : 'Seleccionar uno o varios archivos'}
              </span>
              <input
                type="file"
                multiple
                accept={ACCEPTED_CAD_AND_DOCS}
                className="hidden"
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              />
            </label>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-black/6 dark:bg-white/10 text-xs font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Crear cápsula'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
