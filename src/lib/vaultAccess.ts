import { callEdgeFunction, fetchEdgeFunctionBinary } from '@/lib/supabase';
import type { VaultDocument } from '@/types/database';

export const CAD_3D_EXTENSIONS = new Set([
  'step',
  'stp',
  'stl',
  'iges',
  'igs',
  'sldprt',
  'sldasm',
]);

export function isCad3DFile(extension: string): boolean {
  return CAD_3D_EXTENSIONS.has(extension.toLowerCase());
}

export interface OpenedPdfPreview {
  bytes: Uint8Array;
  fileName: string;
  watermark: string;
}

export interface OpenedCadPreview {
  documentId: string;
  fileName: string;
  fileExtension: string;
  readonlyUrl: string;
  watermark: string;
}

/**
 * Triggers a browser download from an in-memory server-watermarked Blob.
 * Never opens a clean Supabase Storage URL.
 */
export function triggerBlobDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
}

/**
 * Opens a protected Vault document through the server-side watermarking Edge Function.
 * - PDFs always receive server-stamped binary bytes (never clean signed_url).
 * - CAD files open in read-only 3D preview mode.
 */
export async function fetchProtectedPdf(
  doc: VaultDocument,
  mode: 'preview' | 'download'
): Promise<OpenedPdfPreview> {
  const res = await fetchEdgeFunctionBinary('vault-signed-url', {
    action: 'read_document',
    document_id: doc.id,
    mode,
  });

  if (mode === 'download') {
    const safeName = doc.file_name.toLowerCase().endsWith('.pdf')
      ? doc.file_name.replace(/\.pdf$/i, '_watermarked.pdf')
      : res.fileName;
    triggerBlobDownload(res.blob, safeName);
  }

  return {
    bytes: res.bytes,
    fileName: doc.file_name,
    watermark: res.watermarkStamp,
  };
}

export async function fetchProtectedBinaryDownload(doc: VaultDocument): Promise<void> {
  const res = await fetchEdgeFunctionBinary('vault-signed-url', {
    action: 'read_document',
    document_id: doc.id,
    mode: 'download',
  });
  triggerBlobDownload(res.blob, doc.file_name || res.fileName);
}

export async function fetchCadReadonlySession(doc: VaultDocument): Promise<OpenedCadPreview> {
  const res = await callEdgeFunction<{
    ok: boolean;
    readonly_url: string;
    watermark: { stamp: string };
  }>('vault-signed-url', {
    action: 'read_cad_preview',
    document_id: doc.id,
  });

  return {
    documentId: doc.id,
    fileName: doc.file_name,
    fileExtension: doc.file_extension,
    readonlyUrl: res.readonly_url,
    watermark: res.watermark.stamp,
  };
}
