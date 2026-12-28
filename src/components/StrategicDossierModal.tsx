'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Lock, Printer, X } from 'lucide-react';

interface Props {
  viewerName: string;
  viewerEmail: string;
  autoPrint?: boolean;
  onClose: () => void;
}

const SECTIONS = [
  { id: 'arquitectura', index: '01', label: 'Arquitectura Económica' },
  { id: 'pilares', index: '02', label: 'Pilares Contractuales' },
  { id: 'oem', index: '03', label: 'Anexo OEM y Exposición' },
  { id: 'calidad', index: '04', label: 'Calidad y Royalties' },
  { id: 'transferencia', index: '05', label: 'Transferencia y Retracto' },
  { id: 'escalabilidad', index: '06', label: 'Escalabilidad Multi-Fase' },
  { id: 'blindaje', index: '07', label: 'Blindaje NNN e Instituciones' },
];

export function StrategicDossierModal({
  viewerName,
  viewerEmail,
  autoPrint = false,
  onClose,
}: Props) {
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const printedRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (autoPrint && !printedRef.current) {
      printedRef.current = true;
      const timer = window.setTimeout(() => {
        window.print();
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [autoPrint]);

  const jumpTo = (id: string) => {
    setActiveSection(id);
    const el = scrollRef.current?.querySelector<HTMLElement>(`#dossier-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 lg:p-6 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="strategic-dossier-title"
    >
      <div className="w-full h-full sm:h-[92vh] max-w-6xl bg-white dark:bg-[#1c1c1e] text-neutral-900 dark:text-neutral-100 sm:rounded-3xl border border-black/10 dark:border-white/12 shadow-2xl flex flex-col overflow-hidden animate-modal print:h-auto print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Top Utility Bar */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-3.5 border-b border-black/8 dark:border-white/10 bg-neutral-50/90 dark:bg-[#222226] shrink-0 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0 text-xs text-neutral-600 dark:text-neutral-300">
            <Lock className="w-4 h-4 text-neutral-800 dark:text-neutral-200 shrink-0" />
            <span className="font-semibold text-neutral-900 dark:text-white shrink-0">
              Solo Propietario
            </span>
            <span className="text-neutral-400" aria-hidden="true">·</span>
            <span className="truncate">
              Dossier Estratégico de Negociación — iCLOM China v2.1 Definitiva
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar dossier"
              className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Layout */}
        <div className="flex-1 flex min-h-0 overflow-hidden print:block print:overflow-visible">
          {/* Desktop Section Index */}
          <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-black/8 dark:border-white/10 bg-neutral-50/50 dark:bg-[#202024] p-5 overflow-y-auto print:hidden">
            <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-3">
              Índice del Dossier
            </div>
            <nav className="space-y-1">
              {SECTIONS.map((sec) => {
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpTo(sec.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-baseline gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/8'
                    }`}
                  >
                    <span className="font-mono tabular-nums opacity-70 shrink-0">{sec.index}</span>
                    <span className="truncate">{sec.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto pt-6 border-t border-black/8 dark:border-white/10 space-y-1.5 text-xs text-neutral-500 dark:text-neutral-400">
              <div className="font-medium text-neutral-800 dark:text-neutral-200">
                Acceso Privado Owner
              </div>
              <div className="truncate">{viewerName}</div>
              <div className="truncate font-mono text-[11px]">{viewerEmail}</div>
              <p className="pt-1 text-[11px] leading-relaxed">
                Documento interno de estrategia. Oculto para Partner, Legal e Ingeniería.
              </p>
            </div>
          </aside>

          {/* Main Reading Canvas */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-5 sm:px-10 lg:px-12 py-8 sm:py-10 scroll-smooth print:overflow-visible print:px-0 print:py-0"
          >
            <article className="max-w-3xl mx-auto space-y-11">
              {/* Mobile Quick Jump */}
              <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-2 -mx-1 px-1 print:hidden">
                {SECTIONS.map((sec) => {
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => jumpTo(sec.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                          : 'bg-neutral-100 dark:bg-white/8 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {sec.index}. {sec.label}
                    </button>
                  );
                })}
              </div>

              {/* Document Header */}
              <header className="space-y-4 pb-8 border-b border-black/10 dark:border-white/12">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                  <span>Dossier Estratégico de Negociación</span>
                  <span aria-hidden="true">·</span>
                  <span>Versión Definitiva v2.1</span>
                  <span aria-hidden="true">·</span>
                  <span>Diciembre 2026</span>
                </div>

                <h1
                  id="strategic-dossier-title"
                  className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white leading-tight [text-wrap:balance]"
                >
                  Marco de Licencia Exclusiva y OEM: iCLOM China
                </h1>

                <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
                  Modelo Limpio Sin Cogestión (Versión Cocina), Patente EE. UU., 4 Avances I+D,
                  OEM Global y Escalabilidad iCLOM Living.
                </p>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-black/8 dark:border-white/10 text-xs">
                  <div>
                    <dt className="text-neutral-500 dark:text-neutral-400">Titular / Inventor</dt>
                    <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5">
                      Juan Antonio (España)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500 dark:text-neutral-400">Licenciatario / OEM</dt>
                    <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5">
                      Carl (República Popular China)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500 dark:text-neutral-400">Activos Protegidos</dt>
                    <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5">
                      PCT ES2012/070492 · Patente EE. UU.
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500 dark:text-neutral-400">Versión / Fecha</dt>
                    <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5">
                      v2.1 Definitiva · Dic 2026
                    </dd>
                  </div>
                </dl>
              </header>

              {/* 01. Arquitectura Económica */}
              <section id="dossier-arquitectura" className="space-y-5 scroll-mt-6">
                <div className="space-y-2">
                  <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    01 · Arquitectura Económica y Plazos del Acuerdo
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Modelo Limpio Sin Cogestión
                  </h2>
                  <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                    El acuerdo definitivo elimina cualquier fórmula de cogestión o sociedad mixta en
                    territorio chino. El titular aporta el conocimiento, la propiedad industrial y
                    la dirección continua de diseño e innovación;{' '}
                    <strong>
                      Carl asume el 100 % de la fabricación, gestión comercial, riesgo operativo y
                      libertad de explotación en China (exclusivamente en la versión Cocina).
                    </strong>
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-4 border-t border-black/8 dark:border-white/10">
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">Canon de Entrada</div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-0.5">
                      500.000 €
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      Pago inicial neto por licencia exclusiva versión Cocina en China.
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">Dirección Diseño I+D</div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-0.5">
                      6.000 €/mes
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      Neto (3 años prorrogables) +20 % acumulativo por hito.
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">Royalty en China</div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-0.5">
                      10 % / 15 % PVP
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      10 % con calidad lujo (304/316/Ti G5); 15 % PVP si rebaja calidades.
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">Plazos y Resto Mundo</div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-0.5">
                      5 + 3/5 años
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      Renovación por éxito; 100 % Resto del Mundo del titular (OEM).
                    </div>
                  </div>
                </div>
              </section>

              {/* 02. Pilares Contractuales */}
              <section
                id="dossier-pilares"
                className="space-y-6 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-6"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    02 · Fase 1 — Versión Cocina
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Pilares Contractuales
                  </h2>
                </div>

                <div className="divide-y divide-black/8 dark:divide-white/10 border-y border-black/8 dark:border-white/10">
                  <div className="py-5 space-y-2">
                    <h3 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                      1. Delimitación Territorial, Campo de Aplicación (Field of Use) y Reserva Global
                    </h3>
                    <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                      La licencia exclusiva en la <strong>República Popular China</strong> queda
                      estrictamente circunscrita a la <strong>versión Cocina (Fase 1)</strong>. Carl
                      no está autorizado a exportar fuera de China sin Orden de Compra (PO) expresa
                      del titular. Juan Antonio conserva el{' '}
                      <strong>100 % de los derechos y beneficios</strong> en Europa, EE. UU.
                      (respaldado por <strong>patente vigente en EE. UU.</strong>) y resto del
                      mundo, incluida la gama <em>Titanium Series</em>.
                    </p>
                  </div>

                  <div className="py-5 space-y-2">
                    <h3 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                      2. Canon de Entrada (500.000 €) y Registro Obligatorio en China a Nombre del Inventor
                    </h3>
                    <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                      Carl abonará un canon de entrada de <strong>500.000 € netos</strong> en favor
                      del titular y asumirá la obligación contractual de tramitar y registrar en
                      China <strong>directamente a nombre del inventor (Juan Antonio)</strong>: (a)
                      las nuevas patentes/modelos de utilidad y diseños industriales de las mejoras,
                      y (b) las marcas <strong>iCLOM</strong>, <strong>iCLOM Kitchen</strong>,{' '}
                      <strong>iCLOM Bath</strong>, <strong>iCLOM Caravan</strong>,{' '}
                      <strong>iCLOM Yacht</strong>, <strong>iCLOM Stone</strong>,{' '}
                      <strong>iCLOM Periferics</strong> e <strong>iCLOM Living</strong> ante la
                      CNIPA en las clases estratégicas (<strong>Clases 11, 20, 19, 37 y 42</strong>
                      ), prohibiendo cualquier registro paralelo por parte de Carl o sus filiales.
                    </p>
                  </div>

                  <div className="py-5 space-y-2">
                    <h3 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                      3. Plazos de Licencia y Condiciones de Prórroga (5 + 3 / 5 años)
                    </h3>
                    <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                      Duración inicial de <strong>5 años</strong> en China, prorrogable por periodos
                      sucesivos de <strong>3 años (o 5 años)</strong> únicamente si se cumplen
                      cuatro condiciones objetivas: (1) mínimos anuales de ventas/royalties desde el{' '}
                      <strong>Año 2</strong>, (2) cero impagos de royalties u honorarios I+D, (3)
                      respeto estricto de calidad, no exportación y PI, y (4) vinculación de la
                      licencia a la cartera viva de patentes, modelos de utilidad, marca CNIPA y{' '}
                      <em>know-how</em> continuo.
                    </p>
                  </div>

                  <div className="py-5 space-y-4">
                    <h3 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                      4. Dirección de Diseño e I+D (+20 % Acumulativo) y Hoja de Ruta de 4 Avances
                    </h3>
                    <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                      El titular ejercerá como <strong>Director de Diseño y Mejora de Producto</strong>{' '}
                      mediante contrato mercantil internacional (facturación mensual como autónomo
                      desde España, exenta de IVA B2B fuera de la UE), con duración inicial de{' '}
                      <strong>3 años prorrogables</strong> y salario base de{' '}
                      <strong>6.000 € netos/mes</strong>. Se liberarán de forma escalonada{' '}
                      <strong>4 avances técnicos pendientes</strong> que extienden la protección
                      efectiva de la familia de patentes:
                    </p>

                    <ul className="space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                      <li>
                        <strong>Regla de prioridad:</strong> Ningún plano o prototipo de los 4
                        avances se entrega a fábrica antes de presentar la solicitud de patente/MU a
                        nombre de Juan Antonio.
                      </li>
                      <li>
                        <strong>Cero cotitularidad:</strong> La participación de la fábrica en
                        prototipos o pruebas no genera copropiedad sobre las patentes resultantes.
                      </li>
                      <li>
                        <strong>Entrada de nuevo socio (+20 % acumulativo):</strong> La entrada de
                        cualquier nuevo socio además de Carl incrementa el salario neto mensual en
                        un <strong>+20 %</strong>, acumulándose de forma compuesta sobre los
                        incrementos ya alcanzados por hitos.
                      </li>
                      <li>
                        <strong>Activadores de nuevo hito (+20 % acumulativo cada uno):</strong> (1)
                        Registro de nueva <strong>patente o modelo de utilidad</strong>; (2)
                        lanzamiento de nuevas versiones/líneas en trámite o desarrollo (
                        <strong>iCLOM Bath</strong>, <strong>iCLOM Caravan</strong>,{' '}
                        <strong>iCLOM Yacht</strong>, <strong>iCLOM Stone</strong>,{' '}
                        <strong>iCLOM Periferics</strong> —ósmosis, impulsión de gel + sistema UVC
                        desinfectante—); y (3) <strong>cualquier mejora técnica considerable</strong>
                        , como la <strong>integración de motor en el interior de la puerta</strong>,
                        implementaciones sustanciales físicas o funcionales de las nuevas patentes, o
                        desarrollos con <strong>conectividad (Bluetooth, Wi-Fi) y nueva aplicación (App)</strong>.
                      </li>
                    </ul>

                    <div className="overflow-x-auto pt-2">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-black/15 dark:border-white/15 text-neutral-500 dark:text-neutral-400">
                            <th className="py-2.5 pr-4 font-semibold">Hito / Activador Acumulativo (+20 %)</th>
                            <th className="py-2.5 px-3 font-semibold">Cálculo</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Mensual Neto</th>
                            <th className="py-2.5 pl-3 font-semibold text-right">Anual Neto</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/8 dark:divide-white/10">
                          <tr>
                            <td className="py-2.5 pr-4">Salario base inicial</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-neutral-500">—</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">6.000,00 €</td>
                            <td className="py-2.5 pl-3 font-mono tabular-nums text-right whitespace-nowrap">72.000,00 €</td>
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-4">+1 hito (patente/MU, nueva versión, mejora técnica o nuevo socio)</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">6.000 € × 1,20</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">7.200,00 €</td>
                            <td className="py-2.5 pl-3 font-mono tabular-nums text-right whitespace-nowrap">86.400,00 €</td>
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-4">+2 hitos acumulados</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">7.200 € × 1,20</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">8.640,00 €</td>
                            <td className="py-2.5 pl-3 font-mono tabular-nums text-right whitespace-nowrap">103.680,00 €</td>
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-4">+3 hitos acumulados</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">8.640 € × 1,20</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">10.368,00 €</td>
                            <td className="py-2.5 pl-3 font-mono tabular-nums text-right whitespace-nowrap">124.416,00 €</td>
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-4">+4 hitos acumulados</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">10.368 € × 1,20</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">12.441,60 €</td>
                            <td className="py-2.5 pl-3 font-mono tabular-nums text-right whitespace-nowrap">149.299,20 €</td>
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-4">+<em>k</em> hitos adicionales o entrada de nuevo socio</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">Vigente × 1,20ⁿ</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">Compuesto +20 %</td>
                            <td className="py-2.5 pl-3 font-mono tabular-nums text-right whitespace-nowrap">Proporcional (×12)</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </section>

              {/* 03. Anexo OEM */}
              <section
                id="dossier-oem"
                className="space-y-4 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-6"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    03 · Suministro Global y Showrooms
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Anexo OEM — Fabricación Preferente para Resto del Mundo y Unidades de Exposición
                  </h2>
                </div>
                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  Para que Carl amortice moldes y líneas CNC con volumen global desde el inicio, su
                  fábrica actuará como <strong>fabricante OEM preferente</strong> para abastecer las
                  ventas del titular fuera de China (incluyendo EE. UU. y Europa), mediante un{' '}
                  <strong>Anexo OEM independiente</strong> de{' '}
                  <strong>3 años prorrogables (2–3 años)</strong> sujeto a:
                </p>
                <ul className="space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                  <li>
                    <strong>Exclusividad comercial del titular:</strong> Carl solo fabrica bajo{' '}
                    <strong>Orden de Compra (PO)</strong> expresa de Juan Antonio y envía únicamente
                    a los destinos designados. Prohibición absoluta de venta directa o mercado gris.
                  </li>
                  <li>
                    <strong>Calidad y certificaciones a nombre de iCLOM:</strong> Cumplimiento
                    estricto de estándares técnicos del inventor e inspección pre-embarque. Todas
                    las certificaciones internacionales (<strong>CE, cUPC, NSF/ANSI</strong>) se
                    emiten a nombre de <strong>Juan Antonio / iCLOM</strong>.
                  </li>
                  <li>
                    <strong>Precio pactado y cláusula de escape (<em>dual-sourcing</em>):</strong>{' '}
                    Suministro a coste real verificado o <em>cost-plus</em> acotado. Si la fábrica
                    incumple calidad, plazos o precio competitivo (o en la línea{' '}
                    <em>Titanium Series</em>), el titular queda libre para fabricar en Europa o con
                    un segundo proveedor sin penalización.
                  </li>
                  <li>
                    <strong>Unidades de Exposición en España (obligatorio):</strong> Carl fabricará
                    y entregará sin coste adicional para exposición en España{' '}
                    <strong>1 unidad completa en Titanio Grado 5 (<em>Titanium Series</em>)</strong>{' '}
                    y <strong>1 unidad completa en Acero Inoxidable 316 (<em>V2.0</em>)</strong>.
                  </li>
                </ul>
              </section>

              {/* 04. Estándar Técnico de Calidad y Royalties */}
              <section
                id="dossier-calidad"
                className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-6"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    04 · Materiales, Tolerancias y Penalización
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Estándar Técnico de Calidad, Royalties y Penalización por Gama Baja
                  </h2>
                </div>

                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  Para proteger la longevidad y reputación de lujo de <strong>iCLOM</strong>, cada
                  pieza lleva anotado en su hoja de planos técnicos el{' '}
                  <strong>material de fabricación</strong>, las{' '}
                  <strong>tolerancias de precisión</strong> para su proceso y la{' '}
                  <strong>posibilidad de usar recubrimiento PVD</strong>. Se considera{' '}
                  <strong>rebaja de calidad</strong> cualquier uso de metales o materiales
                  inferiores a los siguientes estándares obligatorios:
                </p>

                <ul className="space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                  <li>
                    <strong>Piezas visibles (aunque sean mínimamente visibles al manejar el producto):</strong>{' '}
                    deben fabricarse exclusivamente en <strong>acero inoxidable 304</strong> (uso
                    doméstico), <strong>acero inoxidable 316</strong> (uso náutico, hoteles y
                    estancias profesionales) o <strong>titanio Grado 5</strong> (pedidos de{' '}
                    <em>iCLOM Titanium</em>).
                  </li>
                  <li>
                    <strong>Excepciones permitidas y prohibiciones expresas:</strong> únicamente se
                    exceptúan juntas, aireadores de salida de agua y panel decorativo,{' '}
                    <strong>prohibiéndose expresamente</strong> la fibra de carbono de imitación y
                    cualquier cristal que no sea <strong>cristal de cuarzo</strong> para la salida
                    de la luz <strong>UVC desinfectante</strong>.
                  </li>
                  <li>
                    <strong>Fregadero:</strong> se permite en{' '}
                    <strong>acero inoxidable 304 con recubrimiento PVD</strong>, y en{' '}
                    <strong>acero inoxidable 304 o 316 exclusivamente</strong> para los conjuntos
                    que precisan acero inoxidable 316 (con recubrimiento PVD o sin él).
                  </li>
                  <li>
                    <strong>Piezas no visibles:</strong> deben ser siempre de{' '}
                    <strong>material no corrosivo</strong>, preferentemente{' '}
                    <strong>acero inoxidable 304</strong>.
                  </li>
                </ul>

                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  Si Carl incumple estos estándares para fabricar una versión más económica, se
                  activa automáticamente el recargo sobre el <strong>PVP en China</strong>,
                  permaneciendo inalterable el canon de entrada de 500.000 €:
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-black/15 dark:border-white/15 text-neutral-500 dark:text-neutral-400">
                        <th className="py-2.5 pr-4 font-semibold">Escenario Operativo / Societario</th>
                        <th className="py-2.5 px-3 font-semibold">Canon / Pago Único</th>
                        <th className="py-2.5 px-3 font-semibold">Royalty Estándar Lujo</th>
                        <th className="py-2.5 pl-3 font-semibold">Royalty Gama Barata (PVP)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/10">
                      <tr>
                        <td className="py-3 pr-4 font-semibold">Base: Explotación por Carl</td>
                        <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">500.000 € (Entrada)</td>
                        <td className="py-3 px-3 font-mono tabular-nums font-semibold whitespace-nowrap">10 % beneficio / ventas</td>
                        <td className="py-3 pl-3 font-mono tabular-nums font-semibold whitespace-nowrap">15 % sobre PVP en China</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-semibold">Entrada de Nuevo Socio (Parcial)</td>
                        <td className="py-3 px-3 whitespace-nowrap">Canon exponencial (×3/año)</td>
                        <td className="py-3 px-3 font-mono tabular-nums font-semibold whitespace-nowrap">15 % (+50 % incremento)</td>
                        <td className="py-3 pl-3 font-mono tabular-nums font-semibold whitespace-nowrap">22,5 % sobre PVP (+50 %)</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-semibold">Venta Total de la Explotación</td>
                        <td className="py-3 px-3 whitespace-nowrap">Canon exponencial (×3/año)</td>
                        <td className="py-3 px-3 font-mono tabular-nums font-semibold whitespace-nowrap">20 % (+100 % / el doble)</td>
                        <td className="py-3 pl-3 font-mono tabular-nums font-semibold whitespace-nowrap">30 % sobre PVP (+100 %)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 05. Blindaje de Transferencia y Retracto */}
              <section
                id="dossier-transferencia"
                className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-6"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    05 · Protección Societaria
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Blindaje de Transferencia, Nuevos Socios y Retracto
                  </h2>
                </div>

                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  <strong>A. Canon Exponencial de Transferencia para Nuevos Socios:</strong> Si un
                  socio financiero (interno o externo) desea asumir toda o parte de la explotación
                  en China, abonará directamente al titular un canon exponencial que parte de{' '}
                  <strong>300.000 € en el Año 1</strong> y multiplica por 3 cada año (suma del doble
                  del año anterior):
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-black/15 dark:border-white/15 text-neutral-500 dark:text-neutral-400">
                        <th className="py-2.5 pr-4 font-semibold">Año de Vigencia</th>
                        <th className="py-2.5 px-3 font-semibold">Fórmula (Suma del Doble del Año Anterior)</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">Canon de Transferencia Exacto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/10">
                      <tr>
                        <td className="py-2.5 pr-4">Año 1</td>
                        <td className="py-2.5 px-3 text-neutral-500">Base inicial</td>
                        <td className="py-2.5 pl-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">300.000 €</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4">Año 2</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">300.000 € + 600.000 €</td>
                        <td className="py-2.5 pl-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">900.000 €</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4">Año 3</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">900.000 € + 1.800.000 €</td>
                        <td className="py-2.5 pl-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">2.700.000 €</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4">Año 4</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">2.700.000 € + 5.400.000 €</td>
                        <td className="py-2.5 pl-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">8.100.000 €</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4">Año 5</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">8.100.000 € + 16.200.000 €</td>
                        <td className="py-2.5 pl-3 font-mono tabular-nums font-semibold text-right whitespace-nowrap">24.300.000 €</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 space-y-1.5">
                  <div className="text-sm font-semibold text-neutral-950 dark:text-white">
                    B. Retracto Primer Año y Subrogación
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                    En caso de desistimiento unilateral de Carl durante el primer año, el titular
                    retendrá en todo caso el <strong>10 % (50.000 €)</strong>. La devolución del{' '}
                    <strong>90 % restante (450.000 €)</strong> queda estrictamente condicionada a la
                    subrogación integral de una empresa sustituta aprobada por el titular que acepte
                    todas las cláusulas vigentes y abone los 500.000 € iniciales.
                  </p>
                </div>
              </section>

              {/* 06. Escalabilidad Multi-Fase */}
              <section
                id="dossier-escalabilidad"
                className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-6"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    06 · Visión de Escalabilidad
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Escalabilidad Multi-Fase (&ldquo;De la Cocina al Portal&rdquo;)
                  </h2>
                </div>

                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  La ideología <strong>iCLOM</strong> se basa en la integración, el minimalismo y el{' '}
                  <strong>ahorro real de espacio habitable</strong>:{' '}
                  <em>
                    &ldquo;entrar por la cocina y salir por la puerta de la urbanización o el portal
                    del bloque&rdquo;
                  </em>
                  . El contrato inicial abre únicamente la puerta de la Fase 1:
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-black/15 dark:border-white/15 text-neutral-500 dark:text-neutral-400">
                        <th className="py-2.5 pr-4 font-semibold">Fase</th>
                        <th className="py-2.5 px-3 font-semibold">Alcance y Versiones</th>
                        <th className="py-2.5 pl-3 font-semibold">Régimen Contractual frente a Carl</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/10">
                      <tr>
                        <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                          <div className="font-semibold text-neutral-950 dark:text-white">Fase 1</div>
                          <div className="text-xs text-blue-600 dark:text-blue-400">Contrato Actual</div>
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <strong>iCLOM Kitchen (versión Cocina)</strong> (+ 4 avances técnicos
                          pendientes) + Anexo OEM Resto del Mundo.
                        </td>
                        <td className="py-3.5 pl-3 align-top">
                          Incluido en el marco v2.1 (
                          <span className="font-mono tabular-nums">500.000 €</span>,{' '}
                          <span className="font-mono tabular-nums">5 + 3/5 años</span>,{' '}
                          <span className="font-mono tabular-nums">6.000 €/mes +20 %</span>,{' '}
                          <span className="font-mono tabular-nums">10 % / 15 % PVP</span>).
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                          <div className="font-semibold text-neutral-950 dark:text-white">Fase 2</div>
                          <div className="text-xs text-neutral-500">Excluida de Fase 1</div>
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <strong>iCLOM Bath</strong> (versión Baños en desarrollo por el inventor),{' '}
                          <strong>iCLOM Caravan</strong> (RV) e <strong>iCLOM Yacht</strong>. Cada
                          una con funcionalidades y patentes independientes.
                        </td>
                        <td className="py-3.5 pl-3 align-top">
                          <strong>Excluidas del contrato inicial.</strong> Opción de primera
                          preferencia en China para Carl condicionada a éxito impecable en Fase 1.{' '}
                          <strong>
                            <em>iCLOM Bath</em> exige las mismas condiciones de entrada de
                            licenciamiento de fabricación y explotación en China que{' '}
                            <em>iCLOM Kitchen</em>
                          </strong>{' '}
                          (<span className="font-mono tabular-nums">500.000 €</span> independientes,
                          mismos estándares, royalties y blindajes).
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                          <div className="font-semibold text-neutral-950 dark:text-white">Fase 3</div>
                          <div className="text-xs text-neutral-500">Reservada 100 %</div>
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <strong>Isla iCLOM</strong> (mobiliario de cocina) →{' '}
                          <strong>Cocina Completa</strong> → <strong>iCLOM Living</strong> (vivienda
                          integral hasta portal/urbanización).
                        </td>
                        <td className="py-3.5 pl-3 align-top">
                          <strong>Excluidas y 100 % reservadas a Juan Antonio.</strong> Libertad
                          total para alianzas globales con fabricantes de mobiliario, constructoras
                          o promotores.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 space-y-2">
                    <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                      iCLOM Periferics — Accesorios Modulares Externos (V2.0 y Titanium Series)
                    </h3>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                      <li>
                        <strong>Equipo de ósmosis externo:</strong> integración modular compatible
                        con <strong>V2.0</strong> y <strong>Titanium Series</strong>.
                      </li>
                      <li>
                        <strong>Alojamiento e impulsión de gel lavavajillas:</strong> módulo externo
                        con <strong>bomba de circulación bajo demanda</strong> para dosificación
                        integrada sin sacrificar espacio en encimera.
                      </li>
                      <li>
                        <strong>Sistema UVC desinfectante:</strong> integrado en{' '}
                        <em>iCLOM Periferics</em> bajo las mismas exigencias de calidad (cristal de
                        cuarzo).
                      </li>
                    </ul>
                  </div>

                  <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 space-y-2">
                    <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                      iCLOM Stone — Piezas de Piedra para Obra de Instalación
                    </h3>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                      <li>
                        <strong>Contrato independiente:</strong> llegado el momento de fabricar las
                        piezas de piedra para la obra de instalación de iCLOM, deberá formalizarse
                        un <strong>contrato específico para <em>iCLOM Stone</em> con los mismos requisitos</strong>.
                      </li>
                      <li>
                        <strong>Primera calidad (piedras naturales):</strong> solo material extraído
                        directamente del medio natural sin procesos químicos o de descomposición que
                        alteren su apariencia natural de procedencia.
                      </li>
                      <li>
                        <strong>Rebaja de calidad:</strong> constituye rebaja de calidad el uso de{' '}
                        <strong>piedras artificiales o cualquier material no natural</strong>.
                      </li>
                    </ul>
                  </div>
                </div>
              </section>

              {/* 07. Blindaje NNN y Red Institucional */}
              <section
                id="dossier-blindaje"
                className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-6"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    07 · Cumplimiento, PI y Organismos
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Blindaje NNN, Activos Técnicos y Red Institucional
                  </h2>
                </div>

                <div className="p-5 rounded-2xl bg-red-500/[0.07] dark:bg-red-500/10 border border-red-500/20 space-y-1.5">
                  <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                    Blindaje Técnico y NNN Heredado de v1.0 (Obligatorio en Contrato Final)
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                    1) <strong>Acuerdo Marco NNN</strong> bilingüe (español/chino) ejecutable ante
                    tribunales de la RPC. 2) <strong>Exclusión expresa de propiedad</strong> sobre
                    planos futuros de I+D, tolerancias críticas (
                    <strong>retranqueo trasero 2–3 mm</strong>, <strong>redondeo R31/R32</strong>,{' '}
                    <strong>doble eje hueco</strong>) y <strong>código de control electrónico</strong>
                    , que permanecen como propiedad exclusiva del inventor.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-black/15 dark:border-white/15 text-neutral-500 dark:text-neutral-400">
                        <th className="py-2.5 pr-4 font-semibold">Organismo / Nivel</th>
                        <th className="py-2.5 px-3 font-semibold">Servicio Específico para Inventores</th>
                        <th className="py-2.5 pl-3 font-semibold">Contacto Oficial Directo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/10">
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold">Andalucía TRADE</div>
                          <div className="text-xs text-neutral-500">Junta de Andalucía</div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          Servicios Avanzados en Innovación: diagnóstico, registro de patentes,
                          transferencia tecnológica (<em>EEN</em>) y Oficina de Promoción de
                          Negocios en China.
                        </td>
                        <td className="py-3 pl-3 align-top text-xs font-mono">
                          andaluciatrade.es
                          <br />
                          Oficina en China (Pekín/Shanghái)
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold">ICEX + OEPM</div>
                          <div className="text-xs text-neutral-500">Gobierno de España</div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          Convenio ICEX–OEPM: asesoramiento en patentes/modelos en el exterior y
                          acceso a subvenciones internacionales.
                        </td>
                        <td className="py-3 pl-3 align-top text-xs font-mono">
                          icex.es · (+34) 913 497 100
                          <br />
                          Pekín: +86 10 6462 8963
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold">China IP SME Helpdesk</div>
                          <div className="text-xs text-neutral-500">Comisión Europea</div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          Asesoría confidencial y <strong>100 % gratuita</strong> en PI y contratos
                          en China. Respuesta en 3 días laborables y reuniones 1 a 1.
                        </td>
                        <td className="py-3 pl-3 align-top text-xs font-mono">
                          question@china-iprhelpdesk.eu
                          <br />
                          Pekín: +86 (10) 6462 0892
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold">Red en China</div>
                          <div className="text-xs text-neutral-500">Cámara / Consulado</div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          Apoyo presencial y despachos bilingües acreditados en derecho mercantil
                          chino para contratos NNN y licencias.
                        </td>
                        <td className="py-3 pl-3 align-top text-xs font-mono">
                          Cámara: +86 21 6321 3543
                          <br />
                          Embajada: +86 10 6532 3629
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="p-5 rounded-2xl bg-blue-500/[0.07] dark:bg-blue-500/10 border border-blue-500/20 space-y-1.5">
                  <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                    Ruta Operativa Recomendada en 3 Pasos
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                    1) Enviar este esquema v2.1 a <strong>question@china-iprhelpdesk.eu</strong>{' '}
                    para validar patente/marca multi-clase en China, canon exponencial{' '}
                    <span className="font-mono">×3/año</span>, <em>Field of Use</em> solo versión
                    Cocina y Anexo OEM. 2) Solicitar en <strong>Andalucía TRADE</strong> e{' '}
                    <strong>ICEX–OEPM</strong> verificación registral de la empresa de Carl. 3)
                    Encargar la redacción bilingüe final (español/chino) con despacho acreditado
                    antes de firmar.
                  </p>
                </div>
              </section>

              <footer className="pt-8 border-t border-black/10 dark:border-white/12 text-xs text-neutral-500 dark:text-neutral-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>NNNiCLOM · Módulo Negociación y Contrato (Solo Propietario · v2.1)</span>
                <span>
                  {viewerName} ({viewerEmail})
                </span>
              </footer>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
