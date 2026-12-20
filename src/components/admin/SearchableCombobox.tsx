import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';

interface SearchableComboboxProps {
  value: string;
  options: string[];
  secondaryOptions?: string[];
  primaryLabel?: string;
  secondaryLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  createBusy?: boolean;
  onChange: (value: string) => void;
  onCreate?: (label: string) => Promise<void>;
}

function normalizeText(str: string): string {
  return (str || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const SearchableCombobox: React.FC<SearchableComboboxProps> = ({
  value,
  options,
  secondaryOptions = [],
  primaryLabel,
  secondaryLabel,
  placeholder = 'Seleccionar...',
  searchPlaceholder = 'Buscar...',
  emptyLabel = 'Sin resultados',
  createBusy = false,
  onChange,
  onCreate,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const normQuery = normalizeText(query);

  const filteredPrimary = useMemo(() => {
    if (!normQuery) return options;
    return options.filter((opt) => normalizeText(opt).includes(normQuery));
  }, [options, normQuery]);

  const filteredSecondary = useMemo(() => {
    if (!normQuery) return secondaryOptions;
    return secondaryOptions.filter((opt) => normalizeText(opt).includes(normQuery));
  }, [secondaryOptions, normQuery]);

  const exactMatchExists = useMemo(() => {
    if (!normQuery) return true;
    const all = [...options, ...secondaryOptions];
    return all.some((opt) => normalizeText(opt) === normQuery);
  }, [options, secondaryOptions, normQuery]);

  const canCreate = Boolean(onCreate && query.trim().length > 0 && !exactMatchExists);

  const handleSelect = (selected: string) => {
    onChange(selected);
    setOpen(false);
    setQuery('');
  };

  const handleCreate = async () => {
    if (!onCreate || !query.trim() || createBusy) return;
    const label = query.trim();
    await onCreate(label);
    setOpen(false);
    setQuery('');
  };

  const displayText = value || placeholder;
  const hasValue = Boolean(value);

  return (
    <div ref={containerRef} className="relative mt-1.5">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            if (!prev) setQuery('');
            return !prev;
          });
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-xs font-medium transition-colors focus:outline-none ${
          open
            ? 'border-[#111318] ring-1 ring-[#111318]/10'
            : 'border-[#E5E7EB] hover:border-[#D1D5DB]'
        }`}
      >
        <span className={`truncate ${hasValue ? 'text-[#111318]' : 'text-[#9CA3AF]'}`}>
          {displayText}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#6B7280] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-xl"
        >
          {/* Integrated Search Bar */}
          <div className="border-b border-[#F3F4F6] p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#9CA3AF]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const totalMatches = filteredPrimary.length + filteredSecondary.length;
                    if (totalMatches === 1) {
                      handleSelect(filteredPrimary[0] ?? filteredSecondary[0]);
                    } else if (canCreate) {
                      void handleCreate();
                    }
                  }
                }}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] pl-8 pr-8 text-xs text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#111318] focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-2 rounded-md p-0.5 text-[#9CA3AF] hover:bg-[#E5E7EB] hover:text-[#111318]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Filtered Options List */}
          <div className="max-h-56 overflow-y-auto overscroll-contain p-1.5">
            {filteredPrimary.length > 0 && (
              <div>
                {primaryLabel && (
                  <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
                    {primaryLabel}
                  </p>
                )}
                {filteredPrimary.map((opt) => {
                  const selected = normalizeText(opt) === normalizeText(value);
                  return (
                    <button
                      key={`p-${opt}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => handleSelect(opt)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-[#111318] font-semibold text-white'
                          : 'font-medium text-[#111318] hover:bg-[#F4F5F7]'
                      }`}
                    >
                      <span className="truncate">{opt}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredSecondary.length > 0 && (
              <div className={filteredPrimary.length > 0 ? 'mt-1.5 border-t border-[#F3F4F6] pt-1.5' : ''}>
                {secondaryLabel && (
                  <p className="px-2.5 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
                    {secondaryLabel}
                  </p>
                )}
                {filteredSecondary.map((opt) => {
                  const selected = normalizeText(opt) === normalizeText(value);
                  return (
                    <button
                      key={`s-${opt}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => handleSelect(opt)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-[#111318] font-semibold text-white'
                          : 'font-medium text-[#4B5563] hover:bg-[#F4F5F7]'
                      }`}
                    >
                      <span className="truncate">{opt}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredPrimary.length === 0 && filteredSecondary.length === 0 && !canCreate && (
              <p className="px-3 py-4 text-center text-xs text-[#9CA3AF]">{emptyLabel}</p>
            )}

            {canCreate && (
              <button
                type="button"
                disabled={createBusy}
                onClick={handleCreate}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] disabled:opacity-60 ${
                  filteredPrimary.length > 0 || filteredSecondary.length > 0
                    ? 'mt-1.5 border-t border-[#F3F4F6] pt-2.5'
                    : ''
                }`}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {createBusy ? 'Agregando...' : `Agregar "${query.trim()}"`}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
