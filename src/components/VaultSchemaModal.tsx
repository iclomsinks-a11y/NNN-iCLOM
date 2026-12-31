'use client';

import React, { useEffect } from 'react';
import {
  ClipboardCheck,
  FileText,
  GitBranch,
  MessageSquare,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { ENGINEERING_SECTIONS } from '@/data/engineeringSections';
import { RD_IMPROVEMENTS } from '@/data/rdImprovements';
import type { AppRole } from '@/types/database';

interface VaultSchemaModalProps {
  role: AppRole;
  hasRdAccess: boolean;
  onClose: () => void;
}

interface TreeLeaf {
  code?: string;
  title: string;
  highlight?: 'gold' | 'purple';
  children?: TreeLeaf[];
}

interface TreeBranch {
  id: string;
  title: string;
  desc?: string;
  rimClass: string;
  iconClass: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
  leaves: TreeLeaf[];
}

export function VaultSchemaModal({ role, hasRdAccess, onClose }: VaultSchemaModalProps) {
  const isOwner = role === 'owner';
  const canAdmin = role === 'owner' || role === 'partner';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const productLeaves = (includeRdChildren = false): TreeLeaf[] =>
    ENGINEERING_SECTIONS.map((sec) => {
      const subItems = includeRdChildren
        ? RD_IMPROVEMENTS.filter((imp) => imp.productSection === sec.id).map((imp) => ({
            code: imp.code,
            title: imp.titleEs,
          }))
        : undefined;

      return {
        code: sec.code,
        title: sec.name,
        highlight: sec.id === 'stone' ? 'gold' : undefined,
        children: subItems && subItems.length > 0 ? subItems : undefined,
      };
    });

  const branches: TreeBranch[] = [
    {
      id: 'chat',
      title: 'Chat Multilingüe',
      desc: 'Canales de negociación, legal e ingeniería en tiempo real.',
      rimClass: 'vault-rim-sky',
      iconClass: 'text-sky-600 dark:text-sky-300',
      icon: MessageSquare,
      visible: true,
      leaves: [
        { title: 'Negociación' },
        { title: 'Legal' },
        { title: 'Ingeniería' },
      ],
    },
    {
      id: 'board',
      title: 'Cláusulas',
      desc: 'Cláusulas bilaterales con sello SHA-256.',
      rimClass: 'vault-rim-green',
      iconClass: 'text-emerald-600 dark:text-emerald-300',
      icon: ClipboardCheck,
      visible: true,
      leaves: [
        { code: '1', title: 'Patentes' },
        { code: '2', title: 'Royalties' },
        { code: '3', title: 'Dirección técnica y knowhow' },
        { code: '4', title: 'Ámbito, facultades y arbitraje' },
      ],
    },
    {
      id: 'negotiation',
      title: 'Negociación y Contrato',
      desc: 'Borradores, contrato dual ES/ZH y Dossier v2.1.',
      rimClass: 'vault-rim-gold-glow',
      iconClass: 'text-[#9E7823] dark:text-[#E8C674]',
      icon: FileText,
      visible: true,
      leaves: [
        { title: 'Borradores en Negociación' },
        { title: 'Contrato en Firme (Dual ES/ZH)' },
        ...(isOwner
          ? [
              {
                title: 'Dossier Estratégico de Negociación v2.1',
                highlight: 'gold' as const,
              },
            ]
          : []),
      ],
    },
    {
      id: 'legal',
      title: 'Legal y Propiedad Industrial',
      desc: 'Patentes, marcas y acuerdos NNN firmados por producto.',
      rimClass: 'vault-rim-white',
      iconClass: 'text-neutral-900 dark:text-white',
      icon: Scale,
      visible: true,
      leaves: [
        { code: '00', title: 'Marco General y Corporativo' },
        ...productLeaves(),
        { title: 'Registro Inmutable de Firmas NNN' },
      ],
    },
    {
      id: 'engineering',
      title: 'Producto (Ingeniería)',
      desc: 'CAD 3D y planos desde V1.0 hasta Full Bath.',
      rimClass: 'vault-rim-silver',
      iconClass: 'text-slate-600 dark:text-slate-300',
      icon: Wrench,
      visible: true,
      leaves: productLeaves(),
    },
    {
      id: 'rd',
      title: 'I+D (Futuro)',
      desc: 'Innovación pre-patente y Hub de Ideas.',
      rimClass: 'vault-rim-purple-glow',
      iconClass: 'text-purple-600 dark:text-purple-300',
      icon: Sparkles,
      visible: hasRdAccess,
      leaves: [
        ...productLeaves(true),
        {
          code: '12',
          title: 'Hub de Ideas',
          highlight: 'purple' as const,
        },
      ],
    },
  ].filter((b) => b.visible);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-schema-title"
    >
      <div
        className="apple-card w-full max-w-6xl max-h-[90vh] rounded-3xl flex flex-col overflow-hidden animate-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-black/6 dark:bg-white/10 flex items-center justify-center shrink-0">
              <GitBranch className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="vault-schema-title"
                className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white truncate"
              >
                MAPA GENERAL · NNNiCLOM
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                Vista visual de todas las ramas desplegadas (solo consulta)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar esquema"
            className="p-2 rounded-full hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Strictly Visual Expanded Tree Body (Titles Only, Non-Interactive) */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 select-none">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
            {branches.map((branch) => {
              const Icon = branch.icon;
              return (
                <section
                  key={branch.id}
                  className={`apple-card ${branch.rimClass} rounded-2xl p-4 space-y-3 cursor-default`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 shrink-0 ${branch.iconClass}`} />
                      <h3 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
                        {branch.title}
                      </h3>
                    </div>
                    {branch.desc && (
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed pl-6">
                        {branch.desc}
                      </p>
                    )}
                  </div>

                  <ul className="pl-2 ml-2 border-l border-black/12 dark:border-white/15 space-y-1">
                    {branch.leaves.map((leaf) => {
                      const tone =
                        leaf.highlight === 'gold'
                          ? 'text-[#8F6A19] dark:text-[#E8C674] font-semibold'
                          : leaf.highlight === 'purple'
                            ? 'text-purple-700 dark:text-purple-300 font-semibold'
                            : 'text-neutral-700 dark:text-neutral-200';

                      return (
                        <li key={`${branch.id}-${leaf.code ?? ''}-${leaf.title}`}>
                          <div className={`flex items-baseline gap-2 py-0.5 px-2 text-xs ${tone}`}>
                            {leaf.code && (
                              <span className="font-mono tabular-nums text-[11px] opacity-75 shrink-0">
                                {leaf.code}
                              </span>
                            )}
                            <span className="leading-snug">{leaf.title}</span>
                          </div>

                          {leaf.children && leaf.children.length > 0 && (
                            <ul className="pl-3 ml-3 mt-0.5 border-l border-black/10 dark:border-white/12 space-y-0.5">
                              {leaf.children.map((child) => (
                                <li key={`${leaf.title}-${child.title}`}>
                                  <div className="flex items-baseline gap-2 py-0.5 px-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                                    {child.code && (
                                      <span className="font-mono tabular-nums shrink-0">
                                        {child.code}
                                      </span>
                                    )}
                                    <span className="leading-snug">{child.title}</span>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>

          {/* Governance & Compliance Visual Footer Row (Non-Interactive) */}
          <div className="pt-3 border-t border-black/8 dark:border-white/10 flex flex-wrap items-center gap-3 text-xs cursor-default">
            <span className="font-semibold text-neutral-500 dark:text-neutral-400">
              Gobernanza:
            </span>
            <span className="inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Acuerdo NNN</span>
            </span>
            {canAdmin && (
              <>
                <span className="text-neutral-400" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-medium">
                  <Users className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-300" />
                  <span>Administración y Accesos</span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
