'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Maximize2, Minimize2, Printer, Shield, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { RdImprovement } from '@/data/rdImprovements';

interface Props {
  improvement: RdImprovement;
  viewerName: string;
  viewerEmail: string;
  onClose: () => void;
}

export function RdImprovementModal({
  improvement,
  viewerName,
  viewerEmail,
  onClose,
}: Props) {
  const { lang } = useI18n();
  const isZh = lang === 'zh';
  const [expandedImage, setExpandedImage] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (expandedImage) {
          setExpandedImage(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedImage, onClose]);

  const title = isZh ? improvement.titleZh : improvement.titleEs;
  const summary = isZh ? improvement.summaryZh : improvement.summaryEs;
  const stage = isZh ? improvement.stageZh : improvement.stageEs;
  const caption = isZh ? improvement.imageCaptionZh : improvement.imageCaptionEs;
  const ipNote = isZh ? improvement.ipNoteZh : improvement.ipNoteEs;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 lg:p-6 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rd-improvement-modal-title"
    >
      <div className="w-full h-full sm:h-[90vh] max-w-5xl bg-white dark:bg-[#1c1c1e] text-neutral-900 dark:text-neutral-100 sm:rounded-3xl border border-black/10 dark:border-white/12 shadow-2xl flex flex-col overflow-hidden animate-modal print:h-auto print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-3.5 border-b border-black/8 dark:border-white/10 bg-neutral-50/90 dark:bg-[#222226] shrink-0 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0 text-xs text-neutral-600 dark:text-neutral-300">
            <Shield className="w-4 h-4 text-neutral-700 dark:text-neutral-300 shrink-0" />
            <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-white shrink-0">
              {improvement.code}
            </span>
            <span className="text-neutral-400" aria-hidden="true">·</span>
            <span className="truncate">{stage}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isZh ? '打印 / PDF' : 'Imprimir / PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ficha técnica"
              className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-9 py-7 sm:py-8 space-y-8 print:overflow-visible print:px-0 print:py-0">
          {/* Title & Intro */}
          <header className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="font-mono tabular-nums">Mejora {improvement.index}</span>
              <span aria-hidden="true">·</span>
              <span>{stage}</span>
              <span aria-hidden="true">·</span>
              <span>{isZh ? '机密研发资料' : 'Confidencial I+D Futuro'}</span>
            </div>
            <h2
              id="rd-improvement-modal-title"
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white [text-wrap:balance]"
            >
              {title}
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {summary}
            </p>
          </header>

          {/* Cutaway / Visual Showcase */}
          <figure className="space-y-2.5">
            <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-black/10 dark:border-white/12">
              <Image
                src={improvement.imagePath}
                alt={isZh ? improvement.imageAltZh : improvement.imageAltEs}
                fill
                unoptimized
                className="object-contain"
                sizes="(max-width: 1024px) 100vw, 960px"
              />
              <button
                type="button"
                onClick={() => setExpandedImage(true)}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/70 hover:bg-black/85 text-white text-xs font-medium backdrop-blur-md border border-white/15 transition-colors cursor-pointer print:hidden"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{isZh ? '全屏查看' : 'Ampliar imagen'}</span>
              </button>
            </div>
            <figcaption className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {caption}
            </figcaption>
          </figure>

          {/* Technical Highlights */}
          <section className="space-y-4 pt-6 border-t border-black/8 dark:border-white/10">
            <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
              {isZh ? '核心工程优势' : 'Claves de ingeniería de la mejora'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              {improvement.highlights.map((item, idx) => (
                <div
                  key={item.titleEs}
                  className="pt-4 border-t border-black/8 dark:border-white/10 space-y-1.5"
                >
                  <div className="text-xs font-mono tabular-nums text-neutral-400">
                    0{idx + 1}
                  </div>
                  <h4 className="text-sm font-semibold text-neutral-950 dark:text-white">
                    {isZh ? item.titleZh : item.titleEs}
                  </h4>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    {isZh ? item.detailZh : item.detailEs}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Specifications Definition List */}
          <section className="space-y-4 pt-6 border-t border-black/8 dark:border-white/10">
            <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
              {isZh ? '结构与技术规格' : 'Especificaciones de arquitectura'}
            </h3>
            <dl className="divide-y divide-black/8 dark:divide-white/10 border-y border-black/8 dark:border-white/10 text-xs sm:text-sm">
              {improvement.specs.map((spec) => (
                <div
                  key={spec.labelEs}
                  className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4"
                >
                  <dt className="sm:col-span-4 font-medium text-neutral-500 dark:text-neutral-400">
                    {isZh ? spec.labelZh : spec.labelEs}
                  </dt>
                  <dd className="sm:col-span-8 text-neutral-900 dark:text-neutral-100">
                    {isZh ? spec.valueZh : spec.valueEs}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* IP Protection Notice */}
          <div className="p-4 sm:p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
            <span className="font-semibold text-neutral-900 dark:text-white">
              {isZh ? '知识产权保护：' : 'Reserva de Propiedad Industrial: '}
            </span>
            {ipNote}
          </div>

          {/* Footer Attribution */}
          <footer className="pt-4 border-t border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span>NNNiCLOM · I+D (Futuro) · {improvement.code}</span>
            <span>
              {viewerName} ({viewerEmail})
            </span>
          </footer>
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {expandedImage && (
        <div
          className="fixed inset-0 z-60 bg-black/95 flex flex-col items-center justify-center p-4 sm:p-8 print:hidden"
          onClick={() => setExpandedImage(false)}
        >
          <button
            type="button"
            onClick={() => setExpandedImage(false)}
            aria-label="Salir de pantalla completa"
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>{isZh ? '关闭放大' : 'Cerrar vista'}</span>
          </button>
          <div
            className="relative w-full h-full max-w-6xl max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={improvement.imagePath}
              alt={isZh ? improvement.imageAltZh : improvement.imageAltEs}
              fill
              unoptimized
              className="object-contain"
              sizes="100vw"
            />
          </div>
          <p className="mt-3 text-xs text-neutral-300 text-center max-w-3xl">{caption}</p>
        </div>
      )}
    </div>
  );
}
