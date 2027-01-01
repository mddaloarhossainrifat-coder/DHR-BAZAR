import React, { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { matchesBdLocationQuery } from '../data/bangladeshLocations';

export interface SearchableLocationOption {
  value: string;
  labelEn: string;
  labelBn: string;
  badge?: string;
  extraSearchText?: string;
  muted?: boolean;
}

interface SearchableLocationSelectProps {
  id?: string;
  value: string;
  options: SearchableLocationOption[];
  onChange: (value: string) => void;
  onFocus?: () => void;
  placeholder: string;
  searchPlaceholder?: string;
  emptyText?: string;
  lang: 'en' | 'bn';
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
  loading?: boolean;
  error?: boolean;
}

export const SearchableLocationSelect = forwardRef<HTMLButtonElement, SearchableLocationSelectProps>(
  (
    {
      id,
      value,
      options,
      onChange,
      onFocus,
      placeholder,
      searchPlaceholder,
      emptyText,
      lang,
      disabled = false,
      allowClear = false,
      className = '',
      loading = false,
      error = false,
    },
    ref
  ) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const selectedOption = useMemo(
      () => options.find((opt) => opt.value === value) || null,
      [options, value]
    );

    const filteredOptions = useMemo(() => {
      if (!query.trim()) return options;
      return options.filter((opt) =>
        matchesBdLocationQuery(
          {
            nameEn: opt.labelEn,
            nameBn: opt.labelBn,
            extra: [opt.badge, opt.extraSearchText].filter(Boolean).join(' '),
          },
          query
        )
      );
    }, [options, query]);

    useEffect(() => {
      if (!open) return;
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 15);
      const handleOutside = (e: MouseEvent | TouchEvent) => {
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
          setOpen(false);
          setQuery('');
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setOpen(false);
          setQuery('');
        }
      };
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('touchstart', handleOutside);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        window.clearTimeout(timer);
        document.removeEventListener('mousedown', handleOutside);
        document.removeEventListener('touchstart', handleOutside);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [open]);

    const formatDisplay = (opt: SearchableLocationOption) => {
      if (lang === 'bn') {
        return opt.labelBn && opt.labelBn !== opt.labelEn
          ? `${opt.labelBn} (${opt.labelEn})`
          : opt.labelEn;
      }
      return opt.labelEn;
    };

    const handleSelect = (nextValue: string) => {
      onChange(nextValue);
      setOpen(false);
      setQuery('');
    };

    return (
      <div ref={containerRef} className={`relative ${className}`}>
        <button
          id={id}
          ref={ref}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onFocus={onFocus}
          onClick={() => {
            if (disabled) return;
            setOpen((prev) => !prev);
            if (!open) setQuery('');
          }}
          className={`w-full h-11 px-3.5 rounded-xl text-sm flex items-center justify-between gap-2 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            error
              ? 'bg-red-50/50 border-2 border-red-400 text-red-900'
              : open
              ? 'bg-[var(--dhr-canvas)] border border-[var(--dhr-accent)] ring-1 ring-[var(--dhr-accent)]/20'
              : 'bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)]/60'
          }`}
        >
          <span
            className={`min-w-0 flex-1 truncate flex items-center gap-2 ${
              selectedOption ? 'text-[var(--dhr-ink)]' : 'text-[var(--dhr-muted)]'
            }`}
          >
            <span className="truncate">
              {loading
                ? lang === 'bn'
                  ? 'লোড হচ্ছে...'
                  : 'Loading...'
                : selectedOption
                ? formatDisplay(selectedOption)
                : placeholder}
            </span>
            {selectedOption?.badge && (
              <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-[var(--dhr-muted)]">
                {selectedOption.badge}
              </span>
            )}
          </span>
          <span className="flex items-center gap-1 shrink-0">
            {allowClear && value && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                aria-label={lang === 'bn' ? 'মুছুন' : 'Clear selection'}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                  setQuery('');
                }}
                className="p-0.5 rounded hover:bg-[var(--dhr-surface)] text-[var(--dhr-muted)]"
              >
                <X className="w-3.5 h-3.5" />
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 text-[var(--dhr-muted)] transition-transform ${
                open ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {open && (
          <div
            role="listbox"
            className="absolute z-40 left-0 right-0 mt-1.5 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] shadow-xl overflow-hidden"
          >
            <div className="p-2 border-b border-[var(--dhr-border)] bg-[var(--dhr-surface)]/50 flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--dhr-muted)] shrink-0 ml-1" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredOptions.length === 1) {
                      handleSelect(filteredOptions[0].value);
                    }
                  }
                }}
                placeholder={
                  searchPlaceholder ||
                  (lang === 'bn' ? 'বাংলা বা ইংরেজিতে খুঁজুন...' : 'Search in English or Bangla...')
                }
                className="w-full h-8 bg-transparent text-xs focus:outline-none text-[var(--dhr-ink)] placeholder:text-[var(--dhr-muted)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-1 text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-60 overflow-y-auto py-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[var(--dhr-muted)]">
                  {emptyText || (lang === 'bn' ? 'কোনো ফলাফল পাওয়া যায়নি' : 'No matching location found')}
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--dhr-accent)]/10 text-[var(--dhr-accent)] font-semibold'
                          : opt.muted
                          ? 'text-[var(--dhr-accent)] hover:bg-[var(--dhr-surface)] border-t border-[var(--dhr-border)] mt-1 pt-2.5'
                          : 'text-[var(--dhr-ink)] hover:bg-[var(--dhr-surface)]'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{formatDisplay(opt)}</span>
                        {lang === 'en' && opt.labelBn && opt.labelBn !== opt.labelEn && (
                          <span className="block text-[10px] text-[var(--dhr-muted)] truncate">
                            {opt.labelBn}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-[var(--dhr-muted)]">
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);

SearchableLocationSelect.displayName = 'SearchableLocationSelect';
