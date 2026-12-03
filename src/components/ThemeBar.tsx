import React, { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, SlidersHorizontal, Sun, X } from 'lucide-react';
import {
  DARK_PALETTE_OPTIONS,
  LIGHT_TOKENS,
  DARK_PALETTES,
  type DarkPaletteId,
  type ThemeMode,
} from '../utils/theme';

interface ThemeBarProps {
  mode: ThemeMode;
  darkPalette: DarkPaletteId;
  isDarkActive: boolean;
  onChangeMode: (mode: ThemeMode) => void;
  onSelectDarkPalette: (palette: DarkPaletteId) => void;
  leftContent?: React.ReactNode;
}

const MODE_OPTIONS: {
  id: ThemeMode;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
];

export const ThemeBar: React.FC<ThemeBarProps> = ({
  mode,
  darkPalette,
  isDarkActive,
  onChangeMode,
  onSelectDarkPalette,
  leftContent,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activePaletteMeta = DARK_PALETTE_OPTIONS.find(
    (opt) => opt.id === darkPalette
  );
  const currentSwatches = isDarkActive
    ? DARK_PALETTES[darkPalette].swatchColors
    : LIGHT_TOKENS.swatchColors;
  const currentSummary = !isDarkActive
    ? mode === 'system'
      ? 'System · Light'
      : 'Light'
    : `${mode === 'system' ? 'System · ' : ''}${activePaletteMeta?.label ?? 'Dark'}`;

  return (
    <div className="flex items-center justify-between gap-2 min-w-0">
      <div className="min-w-0 flex-1">{leftContent}</div>
      <div ref={containerRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={`Theme configuration: ${currentSummary}`}
          className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)] ${
            open
              ? 'bg-[var(--ea-accent-soft)] text-[var(--ea-text)] border-[var(--ea-accent)]'
              : 'bg-[var(--ea-surface)] text-[var(--ea-text-secondary)] border-[var(--ea-border)] hover:text-[var(--ea-text)]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Theme</span>
          <span className="hidden sm:inline text-[var(--ea-text-muted)]" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center -space-x-1" aria-hidden="true">
            {currentSwatches.map((hex, idx) => (
              <span
                key={idx}
                className="w-2.5 h-2.5 rounded-full border border-[var(--ea-border)]"
                style={{ backgroundColor: hex }}
              />
            ))}
          </span>
          <span className="hidden md:inline text-[var(--ea-text)]">{currentSummary}</span>
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Theme configuration"
            className="absolute right-0 top-full mt-2 z-50 w-[300px] sm:w-[360px] max-w-[calc(100vw-1.5rem)] bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-4 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--ea-text)]">
                  Theme Configuration
                </h2>
                <p className="text-xs text-[var(--ea-text-muted)]">
                  Saved automatically in this browser
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close theme configuration"
                className="p-1.5 rounded-md text-[var(--ea-text-muted)] hover:text-[var(--ea-text)] hover:bg-[var(--ea-surface-alt)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Segmented Control */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--ea-text-secondary)]">
                Color Mode
              </span>
              <div
                role="group"
                aria-label="Theme mode"
                className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border-subtle)]"
              >
                {MODE_OPTIONS.map(({ id, label, Icon }) => {
                  const active = mode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeMode(id)}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[var(--ea-surface)] text-[var(--ea-text)] border border-[var(--ea-border)]'
                          : 'text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)] border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dark Palettes List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--ea-text-secondary)]">
                  Dark Palettes
                </span>
                {!isDarkActive && (
                  <span className="text-[11px] text-[var(--ea-text-muted)]">
                    Selecting enables Dark mode
                  </span>
                )}
              </div>

              <div
                role="group"
                aria-label="Dark mode color palette"
                className="space-y-1.5"
              >
                {DARK_PALETTE_OPTIONS.map((opt) => {
                  const selected = isDarkActive && darkPalette === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectDarkPalette(opt.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        selected
                          ? 'bg-[var(--ea-accent-soft)] text-[var(--ea-text)] border-[var(--ea-accent)]'
                          : 'bg-[var(--ea-surface-alt)] text-[var(--ea-text-secondary)] border-[var(--ea-border)] hover:text-[var(--ea-text)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="inline-flex items-center -space-x-1 shrink-0"
                          aria-hidden="true"
                        >
                          {opt.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="w-3 h-3 rounded-full border border-black/25"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold text-[var(--ea-text)] truncate">
                            {opt.label}
                          </span>
                          <span className="block text-[11px] text-[var(--ea-text-muted)] truncate">
                            {opt.description}
                          </span>
                        </div>
                      </div>

                      {selected && (
                        <Check className="w-4 h-4 text-[var(--ea-accent)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
