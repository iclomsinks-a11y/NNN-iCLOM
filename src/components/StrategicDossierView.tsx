'use client';

import React, { useState } from 'react';
import Image, { type StaticImageData } from 'next/image';
import { Maximize2, Minimize2, Printer, Lock } from 'lucide-react';
import puertaAbiertaImg from '@/assets/dossier/iclom_puerta_abierta.jpg';
import corteMotorImg from '@/assets/dossier/iclom_corte_motor_puerta.png';
import inclinometroGt2Img from '@/assets/dossier/iclom_inclinometro_gt2.jpg';
import islaCerradoImg from '@/assets/dossier/iclom_isla_cerrado.jpg';

interface Props {
  viewerName: string;
  viewerEmail: string;
}

const SECTIONS = [
  { id: 'arquitectura', index: '01', label: 'Arquitectura Económica' },
  { id: 'pilares', index: '02', label: 'Pilares Contractuales' },
  { id: 'oem', index: '03', label: 'Anexo OEM y Exposición' },
  { id: 'calidad', index: '04', label: 'Calidad y Royalties' },
  { id: 'transferencia', index: '05', label: 'Transferencia y Retracto' },
  { id: 'escalabilidad', index: '06', label: 'Escalabilidad Multi-Fase' },
  { id: 'blindaje', index: '07', label: 'Blindaje NNN e Instituciones' },
  { id: 'oportunidades', index: '08', label: 'Oportunidades Venideras' },
  { id: 'socio-eeuu', index: '09', label: 'Anexo Socio y EE. UU.' },
  { id: 'galeria', index: '10', label: 'Galería Técnica y Visual' },
];

interface GalleryImage {
  src: StaticImageData;
  alt: string;
  title: string;
  caption: string;
}

const GALLERY_IMAGES: GalleryImage[] = [
  {
    src: puertaAbiertaImg,
    alt: 'Módulo iCLOM abierto parcialmente sobre encimera negra',
    title: '1. Apertura motorizada',
    caption: 'Puerta iCLOM elevándose sobre encimera negra con caño y manillas integradas.',
  },
  {
    src: islaCerradoImg,
    alt: 'Isla de cocina negra con módulo iCLOM cerrado y enrasado',
    title: '2. Enrasado total',
    caption: 'Isla de cocina con iCLOM cerrado, máxima limpieza visual y ahorro de espacio.',
  },
  {
    src: corteMotorImg,
    alt: 'Corte técnico de la puerta iCLOM V2.0 con motor integrado',
    title: '3. Motor en puerta (V2.0)',
    caption: 'Sección interna del accionamiento motorizado y salidas Agua / UVC / Gel.',
  },
  {
    src: inclinometroGt2Img,
    alt: 'Lámina técnica de eje hueco con dentado GT2 y encoder magnético AS5600',
    title: '4. Eje hueco y encoder',
    caption: 'Transmisión síncrona GT2 e inclinómetro magnético absoluto AS5600.',
  },
];

export function StrategicDossierView({ viewerName, viewerEmail }: Props) {
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);
  const [lightboxImg, setLightboxImg] = useState<GalleryImage | null>(null);

  const jumpTo = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(`dossier-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
            <Lock className="w-3.5 h-3.5" />
            <span>Solo Propietario · Oculto para Partner, Legal e Ingeniería</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Dossier Estratégico de Negociación — iCLOM China v2.1
          </h1>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer self-start whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Imprimir / Guardar PDF</span>
        </button>
      </div>

      {/* Main Container: Index + Document */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Sticky Index Sidebar (Desktop) */}
        <aside className="hidden xl:block xl:col-span-3 sticky top-24 apple-card rounded-3xl p-5 space-y-5 print:hidden">
          <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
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
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-baseline gap-2.5 cursor-pointer ${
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

          <div className="pt-4 border-t border-black/8 dark:border-white/10 space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
            <div className="font-medium text-neutral-800 dark:text-neutral-200">Acceso Owner</div>
            <div className="truncate">{viewerName}</div>
            <div className="truncate font-mono text-[11px]">{viewerEmail}</div>
          </div>
        </aside>

        {/* Document Body */}
        <article className="xl:col-span-9 apple-card rounded-3xl p-6 sm:p-9 lg:p-11 space-y-11 print:border-0 print:shadow-none print:p-0">
          {/* Mobile/Tablet Section Jump Strip */}
          <div className="flex xl:hidden items-center gap-1.5 overflow-x-auto pb-2 -mx-1 px-1 print:hidden">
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
              <span>Versión Definitiva v2.1 (NNNiCLOM)</span>
              <span aria-hidden="true">·</span>
              <span>Diciembre 2026</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white leading-tight [text-wrap:balance]">
              Marco de Licencia Exclusiva y OEM: iCLOM China
            </h2>

            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
              Modelo Limpio Sin Cogestión (Versión Cocina), Patente EE. UU., 4 Avances I+D, OEM
              Global y Escalabilidad iCLOM Living.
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
          <section id="dossier-arquitectura" className="space-y-5 scroll-mt-24">
            <div className="space-y-2">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                01 · Arquitectura Económica y Plazos del Acuerdo
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Modelo Limpio Sin Cogestión
              </h3>
              <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                El acuerdo definitivo elimina cualquier fórmula de cogestión o sociedad mixta en
                territorio chino. El titular aporta el conocimiento, la propiedad industrial y la
                dirección continua de diseño e innovación;{' '}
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
                  10 % calidad lujo (304/316/Ti G5); 15 % PVP si rebaja calidades.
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

            <FigureBlock
              item={GALLERY_IMAGES[0]}
              captionStrong="iCLOM Kitchen (versión Cocina):"
              captionText="Apertura motorizada integrada sobre encimera, con barra LED superior, doble manilla y caño plegable oculto."
              onExpand={setLightboxImg}
            />
          </section>

          {/* 02. Pilares Contractuales */}
          <section
            id="dossier-pilares"
            className="space-y-6 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                02 · Fase 1 — Versión Cocina
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Pilares Contractuales
              </h3>
            </div>

            <div className="divide-y divide-black/8 dark:divide-white/10 border-y border-black/8 dark:border-white/10">
              <div className="py-5 space-y-2">
                <h4 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                  1. Delimitación Territorial, Campo de Aplicación (Field of Use) y Reserva Global
                </h4>
                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  La licencia exclusiva en la <strong>República Popular China</strong> queda
                  estrictamente circunscrita a la <strong>versión Cocina (Fase 1)</strong>. Carl no
                  está autorizado a exportar fuera de China sin Orden de Compra (PO) expresa del
                  titular. Juan Antonio conserva el{' '}
                  <strong>100 % de los derechos y beneficios</strong> en Europa, EE. UU. (respaldado
                  por <strong>patente vigente en EE. UU.</strong>) y resto del mundo, incluida la
                  gama <em>Titanium Series</em>.
                </p>
              </div>

              <div className="py-5 space-y-2">
                <h4 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                  2. Canon de Entrada (500.000 €) y Registro Obligatorio en China a Nombre del Inventor
                </h4>
                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  Carl abonará un canon de entrada de <strong>500.000 € netos</strong> en favor del
                  titular y asumirá la obligación contractual de tramitar y registrar en China{' '}
                  <strong>directamente a nombre del inventor (Juan Antonio)</strong>: (a) las nuevas
                  patentes/modelos de utilidad y diseños industriales de las mejoras, y (b) las
                  marcas <strong>iCLOM</strong>, <strong>iCLOM Kitchen</strong>,{' '}
                  <strong>iCLOM Bath</strong>, <strong>iCLOM Caravan</strong>,{' '}
                  <strong>iCLOM Yacht</strong>, <strong>iCLOM Stone</strong>,{' '}
                  <strong>iCLOM Peripherals</strong>, <strong>iCLOM Pick Tea</strong>,{' '}
                  <strong>iCLOM Island</strong>, <strong>iCLOM Full Kitchen</strong> e{' '}
                  <strong>iCLOM Living</strong> ante la CNIPA en las clases estratégicas (
                  <strong>Clases 11, 20, 19, 37 y 42</strong>), prohibiendo cualquier registro
                  paralelo por parte de Carl o sus filiales.
                </p>
              </div>

              <div className="py-5 space-y-2">
                <h4 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                  3. Plazos de Licencia y Condiciones de Prórroga (5 + 3 / 5 años)
                </h4>
                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  Duración inicial de <strong>5 años</strong> en China, prorrogable por periodos
                  sucesivos de <strong>3 años (o 5 años)</strong> únicamente si se cumplen cuatro
                  condiciones objetivas: (1) mínimos anuales de ventas/royalties desde el{' '}
                  <strong>Año 2</strong>, (2) cero impagos de royalties u honorarios I+D, (3)
                  respeto estricto de calidad, no exportación y PI, y (4) vinculación de la licencia
                  a la cartera viva de patentes, modelos de utilidad, marca CNIPA y{' '}
                  <em>know-how</em> continuo.
                </p>
              </div>

              <div className="py-5 space-y-4">
                <h4 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                  4. Dirección de Diseño e I+D (+20 % Acumulativo) y Hoja de Ruta de 4 Avances
                </h4>
                <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
                  El titular ejercerá como <strong>Director de Diseño y Mejora de Producto</strong>{' '}
                  mediante contrato mercantil internacional (facturación mensual como autónomo desde
                  España, exenta de IVA B2B fuera de la UE), con duración inicial de{' '}
                  <strong>3 años prorrogables</strong> y salario base de{' '}
                  <strong>6.000 € netos/mes</strong>. Se liberarán de forma escalonada{' '}
                  <strong>4 avances técnicos pendientes</strong> que extienden la protección
                  efectiva de la familia de patentes:
                </p>

                <ul className="space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                  <li>
                    <strong>Regla de prioridad:</strong> Ningún plano o prototipo de los 4 avances
                    se entrega a fábrica antes de presentar la solicitud de patente/MU a nombre de
                    Juan Antonio.
                  </li>
                  <li>
                    <strong>Cero cotitularidad:</strong> La participación de la fábrica en
                    prototipos o pruebas no genera copropiedad sobre las patentes resultantes.
                  </li>
                  <li>
                    <strong>Entrada de nuevo socio (+20 % acumulativo):</strong> La entrada de
                    cualquier nuevo socio además de Carl incrementa el salario neto mensual en un{' '}
                    <strong>+20 %</strong>, acumulándose de forma compuesta sobre los incrementos ya
                    alcanzados por hitos.
                  </li>
                  <li>
                    <strong>Activadores de nuevo hito (+20 % acumulativo cada uno):</strong> (1)
                    Registro de nueva <strong>patente o modelo de utilidad</strong>; (2) lanzamiento
                    de nuevas versiones/líneas en trámite o desarrollo (<strong>iCLOM Bath</strong>,{' '}
                    <strong>iCLOM Caravan</strong>, <strong>iCLOM Yacht</strong>,{' '}
                    <strong>iCLOM Stone</strong>, <strong>iCLOM Peripherals</strong> —equipo de
                    ósmosis externo preparado con salidas eléctrica e hidráulica para recibir el
                    módulo extra enchufable calentador de agua caliente para infusiones, más
                    depósito de gel lavavajillas con bomba de impulsión, sin luz UVC desinfectante
                    por estar integrada en la unidad central—); y (3){' '}
                    <strong>cualquier mejora técnica considerable</strong>, como la{' '}
                    <strong>integración de motor en el interior de la puerta</strong>, la{' '}
                    <strong>versión Full Touch</strong> (deslizadores táctiles para regulación de
                    caudal y temperatura, eliminando las manillas de agua fría y caliente,
                    incorporada como mejora sustancial que implica un plus), implementaciones
                    sustanciales físicas o funcionales de las nuevas patentes, o desarrollos con{' '}
                    <strong>conectividad (Bluetooth, Wi-Fi) y nueva aplicación (App)</strong>.
                  </li>
                </ul>

                <div className="overflow-x-auto pt-2">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-black/15 dark:border-white/15 text-neutral-500 dark:text-neutral-400">
                        <th className="py-2.5 pr-4 font-semibold w-[46%]">
                          Hito / Activador Acumulativo (+20 %) y Origen del Aumento
                        </th>
                        <th className="py-2.5 px-3 font-semibold">Cálculo y % s/ Base</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Mensual Neto</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">Anual Neto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/10">
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold text-neutral-950 dark:text-white">
                            Salario base inicial (Base 0 %)
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                            Dirección de Diseño e I+D dedicada a la puesta en marcha industrial y
                            calidad de <strong>iCLOM Kitchen (Fase 1 · V1.0)</strong> en China.
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                          Base (0 %)
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums font-semibold text-right whitespace-nowrap">
                          6.000,00 €
                        </td>
                        <td className="py-3 pl-3 align-top font-mono tabular-nums text-right whitespace-nowrap">
                          72.000,00 €
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold text-neutral-950 dark:text-white">
                            +1 hito acumulado (+20 % sobre base)
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                            Se activa al liberarse el primer hito: p. ej., registro de la 1.ª nueva{' '}
                            <strong>patente/MU</strong> (como el{' '}
                            <strong>motor interno en puerta V2.0</strong>), lanzamiento de una nueva
                            línea (<em>Peripherals</em>, <em>Stone</em>, <em>Bath</em>…), una mejora
                            técnica mayor o la entrada de un nuevo socio.
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums whitespace-nowrap">
                          <div>6.000 € × 1,20</div>
                          <div className="text-[11px] text-neutral-500">+20,0 % s/ base</div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums font-semibold text-right whitespace-nowrap">
                          7.200,00 €
                        </td>
                        <td className="py-3 pl-3 align-top font-mono tabular-nums text-right whitespace-nowrap">
                          86.400,00 €
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold text-neutral-950 dark:text-white">
                            +2 hitos acumulados (+20 % sobre tramo anterior)
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                            Aplica al sumarse un 2.º activador: p. ej., 2.ª patente/MU de los 4
                            avances, implementación de la <strong>versión Full Touch</strong>{' '}
                            (deslizadores táctiles sin manillas), o despliegue de{' '}
                            <strong>iCLOM Peripherals</strong> (ósmosis con salidas eléctrica e
                            hidráulica + extra calentador instantáneo + gel) /{' '}
                            <strong>iCLOM Stone</strong>.
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums whitespace-nowrap">
                          <div>7.200 € × 1,20</div>
                          <div className="text-[11px] text-neutral-500">+44,0 % s/ base</div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums font-semibold text-right whitespace-nowrap">
                          8.640,00 €
                        </td>
                        <td className="py-3 pl-3 align-top font-mono tabular-nums text-right whitespace-nowrap">
                          103.680,00 €
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold text-neutral-950 dark:text-white">
                            +3 hitos acumulados (+20 % sobre tramo anterior)
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                            Aplica al sumarse un 3.er activador: p. ej., 3.ª patente/MU liberada,
                            desarrollo de <strong>conectividad Bluetooth/Wi-Fi + App oficial</strong>{' '}
                            o apertura de una nueva versión sectorial (<em>iCLOM Bath</em>,{' '}
                            <em>Caravan</em> o <em>Yacht</em>).
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums whitespace-nowrap">
                          <div>8.640 € × 1,20</div>
                          <div className="text-[11px] text-neutral-500">+72,8 % s/ base</div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums font-semibold text-right whitespace-nowrap">
                          10.368,00 €
                        </td>
                        <td className="py-3 pl-3 align-top font-mono tabular-nums text-right whitespace-nowrap">
                          124.416,00 €
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold text-neutral-950 dark:text-white">
                            +4 hitos acumulados (+20 % sobre tramo anterior)
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                            Aplica al completarse un 4.º activador: p. ej., cierre de la hoja de
                            ruta de los <strong>4 avances técnicos patentados</strong> o combinación
                            con la <strong>entrada de un nuevo socio además de Carl</strong>.
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums whitespace-nowrap">
                          <div>10.368 € × 1,20</div>
                          <div className="text-[11px] text-neutral-500">+107,4 % s/ base</div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums font-semibold text-right whitespace-nowrap">
                          12.441,60 €
                        </td>
                        <td className="py-3 pl-3 align-top font-mono tabular-nums text-right whitespace-nowrap">
                          149.299,20 €
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 align-top">
                          <div className="font-semibold text-neutral-950 dark:text-white">
                            +<em>k</em> hitos adicionales o entrada de nuevo socio
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                            Sin techo rígido: cada nueva patente/MU, nueva línea comercial, mejora
                            técnica sustancial o incorporación de un nuevo socio adicional vuelve a
                            multiplicar por <span className="font-mono">1,20</span> el salario neto
                            vigente en ese momento.
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums whitespace-nowrap">
                          Vigente × 1,20ⁿ
                        </td>
                        <td className="py-3 px-3 align-top font-mono tabular-nums font-semibold text-right whitespace-nowrap">
                          Compuesto +20 %
                        </td>
                        <td className="py-3 pl-3 align-top font-mono tabular-nums text-right whitespace-nowrap">
                          Proporcional (×12)
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  <div className="font-semibold text-neutral-950 dark:text-white">
                    ¿De dónde vienen los porcentajes y por qué el +20 % es compuesto?
                  </div>
                  <p>
                    Cada incremento se calcula multiplicando por{' '}
                    <span className="font-mono font-semibold">1,20</span> el{' '}
                    <strong>salario neto vigente inmediatamente anterior</strong> (no como un fijo
                    lineal de 1.200 € sobre los 6.000 € iniciales), generando subidas acumuladas de{' '}
                    <span className="font-mono">+20 % → +44 % → +72,8 % → +107,4 %</span>. Los
                    aumentos proceden de <strong>cuatro fuentes objetivas acumulables</strong>: (1){' '}
                    <strong>blindaje de PI</strong> (cada patente/MU alarga la exclusividad legal en
                    China), (2) <strong>expansión de catálogo</strong> (nuevas líneas de ingresos
                    como <em>Stone</em>, <em>Peripherals</em> o <em>Bath</em>), (3){' '}
                    <strong>salto de valor del producto</strong> (mejoras considerables como motor
                    interno, <em>Full Touch</em> o conectividad/App que elevan el precio de venta),
                    y (4) <strong>escalado societario</strong> (entrada de nuevos socios además de
                    Carl). Para Carl es un mecanismo justo y auto-financiado: el honorario solo sube
                    cuando ya ha recibido un activo nuevo concreto que multiplica el negocio.
                  </p>
                </div>
              </div>
            </div>

            <FigureBlock
              item={GALLERY_IMAGES[2]}
              captionStrong="Integración I+D (V2.0):"
              captionText="Corte técnico de la puerta mostrando el motor integrado en el interior, cableado interno y toberas de agua, luz UVC desinfectante y gel."
              onExpand={setLightboxImg}
            />
          </section>

          {/* 03. Anexo OEM */}
          <section
            id="dossier-oem"
            className="space-y-4 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                03 · Suministro Global y Showrooms
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Anexo OEM — Fabricación Preferente para Resto del Mundo y Unidades de Exposición
              </h3>
            </div>
            <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
              Para que Carl amortice líneas CNC y moldes (exclusivamente para piezas no visibles) con
              volumen global desde el inicio, su fábrica actuará como{' '}
              <strong>fabricante OEM preferente</strong> para abastecer las ventas del titular fuera
              de China (incluyendo EE. UU. y Europa), mediante un{' '}
              <strong>Anexo OEM independiente</strong> de{' '}
              <strong>3 años prorrogables (2–3 años)</strong> sujeto a:
            </p>
            <ul className="space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
              <li>
                <strong>Exclusividad comercial del titular:</strong> Carl solo fabrica bajo{' '}
                <strong>Orden de Compra (PO)</strong> expresa de Juan Antonio y envía únicamente a
                los destinos designados. Prohibición absoluta de venta directa o mercado gris.
              </li>
              <li>
                <strong>Calidad y certificaciones a nombre de iCLOM:</strong> Cumplimiento estricto
                de estándares técnicos del inventor e inspección pre-embarque. Todas las
                certificaciones internacionales (<strong>CE, cUPC, NSF/ANSI</strong>) se emiten a
                nombre de <strong>Juan Antonio / iCLOM</strong>.
              </li>
              <li>
                <strong>Precio pactado y cláusula de escape (<em>dual-sourcing</em>):</strong>{' '}
                Suministro a coste real verificado o <em>cost-plus</em> acotado. Si la fábrica
                incumple calidad, plazos o precio competitivo (en cualquier línea de producción
                previamente autorizada), el titular queda libre para fabricar en Europa o con un
                segundo proveedor sin penalización.
              </li>
              <li>
                <strong>Unidades de Exposición en España (obligatorio):</strong> Carl fabricará y
                entregará sin coste adicional para exposición en España{' '}
                <strong>1 unidad completa en Titanio Grado 5 (<em>Titanium Series</em>)</strong> y{' '}
                <strong>1 unidad completa en Acero Inoxidable 316 (<em>V2.0</em>)</strong>.
              </li>
            </ul>
          </section>

          {/* 04. Calidad y Royalties */}
          <section
            id="dossier-calidad"
            className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                04 · Materiales, Tolerancias y Penalización
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Estándar Técnico de Calidad, Royalties y Penalización por Gama Baja
              </h3>
            </div>

            <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
              Para proteger la longevidad y reputación de lujo de <strong>iCLOM</strong>, cada pieza
              lleva anotado en su hoja de planos técnicos el <strong>material de fabricación</strong>,
              las <strong>tolerancias de precisión</strong> para su proceso y la{' '}
              <strong>posibilidad de usar recubrimiento PVD</strong>. Se considera{' '}
              <strong>rebaja de calidad</strong> cualquier uso de metales o materiales inferiores a
              los siguientes estándares obligatorios:
            </p>

            <ul className="space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
              <li>
                <strong>Piezas visibles (aunque sean mínimamente visibles al manejar el producto):</strong>{' '}
                en estándar lujo deben fabricarse en <strong>acero inoxidable 304</strong> (uso
                doméstico), <strong>acero inoxidable 316</strong> (uso náutico, hoteles y estancias
                profesionales) o <strong>titanio Grado 5</strong> (pedidos de <em>iCLOM Titanium</em>),{' '}
                <strong>sin uso de moldes</strong> (mecanizado CNC de precisión).
              </li>
              <li>
                <strong>Excepciones permitidas y prohibiciones expresas:</strong> únicamente se
                exceptúan juntas, aireadores de salida de agua y panel decorativo,{' '}
                <strong>prohibiéndose expresamente</strong> la fibra de carbono de imitación y
                cualquier cristal que no sea <strong>cristal de cuarzo</strong> para la salida de la
                luz <strong>UVC desinfectante</strong>.
              </li>
              <li>
                <strong>Fregadero:</strong> se permite en{' '}
                <strong>acero inoxidable 304 con recubrimiento PVD</strong>, y en{' '}
                <strong>acero inoxidable 304 o 316 exclusivamente</strong> para los conjuntos que
                precisan acero inoxidable 316 (con recubrimiento PVD o sin él).
              </li>
              <li>
                <strong>Piezas no visibles:</strong> deben ser siempre de{' '}
                <strong>material no corrosivo</strong>, preferentemente{' '}
                <strong>acero inoxidable 304</strong>; únicamente se permite la fabricación con{' '}
                <strong>moldes</strong> para piezas no visibles.
              </li>
            </ul>

            <FigureBlock
              item={GALLERY_IMAGES[3]}
              captionStrong="Precisión mecánica y control:"
              captionText="Eje hueco con dentado GT2 mecanizado, correa síncrona GT2 (100 mm entre centros) e inclinómetro magnético absoluto AS5600."
              onExpand={setLightboxImg}
            />

            <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
              <strong>No nos oponemos</strong> a que Carl fabrique una versión más económica (gama
              baja) rebajando estos estándares de lujo, pero dicha rebaja{' '}
              <strong>penaliza automáticamente el royalty subiéndolo del 10 % al 15 % sobre el PVP en China</strong>,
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

          {/* 05. Transferencia y Retracto */}
          <section
            id="dossier-transferencia"
            className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                05 · Protección Societaria
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Blindaje de Transferencia, Nuevos Socios y Retracto
              </h3>
            </div>

            <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
              <strong>A. Canon Exponencial de Transferencia para Nuevos Socios:</strong> Si un socio
              financiero (interno o externo) desea asumir toda o parte de la explotación en China,
              abonará directamente al titular un canon exponencial que parte de{' '}
              <strong>300.000 € en el Año 1</strong> y multiplica por 3 cada año (suma del doble del
              año anterior):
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
            className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                06 · Visión de Escalabilidad
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Escalabilidad Multi-Fase (&ldquo;De la Cocina al Portal&rdquo;)
              </h3>
            </div>

            <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
              La ideología <strong>iCLOM</strong> se basa en la integración, el minimalismo y el{' '}
              <strong>ahorro real de espacio habitable</strong>:{' '}
              <em>
                &ldquo;entrar por la cocina y salir por la puerta de la urbanización o el portal del
                bloque&rdquo;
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
                      <strong>iCLOM Kitchen (versión Cocina · Arquitectura modular evolutiva)</strong>{' '}
                      (+ 4 avances técnicos pendientes) + Anexo OEM Resto del Mundo.{' '}
                      <span className="text-neutral-600 dark:text-neutral-400">
                        La <strong>V1.0 es adaptable a V2.0</strong> sin necesidad de comprar una
                        nueva unidad y se escala a gusto del cliente: puede incorporar solo luz
                        desinfectante UVC (sin ósmosis ni gel), añadir{' '}
                        <strong>iCLOM Peripherals</strong> (ósmosis + bomba de gel) y sumar la
                        oferta extra enchufable <strong>iCLOM Pick Tea</strong> (agua caliente para
                        té).
                      </span>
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
                      <strong>iCLOM Bath (ejecutado en 2 fases):</strong> (1){' '}
                      <strong>encimera con lavabo único y configuraciones de lavabo doble, triple o cuádruple</strong>{' '}
                      para zonas de alta ocupación (hoteles, salas de eventos, espacios públicos,
                      etc.); (2) <strong>baño completo con diseño iCLOM</strong> en sanitarios,
                      ducha, bañera, lámparas y mobiliario de baño en general. Además,{' '}
                      <strong>iCLOM Caravan</strong> (RV) e <strong>iCLOM Yacht</strong> (cada una
                      con funcionalidades y patentes independientes).
                    </td>
                    <td className="py-3.5 pl-3 align-top">
                      <strong>Excluidas del contrato inicial.</strong> Opción de primera preferencia
                      en China para Carl condicionada a éxito impecable en Fase 1.{' '}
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
                      <div className="font-semibold text-neutral-950 dark:text-white">Fase 3A</div>
                      <div className="text-xs text-neutral-500">Preferencia + Suministro</div>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <strong>iCLOM Island</strong> (isla de cocina diseño iCLOM) e{' '}
                      <strong>iCLOM Full Kitchen</strong> (cocina completa diseño iCLOM, barajando
                      cooperación con fabricantes de electrodomésticos o línea propia de I+D para
                      diseñar electrodomésticos iCLOM).
                    </td>
                    <td className="py-3.5 pl-3 align-top">
                      <strong>Excluidas de Fase 1, respetando la exclusividad de Cocina en China:</strong>{' '}
                      (1) <strong>Derecho de primera preferencia (90 días)</strong> para que Carl
                      licencie su explotación en China bajo un{' '}
                      <strong>anexo económico independiente</strong>; (2) si declina o no asume la
                      fabricación de mobiliario, el titular podrá negociar y aliar la marca con{' '}
                      <strong>cualquier otro inversor, socio o fabricante</strong> con{' '}
                      <strong>
                        obligación contractual de comprar el 100 % de los módulos{' '}
                        <em>iCLOM Kitchen</em> integrados para China a Carl
                      </strong>
                      .
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                      <div className="font-semibold text-neutral-950 dark:text-white">Fase 3B</div>
                      <div className="text-xs text-neutral-500">Reservada con Preferencia</div>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <strong>iCLOM Living</strong> (<strong>villas independientes, apartamentos y urbanizaciones</strong>{' '}
                      integrales hasta el portal).{' '}
                      <span className="text-neutral-600 dark:text-neutral-400">
                        Horizonte futuro abierto reservado al titular: expansión posterior hacia{' '}
                        <strong>hoteles iCLOM</strong> o incluso{' '}
                        <strong>vehículos / movilidad iCLOM</strong>.
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 align-top">
                      <strong>Reservada al titular (sin exclusividad automática para Carl)</strong>{' '}
                      dada su escala inmobiliaria. Se concede a Carl: (1){' '}
                      <strong>derecho de preferencia temporal (90–120 días)</strong> para valorar su
                      entrada como socio/co-inversor en China si acredita estructura, y (2){' '}
                      <strong>
                        garantía de proveedor exclusivo de hardware <em>iCLOM Kitchen</em>
                      </strong>{' '}
                      para toda promoción <em>iCLOM Living</em> ejecutada en China, así como de{' '}
                      <strong>
                        <em>iCLOM Bath</em> si ya ostenta la exclusividad sobre ello en China
                      </strong>
                      ; si no la tiene por haberla rehusado en su momento, deberá comprar las
                      unidades al <strong>proveedor oficial con licencia en China</strong>; y si aún
                      no existe ningún socio con potestad de explotación de <em>iCLOM Bath</em>,{' '}
                      <strong>
                        la explotación de <em>iCLOM Bath</em> irá incluida en la oferta
                      </strong>
                      .
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 space-y-2">
                <h4 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  iCLOM Peripherals &amp; iCLOM Pick Tea — Escalabilidad Modular a la Carta
                </h4>
                <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                  <li>
                    <strong>Escalabilidad V1.0 → V2.0 sin sustituir unidad:</strong> el cliente
                    puede ampliar su <strong>V1.0 a V2.0</strong> y configurar extras a la carta
                    (por ejemplo, incorporar solo luz desinfectante UVC sin ósmosis ni gel, o
                    acogerse a <em>iCLOM Peripherals</em> y <em>iCLOM Pick Tea</em>).
                  </li>
                  <li>
                    <strong>Equipo de ósmosis externo (preparado para módulo enchufable):</strong>{' '}
                    integración modular bajo encimera compatible con <strong>V2.0</strong> y{' '}
                    <strong>Titanium Series</strong>, equipado de serie con{' '}
                    <strong>salidas dedicadas (conexión eléctrica y conexión hidráulica)</strong>{' '}
                    para acoplar directamente el módulo extra calentador de agua.
                  </li>
                  <li>
                    <strong>
                      iCLOM Pick Tea (extra enchufable — agua caliente para té/infusiones 85–95 °C):
                    </strong>{' '}
                    oferta adicional opcional conectable directamente a las tomas eléctrica e
                    hidráulica del equipo de ósmosis (agua purificada sin cal), con bloque
                    instantáneo <em>thick-film</em> en acero inoxidable 316 (220 V), conducto
                    térmico aislado PTFE y compensación NTC en boquilla, manteniendo la puerta de{' '}
                    <strong>iCLOM</strong> en baja tensión segura (24 V).
                  </li>
                  <li>
                    <strong>Alojamiento e impulsión de gel lavavajillas:</strong> depósito externo
                    con <strong>bomba de circulación bajo demanda</strong> para dosificación
                    integrada sin sacrificar espacio en encimera.
                  </li>
                  <li>
                    <strong>Delimitación frente al núcleo iCLOM:</strong> la{' '}
                    <strong>luz desinfectante UVC</strong> (con cristal de cuarzo obligatorio) queda
                    excluida de <em>iCLOM Peripherals</em> al ir integrada físicamente de serie
                    dentro del cuerpo de <strong>iCLOM</strong> en las versiones{' '}
                    <strong>V1.0</strong> y <strong>V2.0</strong>.
                  </li>
                </ul>
              </div>

              <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 space-y-2">
                <h4 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  iCLOM Stone — Unidad de Negocio Anexa Vinculada a Fase 1 (Piezas de Piedra CNC · Alto Margen)
                </h4>
                <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                  <li>
                    <strong>Oportunidad Estratégica de Negocio Paralelo:</strong> puede llegar a ser{' '}
                    <strong>incluso más fructífero que el propio iCLOM</strong>: el mecanizado de
                    piedra es técnicamente más sencillo y atraerá pedidos de{' '}
                    <strong>piedras exóticas de alto valor con márgenes altísimos</strong>.
                  </li>
                  <li>
                    <strong>Clasificación y Protección PI (Clase 19 CNIPA):</strong> negocio anexo
                    vinculado a la instalación de <em>iCLOM</em> (requiere sus piezas exclusivas de
                    ensamblaje en piedra), regulado mediante{' '}
                    <strong>anexo/contrato comercial independiente</strong>. Las piezas exclusivas se
                    registran como <strong>Diseño Industrial / Modelo de Utilidad</strong> 100 % a
                    nombre del inventor y los planos CNC (<span className="font-mono">DXF/STEP</span>)
                    se licencian sin cesión de propiedad.
                  </li>
                  <li>
                    <strong>Canon Híbrido Único (sin distinción de tipo de piedra):</strong> tarifa{' '}
                    <strong>única para piedra natural y piedra artificial/técnica</strong> (mismo
                    mecanizado CNC y alta resistencia):{' '}
                    <span className="font-mono tabular-nums font-semibold">10 % PVP</span> o{' '}
                    <strong>suelo mínimo de 200 €/unidad</strong> (lo que resulte mayor) con
                    marmolista homologado, y{' '}
                    <strong>
                      subida al <span className="font-mono tabular-nums">15 %</span> fijo sobre PVP
                      (o mínimo de 200 €/unidad) si Carl monta su propia fábrica de piedras
                    </strong>
                    .
                  </li>
                  <li>
                    <strong>3 Escenarios Operativos:</strong> (1) <em>Marmolista homologado</em> (10
                    % PVP o mín. 200 €): Carl deriva al cliente a un marmolista CNC con contrato de
                    cooperación; (2) <em>Venta &ldquo;Llave en Mano&rdquo;</em> (10 % PVP o mín.
                    200 €): Carl encarga la piedra al marmolista como proveedor B2B y vende el pack
                    completo; (3) <em>Fábrica CNC propia de Carl</em> (<strong>subida al 15 %
                    fijo sobre PVP</strong> o mín. 200 €): Carl captura el margen industrial y el
                    canon asciende al 15 % único para cualquier clase de piedra.
                  </li>
                </ul>
              </div>
            </div>

            <FigureBlock
              item={GALLERY_IMAGES[1]}
              captionStrong="Integración arquitectónica e iCLOM Living:"
              captionText="Módulo iCLOM cerrado y enrasado en isla de cocina negra, dejando la superficie completamente libre y minimalista."
              onExpand={setLightboxImg}
            />
          </section>

          {/* 07. Blindaje NNN y Red Institucional */}
          <section
            id="dossier-blindaje"
            className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                07 · Cumplimiento, PI y Organismos
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Blindaje NNN, Activos Técnicos y Red Institucional
              </h3>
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
                <strong>doble eje hueco</strong>) y <strong>código de control electrónico</strong>,
                que permanecen como propiedad exclusiva del inventor.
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
                      transferencia tecnológica (<em>EEN</em>) y Oficina de Promoción de Negocios en
                      China.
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
                      Convenio ICEX–OEPM: asesoramiento en patentes/modelos en el exterior y acceso
                      a subvenciones internacionales.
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
                      Asesoría confidencial y <strong>100 % gratuita</strong> en PI y contratos en
                      China. Respuesta en 3 días laborables y reuniones 1 a 1.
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
                      Apoyo presencial y despachos bilingües acreditados en derecho mercantil chino
                      para contratos NNN y licencias.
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
                1) Enviar este esquema v2.1 a <strong>question@china-iprhelpdesk.eu</strong> para
                validar patente/marca multi-clase en China, canon exponencial{' '}
                <span className="font-mono">×3/año</span>, <em>Field of Use</em> solo versión Cocina
                y Anexo OEM. 2) Solicitar en <strong>Andalucía TRADE</strong> e{' '}
                <strong>ICEX–OEPM</strong> verificación registral de la empresa de Carl. 3) Encargar
                la redacción bilingüe final (español/chino) con despacho acreditado antes de firmar.
              </p>
            </div>
          </section>

          {/* 08. Oportunidades Venideras de Alto Valor */}
          <section
            id="dossier-oportunidades"
            className="space-y-4 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                08 · Hoja de Ruta de Expansión
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Oportunidades Venideras de Alto Valor
              </h3>
            </div>
            <p className="text-sm leading-7 text-neutral-700 dark:text-neutral-300">
              Más allá de la versión inicial de cocina, el ecosistema <strong>iCLOM</strong> cuenta
              con líneas y funcionalidades aún no implementadas que aportan un{' '}
              <strong>valor diferencial y recurrente extraordinario</strong> al negocio:
            </p>
            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10">
              <ul className="space-y-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                <li>
                  <strong>Negocio paralelo de piedras (<em>iCLOM Stone</em>):</strong> suministro de
                  piezas de piedra CNC y pedidos de <strong>piedras exóticas de alto valor</strong>{' '}
                  con márgenes altísimos y menor complejidad técnica.
                </li>
                <li>
                  <strong>
                    <em>iCLOM Pick Tea</em> (agua caliente instantánea para infusiones enchufable a
                    ósmosis):
                  </strong>{' '}
                  oferta extra opcional acoplable directamente mediante las salidas eléctrica e
                  hidráulica previstas en el equipo de ósmosis externo, pensada para la fuerte
                  demanda de té e infusiones en China.
                </li>
                <li>
                  <strong>Nuevas versiones sectoriales y arquitectura en fases:</strong> despliegue
                  de <strong>iCLOM Bath</strong> en 2 fases (1: encimeras de lavabo único, doble,
                  triple o cuádruple para hoteles/eventos/espacios públicos; 2: baño completo diseño
                  iCLOM), <strong>iCLOM Caravan</strong> (RV), <strong>iCLOM Yacht</strong>,{' '}
                  <strong>iCLOM Island</strong>, <strong>iCLOM Full Kitchen</strong> (con
                  cooperación de fabricantes de electrodomésticos o I+D propio) e{' '}
                  <strong>iCLOM Living</strong> (villas, apartamentos, urbanizaciones y horizonte
                  futuro hacia hoteles o vehículos iCLOM).
                </li>
                <li>
                  <strong>Ecosistema modular <em>iCLOM Peripherals</em>:</strong> la{' '}
                  <strong>V1.0 es adaptable a V2.0</strong> sin comprar nueva unidad y escalable a
                  la carta con equipos de <strong>ósmosis externos</strong> (pre-equipados para{' '}
                  <em>iCLOM Pick Tea</em>) y{' '}
                  <strong>alojamiento de gel lavavajillas con bomba integrada</strong>.
                </li>
              </ul>
            </div>
          </section>

          {/* 09. Anexo para el Socio y Objetivo EE. UU. */}
          <section
            id="dossier-socio-eeuu"
            className="space-y-4 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                09 · Visión Conjunta y Desembarco Internacional
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Anexo para el Socio: Facilidad de Entrada y Objetivo Final en EE. UU.
              </h3>
            </div>
            <div className="p-5 rounded-2xl bg-blue-500/[0.07] dark:bg-blue-500/10 border border-blue-500/20 space-y-1.5">
              <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                1) Facilidad de Arranque (Socio Inicial Sin Coste)
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                Si Carl no estuviera de acuerdo con asumir en solitario la cantidad exigida para
                entrar al negocio (<span className="font-mono font-semibold">500.000 €</span>),{' '}
                <strong>puede incorporar un socio al inicio sin coste adicional para arrancar</strong>
                . Se sugiere especialmente valorar un{' '}
                <strong>socio del sector de la piedra (marmolista)</strong>, lo que permitiría
                abordar desde el primer día tanto la fabricación de iCLOM como el lucrativo negocio
                paralelo de <em>iCLOM Stone</em>.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 space-y-1.5">
              <div className="text-sm font-semibold text-neutral-950 dark:text-white">
                2) Objetivo Final Compartido: Desembarco en Estados Unidos
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                La visión final del acuerdo es{' '}
                <strong>
                  introducir iCLOM en el mercado de Estados Unidos de la mano de Carl como
                  fabricante
                </strong>
                , respaldados por la patente vigente en EE. UU., para demostrar al mercado americano
                la capacidad industrial, tecnológica y de calidad conjunta desde el otro lado del
                charco.
              </p>
            </div>
          </section>

          {/* 10. Galería Técnica y Visual */}
          <section
            id="dossier-galeria"
            className="space-y-5 pt-8 border-t border-black/10 dark:border-white/12 scroll-mt-24"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                10 · Referencia Visual y Constructiva
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Galería Técnica y Visual iCLOM
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-300">
                Selección visual de referencia del módulo iCLOM, su integración arquitectónica y sus
                detalles constructivos protegidos. Pulsa sobre cualquier imagen para ampliarla.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {GALLERY_IMAGES.map((img) => (
                <figure key={img.title} className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setLightboxImg(img)}
                    className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-black/10 dark:border-white/12 block group cursor-pointer"
                  >
                    <Image
                      src={img.src}
                      alt={img.alt}
                      fill
                      unoptimized
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      sizes="(max-width: 768px) 100vw, 480px"
                    />
                  </button>
                  <figcaption className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    <strong className="text-neutral-900 dark:text-white">{img.title}:</strong>{' '}
                    {img.caption}
                  </figcaption>
                </figure>
              ))}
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

      {/* Fullscreen Image Lightbox */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 sm:p-8 print:hidden"
          onClick={() => setLightboxImg(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImg(null)}
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Cerrar vista</span>
          </button>
          <div
            className="relative w-full h-full max-w-6xl max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={lightboxImg.src}
              alt={lightboxImg.alt}
              fill
              unoptimized
              className="object-contain"
              sizes="100vw"
            />
          </div>
          <p className="mt-3 text-xs text-neutral-300 text-center max-w-3xl">
            <strong className="text-white">{lightboxImg.title}:</strong> {lightboxImg.caption}
          </p>
        </div>
      )}
    </div>
  );
}

function FigureBlock({
  item,
  captionStrong,
  captionText,
  onExpand,
}: {
  item: GalleryImage;
  captionStrong: string;
  captionText: string;
  onExpand: (img: GalleryImage) => void;
}) {
  return (
    <figure className="space-y-2 pt-2">
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-black/10 dark:border-white/12">
        <Image
          src={item.src}
          alt={item.alt}
          fill
          unoptimized
          className="object-cover"
          sizes="(max-width: 1024px) 100vw, 800px"
        />
        <button
          type="button"
          onClick={() => onExpand(item)}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/70 hover:bg-black/85 text-white text-xs font-medium backdrop-blur-md border border-white/15 transition-colors cursor-pointer print:hidden"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Ampliar</span>
        </button>
      </div>
      <figcaption className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
        <strong className="text-neutral-800 dark:text-neutral-200">{captionStrong}</strong>{' '}
        {captionText}
      </figcaption>
    </figure>
  );
}
