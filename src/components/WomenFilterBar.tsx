import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, RotateCcw, Search, Star, X } from 'lucide-react';
import {
  ROPA_DE_MUJER_FILTER_GROUPS,
  ROPA_DE_MUJER_REVIEW_OPTIONS,
} from '../data/adminSeed';
import { RopaDeMujerFilterKey, RopaDeMujerFilters } from '../types/store';
import { normalizeCategoryKey } from '../services/adminFirestore';

interface WomenFilterBarProps {
  filters: RopaDeMujerFilters;
  resultCount: number;
  onChange: (next: RopaDeMujerFilters) => void;
  onReset: () => void;
}

type OpenFilterId = RopaDeMujerFilterKey | 'reviews' | null;

export const WomenFilterBar: React.FC<WomenFilterBarProps> = ({
  filters,
  resultCount,
  onChange,
  onReset,
}) => {
  const [openFilter, setOpenFilter] = useState<OpenFilterId>(null);
  const [optionSearch, setOptionSearch] = useState('');

  const activeCount = useMemo(() => {
    let count = 0;
    for (const group of ROPA_DE_MUJER_FILTER_GROUPS) {
      if (filters[group.key]) count += 1;
    }
    if (filters.minRating) count += 1;
    return count;
  }, [filters]);

  const activeGroup = useMemo(
    () => ROPA_DE_MUJER_FILTER_GROUPS.find((g) => g.key === openFilter) || null,
    [openFilter]
  );

  const visibleOptions = useMemo(() => {
    if (!activeGroup) return [];
    const q = normalizeCategoryKey(optionSearch);
    if (!q) return activeGroup.options;
    return activeGroup.options.filter((opt) => normalizeCategoryKey(opt).includes(q));
  }, [activeGroup, optionSearch]);

  const toggleFilterPanel = (id: OpenFilterId) => {
    setOptionSearch('');
    setOpenFilter((prev) => (prev === id ? null : id));
  };

  const handleSelectAttr = (key: RopaDeMujerFilterKey, value: string) => {
    const current = filters[key];
    onChange({
      ...filters,
      [key]: current === value ? undefined : value,
    });
    setOpenFilter(null);
    setOptionSearch('');
  };

  const handleSelectReview = (minRating: number) => {
    onChange({
      ...filters,
      minRating: filters.minRating === minRating ? undefined : minRating,
    });
    setOpenFilter(null);
  };

  const activeReviewLabel = filters.minRating
    ? ROPA_DE_MUJER_REVIEW_OPTIONS.find((r) => r.minRating === filters.minRating)?.label
    : undefined;

  return (
    <div className="mt-3 border border-zinc-200 bg-white">
      {/* Top Row: Counter & Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-3.5 py-2.5 sm:px-4">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold uppercase tracking-wider text-zinc-800">
            Filtros
          </span>
          {activeCount > 0 && (
            <span className="bg-black px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
              {activeCount}
            </span>
          )}
          <span className="text-zinc-300">|</span>
          <span className="font-medium text-zinc-600 tabular-nums">
            {resultCount} {resultCount === 1 ? 'resultado' : 'resultados'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setOpenFilter(null);
            setOptionSearch('');
            onReset();
          }}
          disabled={activeCount === 0}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold transition-colors ${
            activeCount > 0
              ? 'text-zinc-900 hover:bg-zinc-100'
              : 'cursor-not-allowed text-zinc-300'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restablecer
        </button>
      </div>

      {/* Horizontal Scrollable Dropdown Buttons (Temu-style) */}
      <div className="scrollbar-none flex items-center gap-2 overflow-x-auto px-3.5 py-2.5 sm:flex-wrap sm:px-4">
        {ROPA_DE_MUJER_FILTER_GROUPS.map((group) => {
          const selectedVal = filters[group.key];
          const isOpen = openFilter === group.key;
          return (
            <button
              key={group.key}
              type="button"
              onClick={() => toggleFilterPanel(group.key)}
              aria-expanded={isOpen}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedVal
                  ? 'border-black bg-black font-semibold text-white'
                  : isOpen
                  ? 'border-black bg-zinc-100 text-black'
                  : 'border-zinc-300 bg-zinc-50 text-zinc-800 hover:border-black hover:bg-white'
              }`}
            >
              <span>{selectedVal ? `${group.label}: ${selectedVal}` : group.label}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          );
        })}

        {/* Customer Reviews Dropdown Button */}
        <button
          type="button"
          onClick={() => toggleFilterPanel('reviews')}
          aria-expanded={openFilter === 'reviews'}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
            activeReviewLabel
              ? 'border-black bg-black font-semibold text-white'
              : openFilter === 'reviews'
              ? 'border-black bg-zinc-100 text-black'
              : 'border-zinc-300 bg-zinc-50 text-zinc-800 hover:border-black hover:bg-white'
          }`}
        >
          <Star className="h-3.5 w-3.5 shrink-0" />
          <span>{activeReviewLabel || 'Reseñas de clientes'}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform ${
              openFilter === 'reviews' ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Expandable Option Panel (Zero clipping on mobile or desktop) */}
      {openFilter && (
        <div className="border-t border-zinc-200 bg-zinc-50 px-3.5 py-3 sm:px-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-zinc-900">
              {openFilter === 'reviews' ? 'Reseñas de clientes' : activeGroup?.label}
            </span>
            <div className="flex items-center gap-2">
              {openFilter !== 'reviews' && activeGroup && filters[activeGroup.key] && (
                <button
                  type="button"
                  onClick={() => {
                    onChange({ ...filters, [activeGroup.key]: undefined });
                  }}
                  className="text-[11px] font-bold text-zinc-600 hover:text-black hover:underline"
                >
                  Quitar filtro
                </button>
              )}
              {openFilter === 'reviews' && filters.minRating && (
                <button
                  type="button"
                  onClick={() => onChange({ ...filters, minRating: undefined })}
                  className="text-[11px] font-bold text-zinc-600 hover:text-black hover:underline"
                >
                  Quitar filtro
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpenFilter(null);
                  setOptionSearch('');
                }}
                aria-label="Cerrar panel de filtro"
                className="p-0.5 text-zinc-500 hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {activeGroup && activeGroup.options.length > 6 && (
            <div className="relative mb-2.5 max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="search"
                value={optionSearch}
                onChange={(e) => setOptionSearch(e.target.value)}
                placeholder={`Buscar en ${activeGroup.label.toLowerCase()}...`}
                className="h-8 w-full border border-zinc-300 bg-white pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-black focus:outline-none"
              />
              {optionSearch && (
                <button
                  type="button"
                  onClick={() => setOptionSearch('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-2 text-zinc-400 hover:text-black"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {openFilter === 'reviews' ? (
            <div className="flex flex-wrap gap-2">
              {ROPA_DE_MUJER_REVIEW_OPTIONS.map((opt) => {
                const selected = filters.minRating === opt.minRating;
                return (
                  <button
                    key={opt.minRating}
                    type="button"
                    onClick={() => handleSelectReview(opt.minRating)}
                    className={`inline-flex h-8 items-center gap-1.5 border px-3 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-black bg-black font-bold text-white'
                        : 'border-zinc-300 bg-white text-zinc-800 hover:border-black'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${selected ? 'fill-white' : 'fill-amber-400 text-amber-400'}`} />
                    <span>{opt.label}</span>
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex max-h-52 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {visibleOptions.map((opt) => {
                const selected = activeGroup ? filters[activeGroup.key] === opt : false;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => activeGroup && handleSelectAttr(activeGroup.key, opt)}
                    className={`inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-black bg-black font-bold text-white'
                        : 'border-zinc-300 bg-white font-medium text-zinc-700 hover:border-black'
                    }`}
                  >
                    <span>{opt}</span>
                    {selected && <Check className="h-3 w-3 shrink-0" />}
                  </button>
                );
              })}
              {visibleOptions.length === 0 && (
                <p className="py-1 text-xs text-zinc-500">
                  Sin opciones que coincidan con &quot;{optionSearch}&quot;.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
