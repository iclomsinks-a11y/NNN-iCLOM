import { PDFDocument, StandardFonts, degrees, rgb } from 'https://esm.sh/pdf-lib@1.17.1';
import { getCorsHeaders, handleOptions, jsonResponse } from '../_shared/cors.ts';
import {
  extractClientIp,
  getAdminClient,
  requireAuthenticatedProfile,
  ResponseError,
} from '../_shared/supabase.ts';

const MODULE_BUCKET: Record<string, string> = {
  negotiation: 'vault-negotiation',
  legal: 'vault-legal',
  engineering: 'vault-engineering',
  rd: 'vault-rd',
};

/**
 * Normaliza texto UTF-8 a caracteres seguros compatibles con WinAnsi (StandardFonts de pdf-lib)
 * para evitar fallos con tildes o caracteres CJK al estampar en servidor.
 */
function toWinAnsiSafe(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'documento.pdf';
}

/**
 * Estampa marca de agua forense en TODAS las páginas del PDF en el servidor.
 * Incluye nombre del usuario activo, email, fecha/hora UTC, IP del cliente e ID del documento.
 */
async function stampPdfServerSide(
  rawPdfBytes: Uint8Array,
  meta: {
    userName: string;
    userEmail: string;
    timestampUtc: string;
    clientIp: string;
    documentId: string;
    fileName: string;
  }
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(rawPdfBytes, {
    ignoreEncryption: true,
    updateMetadata: true,
  });

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const safeName = toWinAnsiSafe(meta.userName) || 'Authorized User';
  const safeEmail = toWinAnsiSafe(meta.userEmail);
  const safeIp = toWinAnsiSafe(meta.clientIp);
  const safeDocRef = meta.documentId.slice(0, 8).toUpperCase();

  const diagonalPrimary = `CONFIDENTIAL iCLOM | ${safeName} (${safeEmail})`;
  const diagonalSecondary = `${meta.timestampUtc} | IP ${safeIp} | REF ${safeDocRef}`;
  const headerFooterLine = `NNNiCLOM CONFIDENTIAL - ${safeName} <${safeEmail}> - ${meta.timestampUtc} - IP: ${safeIp} - DOC: ${safeDocRef}`;

  const pages = pdfDoc.getPages();
  for (const page of pages) {
    const { width, height } = page.getSize();

    // 1. Malla diagonal repetida sobre toda la página
    const fontSize = Math.max(10, Math.min(14, Math.round(Math.min(width, height) / 48)));
    const stepX = Math.max(240, Math.round(width * 0.48));
    const stepY = Math.max(150, Math.round(height * 0.24));

    for (let y = -height * 0.2; y < height * 1.2; y += stepY) {
      for (let x = -width * 0.2; x < width * 1.1; x += stepX) {
        page.drawText(diagonalPrimary, {
          x,
          y,
          size: fontSize,
          font: fontBold,
          color: rgb(0.78, 0.14, 0.14),
          opacity: 0.22,
          rotate: degrees(-32),
        });
        page.drawText(diagonalSecondary, {
          x: x + 10,
          y: y - (fontSize + 5),
          size: Math.max(8, fontSize - 2),
          font: fontRegular,
          color: rgb(0.45, 0.12, 0.12),
          opacity: 0.2,
          rotate: degrees(-32),
        });
      }
    }

    // 2. Bandas forenses superior e inferior en cada página
    const barFontSize = 7.5;
    page.drawText(headerFooterLine, {
      x: 18,
      y: height - 14,
      size: barFontSize,
      font: fontBold,
      color: rgb(0.68, 0.12, 0.12),
      opacity: 0.72,
    });
    page.drawText(headerFooterLine, {
      x: 18,
      y: 8,
      size: barFontSize,
      font: fontBold,
      color: rgb(0.68, 0.12, 0.12),
      opacity: 0.72,
    });
  }

  // 3. Metadatos forenses incrustados en el binario resultante
  pdfDoc.setTitle(`${toWinAnsiSafe(meta.fileName)} [WATERMARKED]`);
  pdfDoc.setSubject(`Issued to ${safeName} (${safeEmail}) at ${meta.timestampUtc} from IP ${safeIp}`);
  pdfDoc.setProducer('NNNiCLOM Executive Vault Server-Side Watermark Engine');
  pdfDoc.setKeywords(['iCLOM', 'CONFIDENTIAL', safeEmail, safeIp, safeDocRef]);

  return await pdfDoc.save({ useObjectStreams: true });
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const admin = getAdminClient();
    const { userId, profile } = await requireAuthenticatedProfile(req, admin, {
      requireMfaForRoles: ['owner', 'partner'],
    });
    const clientIp = extractClientIp(req);
    const userAgent = (req.headers.get('user-agent') ?? '').slice(0, 240);
    const body = await req.json();
    const action = String(body?.action ?? '');

    if (action === 'read_chat_audio') {
      const storagePath = String(body?.storage_path ?? '').trim();
      if (!storagePath || storagePath.includes('..') || storagePath.startsWith('/')) {
        return jsonResponse(req, { ok: false, error: 'Ruta de audio inválida.' }, 400);
      }

      const channelSlug = storagePath.split('/')[0] ?? '';
      if (!['negociacion', 'legal', 'ingenieria'].includes(channelSlug)) {
        return jsonResponse(req, { ok: false, error: 'Canal de audio inválido.' }, 400);
      }

      const { data: chRow } = await admin
        .from('channels')
        .select('id')
        .eq('slug', channelSlug)
        .single();

      if (!chRow) {
        return jsonResponse(req, { ok: false, error: 'Canal no encontrado.' }, 404);
      }

      const { data: canChannel, error: chPermErr } = await admin.rpc('can_access_channel', {
        uid: userId,
        p_channel_id: chRow.id,
      });

      if (chPermErr || !canChannel) {
        return jsonResponse(req, { ok: false, error: 'Sin permiso para escuchar audios de este canal.' }, 403);
      }

      const { data, error } = await admin.storage
        .from('chat-audio')
        .createSignedUrl(storagePath, 300);

      if (error || !data?.signedUrl) {
        return jsonResponse(req, { ok: false, error: error?.message ?? 'No se pudo firmar audio.' }, 404);
      }
      return jsonResponse(req, { ok: true, signed_url: data.signedUrl });
    }

    if (action === 'upload_document') {
      const mod = String(body?.module ?? '');
      const sub = String(body?.subsection ?? '');
      const fileName = sanitizeFilename(String(body?.file_name ?? 'archivo'));

      const bucket = MODULE_BUCKET[mod];
      if (!bucket) {
        return jsonResponse(req, { ok: false, error: 'Módulo inválido.' }, 400);
      }

      const { data: allowed, error: permErr } = await admin.rpc('has_folder_access', {
        uid: userId,
        mod,
        sub,
        need_write: true,
      });

      if (permErr || !allowed) {
        return jsonResponse(req, { ok: false, error: 'Sin permiso de subida en esta carpeta.' }, 403);
      }

      const storagePath = `${sub}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${fileName}`;
      const { data: uploadData, error: uploadErr } = await admin.storage
        .from(bucket)
        .createSignedUploadUrl(storagePath);

      if (uploadErr || !uploadData) {
        return jsonResponse(req, { ok: false, error: uploadErr?.message ?? 'No se pudo generar URL de subida.' }, 500);
      }

      return jsonResponse(req, {
        ok: true,
        bucket,
        storage_path: storagePath,
        signed_url: uploadData.signedUrl,
        token: uploadData.token,
      });
    }

    if (action === 'read_document') {
      const docId = String(body?.document_id ?? '').trim();
      const requestedMode = body?.mode === 'download' ? 'download_signed' : 'preview_watermarked';
      if (!docId) {
        return jsonResponse(req, { ok: false, error: 'Falta document_id.' }, 400);
      }

      const { data: doc, error: docErr } = await admin
        .from('documents')
        .select('id, module, subsection, file_name, file_extension, mime_type, storage_bucket, storage_path')
        .eq('id', docId)
        .single();

      if (docErr || !doc) {
        return jsonResponse(req, { ok: false, error: 'Documento no encontrado.' }, 404);
      }

      const { data: canRead, error: readErr } = await admin.rpc('can_read_document', {
        uid: userId,
        doc_id: docId,
      });

      if (readErr || !canRead) {
        return jsonResponse(
          req,
          { ok: false, error: 'Acceso denegado: requiere firma NNN vigente o permiso explícito.' },
          403
        );
      }

      const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
      const watermarkStamp = `NNNiCLOM · ${profile.full_name} (${profile.email}) · ${nowIso} · IP ${clientIp}`;
      const isPdf =
        doc.mime_type?.toLowerCase() === 'application/pdf' ||
        doc.file_extension?.toLowerCase() === 'pdf' ||
        doc.file_name.toLowerCase().endsWith('.pdf');

      // =====================================================================
      // PROTECCIÓN CRÍTICA PDF: NUNCA devolver signed_url al binario limpio.
      // Descargamos internamente desde Storage, estampamos marca de agua en
      // servidor con pdf-lib y entregamos exclusivamente el binario marcado.
      // =====================================================================
      if (isPdf) {
        const { data: fileBlob, error: downloadErr } = await admin.storage
          .from(doc.storage_bucket)
          .download(doc.storage_path);

        if (downloadErr || !fileBlob) {
          return jsonResponse(
            req,
            { ok: false, error: downloadErr?.message ?? 'No se pudo recuperar el PDF en servidor.' },
            500
          );
        }

        const rawBytes = new Uint8Array(await fileBlob.arrayBuffer());
        let stampedPdfBytes: Uint8Array;
        try {
          stampedPdfBytes = await stampPdfServerSide(rawBytes, {
            userName: profile.full_name,
            userEmail: profile.email,
            timestampUtc: nowIso,
            clientIp,
            documentId: doc.id,
            fileName: doc.file_name,
          });
        } catch (pdfErr) {
          return jsonResponse(
            req,
            {
              ok: false,
              error: `No se pudo estampar la marca de agua del PDF en servidor: ${
                pdfErr instanceof Error ? pdfErr.message : 'PDF inválido'
              }`,
            },
            422
          );
        }

        await admin.from('document_access_logs').insert({
          document_id: docId,
          user_id: userId,
          action: requestedMode,
          watermark_stamp: watermarkStamp,
          client_ip: clientIp,
          user_agent: userAgent,
          delivery_mode: 'server_watermarked_pdf',
        });

        const safeOutName = sanitizeFilename(doc.file_name);
        const disposition =
          requestedMode === 'download_signed'
            ? `attachment; filename="WATERMARKED_${safeOutName}"`
            : `inline; filename="PROTECTED_${safeOutName}"`;

        return new Response(stampedPdfBytes, {
          status: 200,
          headers: {
            ...getCorsHeaders(req),
            'Content-Type': 'application/pdf',
            'Content-Disposition': disposition,
            'Content-Length': String(stampedPdfBytes.byteLength),
            'Cache-Control': 'no-store, no-cache, must-revalidate, private',
            'Pragma': 'no-cache',
            'X-Content-Type-Options': 'nosniff',
            'X-Watermark-Stamp': encodeURIComponent(watermarkStamp),
            'X-Document-Id': doc.id,
          },
        });
      }

      // Archivos no-PDF (p. ej. CAD STEP/IGES/SLDPRT/ZIP):
      // Se entregan como stream autenticado a través de la Edge Function sin exponer URLs limpias reutilizables.
      const { data: rawBlob, error: rawErr } = await admin.storage
        .from(doc.storage_bucket)
        .download(doc.storage_path);

      if (rawErr || !rawBlob) {
        return jsonResponse(
          req,
          { ok: false, error: rawErr?.message ?? 'Error al recuperar el archivo técnico.' },
          500
        );
      }

      await admin.from('document_access_logs').insert({
        document_id: docId,
        user_id: userId,
        action: requestedMode,
        watermark_stamp: watermarkStamp,
        client_ip: clientIp,
        user_agent: userAgent,
        delivery_mode: 'server_proxied_binary',
      });

      const safeFileName = sanitizeFilename(doc.file_name);
      return new Response(rawBlob.stream(), {
        status: 200,
        headers: {
          ...getCorsHeaders(req),
          'Content-Type': doc.mime_type || 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${safeFileName}"`,
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
          'Pragma': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
          'X-Watermark-Stamp': encodeURIComponent(watermarkStamp),
          'X-Document-Id': doc.id,
        },
      });
    }

    if (action === 'read_cad_preview') {
      const docId = String(body?.document_id ?? '').trim();
      if (!docId) {
        return jsonResponse(req, { ok: false, error: 'Falta document_id.' }, 400);
      }

      const { data: doc, error: docErr } = await admin
        .from('documents')
        .select('id, module, subsection, file_name, file_extension, mime_type, storage_bucket, storage_path')
        .eq('id', docId)
        .single();

      if (docErr || !doc) {
        return jsonResponse(req, { ok: false, error: 'Modelo CAD no encontrado.' }, 404);
      }

      const { data: canRead, error: readErr } = await admin.rpc('can_read_document', {
        uid: userId,
        doc_id: docId,
      });

      if (readErr || !canRead) {
        return jsonResponse(
          req,
          { ok: false, error: 'Acceso denegado: requiere firma NNN vigente o permiso explícito.' },
          403
        );
      }

      const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
      const watermarkStamp = `NNNiCLOM 3D · ${profile.full_name} (${profile.email}) · ${nowIso} · IP ${clientIp}`;

      // URL firmada temporal de solo lectura (120 segundos, sin cabecera Content-Disposition: attachment)
      const { data: signed, error: signErr } = await admin.storage
        .from(doc.storage_bucket)
        .createSignedUrl(doc.storage_path, 120);

      if (signErr || !signed?.signedUrl) {
        return jsonResponse(req, { ok: false, error: signErr?.message ?? 'Error preparando vista 3D.' }, 500);
      }

      await admin.from('document_access_logs').insert({
        document_id: docId,
        user_id: userId,
        action: 'preview_watermarked',
        watermark_stamp: watermarkStamp,
        client_ip: clientIp,
        user_agent: userAgent,
        delivery_mode: 'cad_3d_readonly_preview',
      });

      return jsonResponse(req, {
        ok: true,
        readonly_url: signed.signedUrl,
        expires_in_seconds: 120,
        watermark: {
          stamp: watermarkStamp,
          user_name: profile.full_name,
          user_email: profile.email,
          timestamp_utc: nowIso,
          client_ip: clientIp,
        },
        document: {
          id: doc.id,
          file_name: doc.file_name,
          file_extension: doc.file_extension,
          mime_type: doc.mime_type,
        },
      });
    }

    return jsonResponse(req, { ok: false, error: 'Acción no reconocida.' }, 400);
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en vault-signed-url' },
      500
    );
  }
});
