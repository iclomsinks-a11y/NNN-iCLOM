'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ShieldCheck, X, ZoomIn, ZoomOut } from 'lucide-react';

interface WatermarkedPdfViewerProps {
  pdfData?: Uint8Array | null;
  pdfUrl?: string | null;
  fileName: string;
  watermarkStamp: string;
  onClose: () => void;
}

export function WatermarkedPdfViewer({
  pdfData = null,
  pdfUrl = null,
  fileName,
  watermarkStamp,
  onClose,
}: WatermarkedPdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [numPages, setNumPages] = useState(1);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Block Ctrl+S / Cmd+S / Ctrl+P save/print shortcuts while inspecting protected PDFs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;

    async function renderPdfPage() {
      if (!pdfData && !pdfUrl) {
        setError('No se recibió el binario protegido del servidor.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        // Clone Uint8Array because pdf.js transfers the underlying buffer to its worker
        // Disable JS evaluation in PDF.js as defense-in-depth against crafted PDFs
        const source = pdfData
          ? { data: pdfData.slice(0), isEvalSupported: false }
          : { url: pdfUrl as string, withCredentials: false, isEvalSupported: false };

        const loadingTask = pdfjs.getDocument(source);
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        setNumPages(pdf.numPages);
        const safePage = Math.min(Math.max(1, pageNum), pdf.numPages);
        const page = await pdf.getPage(safePage);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        if (cancelled) return;

        // Subtle secondary verification overlay (primary watermark is permanently burned server-side into PDF bytes)
        ctx.save();
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = '#b91c1c';
        ctx.font = '600 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.fillText(watermarkStamp, 0, 0);
        ctx.restore();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error cargando PDF protegido');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    renderPdfPage();
    return () => {
      cancelled = true;
    };
  }, [pdfData, pdfUrl, pageNum, scale, watermarkStamp]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col animate-modal"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Toolbar */}
      <div className="h-14 px-4 sm:px-6 bg-[#1c1c1e]/95 border-b border-white/10 text-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{fileName}</span>
          </div>
          <div className="text-[12px] text-amber-400 truncate">
            Marca de agua estampada en servidor · {watermarkStamp}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.2).toFixed(2))))}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Zoom -"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs w-12 text-center">{Math.round(scale * 100)}%</span>
          <button
            onClick={() => setScale((s) => Math.min(2.5, Number((s + 0.2).toFixed(2))))}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Zoom +"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-white/15 mx-1" />

          <button
            disabled={pageNum <= 1}
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            className="p-2 rounded-lg hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs">
            {pageNum} / {numPages}
          </span>
          <button
            disabled={pageNum >= numPages}
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            className="p-2 rounded-lg hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={onClose}
            className="ml-2 p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Canvas Container */}
      <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start select-none">
        {loading && (
          <div className="text-sm text-neutral-300 mt-12">
            Renderizando PDF con marca de agua estampada en servidor...
          </div>
        )}
        {error && (
          <div className="text-sm text-red-400 mt-12 bg-red-500/10 px-4 py-3 rounded-xl border border-red-500/20">
            {error}
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`shadow-2xl rounded-lg bg-white max-w-full ${loading || error ? 'hidden' : 'block'}`}
        />
      </div>
    </div>
  );
}
