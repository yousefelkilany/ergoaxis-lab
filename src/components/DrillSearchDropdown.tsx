import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import type { DrillId } from '../types/ergo';
import {
  DRILL_CATALOG,
  getMatchingDrillWords,
  matchesDrillSearch,
} from '../utils/storage';
import { DrillIcon } from './DrillIcon';

interface DrillSearchDropdownProps {
  supportedDrills: DrillId[];
  activeDrillId?: DrillId;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  compact?: boolean;
  onSelectDrill: (drillId: DrillId) => void;
  onQueryChange?: (query: string) => void;
}

type DropdownItem =
  | { kind: 'word'; word: string; matchCount: number }
  | { kind: 'drill'; drillId: DrillId };

function renderHighlighted(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--ea-accent-soft)] text-[var(--ea-accent)] rounded px-0.5 font-semibold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export const DrillSearchDropdown: React.FC<DrillSearchDropdownProps> = ({
  supportedDrills,
  activeDrillId,
  placeholder = 'Search drills or focus (precision, speed...)',
  ariaLabel = 'Search drills by name or primary training focus',
  disabled = false,
  compact = false,
  onSelectDrill,
  onQueryChange,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const matchingWords = useMemo(
    () => getMatchingDrillWords(supportedDrills, query, 5),
    [supportedDrills, query]
  );

  const matchingDrills = useMemo(
    () => supportedDrills.filter((id) => matchesDrillSearch(id, query)),
    [supportedDrills, query]
  );

  const items: DropdownItem[] = useMemo(() => {
    const out: DropdownItem[] = [];
    if (query.trim().length > 0) {
      matchingWords.forEach((w) =>
        out.push({ kind: 'word', word: w.word, matchCount: w.matchCount })
      );
    }
    matchingDrills.forEach((drillId) => out.push({ kind: 'drill', drillId }));
    return out;
  }, [query, matchingWords, matchingDrills]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  const updateQuery = (next: string) => {
    setQuery(next);
    onQueryChange?.(next);
  };

  const handleActivateItem = (item: DropdownItem) => {
    if (item.kind === 'word') {
      updateQuery(item.word);
      setOpen(true);
    } else {
      onSelectDrill(item.drillId);
      setOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = items[highlightedIdx] ?? items[0];
      if (target) handleActivateItem(target);
    }
  };

  const showDropdown = open && (query.trim().length > 0 || !compact);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search
          className={`text-[var(--ea-text-muted)] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
            compact ? 'w-3.5 h-3.5 left-2.5' : 'w-3.5 h-3.5 left-3'
          }`}
          aria-hidden="true"
        />
        <input
          type="text"
          role="combobox"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          disabled={disabled}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            updateQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full rounded-lg border border-[var(--ea-border)] text-[var(--ea-text)] placeholder:text-[var(--ea-text-muted)] focus:outline-none focus:border-[var(--ea-accent)] disabled:opacity-60 ${
            compact
              ? 'h-7 pl-7 pr-7 text-[11px] bg-[var(--ea-surface-alt)]'
              : 'h-9 pl-8 pr-8 text-xs bg-[var(--ea-surface)]'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              updateQuery('');
              setOpen(false);
            }}
            aria-label="Clear drill search"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[var(--ea-text-muted)] hover:text-[var(--ea-text)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Matching training words and drills"
          className="absolute left-0 right-0 top-full mt-1 z-50 bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-lg shadow-xl max-h-60 overflow-y-auto py-1"
        >
          {items.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[var(--ea-text-muted)] flex items-center justify-between gap-2">
              <span className="truncate">No matches for &ldquo;{query}&rdquo;</span>
              <button
                type="button"
                onClick={() => updateQuery('')}
                className="text-[var(--ea-accent)] font-medium hover:underline shrink-0 cursor-pointer"
              >
                Clear
              </button>
            </div>
          ) : (
            <>
              {query.trim().length > 0 && matchingWords.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--ea-text-muted)]">
                    Matching Focus Words
                  </div>
                  {matchingWords.map((w, idx) => {
                    const isHighlighted = idx === highlightedIdx;
                    return (
                      <button
                        key={`word_${w.word}`}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() =>
                          handleActivateItem({
                            kind: 'word',
                            word: w.word,
                            matchCount: w.matchCount,
                          })
                        }
                        className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isHighlighted
                            ? 'bg-[var(--ea-accent-soft)] text-[var(--ea-text)]'
                            : 'text-[var(--ea-text-secondary)] hover:bg-[var(--ea-surface-alt)]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                          <Search className="w-3 h-3 text-[var(--ea-accent)] shrink-0" />
                          <span className="truncate">
                            {renderHighlighted(w.word, query)}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-[var(--ea-text-muted)] shrink-0">
                          {w.matchCount} {w.matchCount === 1 ? 'drill' : 'drills'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--ea-text-muted)] border-t border-[var(--ea-border-subtle)] first:border-t-0">
                  {query.trim().length > 0 ? 'Matching Drills' : 'All Supported Drills'}
                </div>
                {matchingDrills.map((id, dIdx) => {
                  const itemIndex =
                    (query.trim().length > 0 ? matchingWords.length : 0) + dIdx;
                  const isHighlighted = itemIndex === highlightedIdx;
                  const meta = DRILL_CATALOG[id];
                  const isActive = activeDrillId === id;
                  const matchedFocus = meta.focusKeywords.find((kw) =>
                    kw.includes(query.trim().toLowerCase())
                  );

                  return (
                    <button
                      key={id}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted || isActive}
                      onMouseEnter={() => setHighlightedIdx(itemIndex)}
                      onClick={() => handleActivateItem({ kind: 'drill', drillId: id })}
                      className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-[var(--ea-accent-soft)] text-[var(--ea-text)]'
                          : isActive
                          ? 'bg-[var(--ea-surface-alt)] text-[var(--ea-text)]'
                          : 'text-[var(--ea-text-secondary)] hover:bg-[var(--ea-surface-alt)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <DrillIcon
                          drillId={id}
                          className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-[var(--ea-text)] truncate">
                            {renderHighlighted(
                              compact ? meta.shortName : meta.name,
                              query
                            )}
                          </span>
                          <span className="block text-[10px] text-[var(--ea-text-muted)] truncate">
                            {renderHighlighted(meta.biomechanicalFocus, query)}
                            {matchedFocus && query.trim()
                              ? ` · ${matchedFocus}`
                              : ''}
                          </span>
                        </span>
                      </span>
                      <CornerDownLeft className="w-3 h-3 text-[var(--ea-text-muted)] shrink-0 opacity-70" />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
