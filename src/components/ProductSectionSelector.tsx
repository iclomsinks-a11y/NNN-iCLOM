'use client';

import React, { useMemo, useState } from 'react';
import {
  ENGINEERING_FAMILIES,
  pickText,
  type EngineeringFamilyId,
  type LocalizedText,
} from '@/data/engineeringSections';
import type { ProductSectionItem } from '@/data/vaultProductSections';
import type { LangCode } from '@/types/database';

type FilterKey = EngineeringFamilyId | 'general' | 'ideas';

interface ProductSectionSelectorProps<TId extends string> {
  items: ProductSectionItem<TId>[];
  selectedId: TId;
  onSelect: (id: TId) => void;
  lang: LangCode;
  countsBySection?: Partial<Record<TId, number>>;
  extraFamilyFilter?: {
    id: 'general' | 'ideas';
    label: LocalizedText;
  };
  heading: string;
  subheading: string;
}

export function ProductSectionSelector<TId extends string>({
  items,
  selectedId,
  onSelect,
  lang,
  countsBySection,
  extraFamilyFilter,
  heading,
  subheading,
}: ProductSectionSelectorProps<TId>) {
  const [familyFilter, setFamilyFilter] = useState<FilterKey>('all');

  const filters = useMemo(() => {
    const base: Array<{ id: FilterKey; label: LocalizedText }> = [...ENGINEERING_FAMILIES];
    if (extraFamilyFilter) {
      if (extraFamilyFilter.id === 'general') {
        base.splice(1, 0, extraFamilyFilter);
      } else {
        base.push(extraFamilyFilter);
      }
    }
    return base;
  }, [extraFamilyFilter]);

  const visibleItems = useMemo(() => {
    if (familyFilter === 'all') return items;
    return items.filter((item) => item.family === familyFilter);
  }, [items, familyFilter]);

  return (
    <section className="space-y-3.5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
            {heading}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{subheading}</p>
        </div>

        {/* Segmented family filter */}
        <div
          role="tablist"
          aria-label={heading}
          className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-black/5 dark:bg-white/8 self-start md:self-auto"
        >
          {filters.map((f) => {
            const active = familyFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFamilyFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-[#242427] text-neutral-950 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {pickText(f.label, lang)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact single-elevation product index grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
        {visibleItems.map((item) => {
          const isSelected = item.id === selectedId;
          const count = countsBySection?.[item.id] ?? 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-pressed={isSelected}
              className={`group text-left rounded-2xl px-3.5 py-3 border transition-all cursor-pointer flex flex-col justify-between min-h-[82px] ${
                isSelected
                  ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white'
                  : 'bg-white/80 dark:bg-[#1c1c1f]/80 border-black/8 dark:border-white/10 text-neutral-900 dark:text-neutral-100 hover:border-black/25 dark:hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span
                  className={`font-mono tabular-nums text-[11px] font-semibold ${
                    isSelected
                      ? 'text-neutral-300 dark:text-neutral-600'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {item.code}
                </span>
                <span
                  className={`font-mono tabular-nums text-[10px] ${
                    isSelected
                      ? 'text-neutral-300 dark:text-neutral-600'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {count > 0 ? `${count} doc` : '—'}
                </span>
              </div>

              <div className="mt-2">
                <div className="text-xs font-semibold leading-snug truncate">{item.shortLabel}</div>
                <div
                  className={`text-[11px] leading-tight mt-0.5 truncate ${
                    isSelected
                      ? 'text-neutral-300 dark:text-neutral-600'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {pickText(item.subtitle, lang)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
