import React from 'react';
import type { AppView } from '../types/ergo';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onStartDailyCircuit: () => void;
  circuitActive: boolean;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'workout', label: 'Daily Workout' },
  { id: 'studio', label: 'Drill Studio' },
  { id: 'biomechanics', label: 'Biomechanics' },
  { id: 'progress', label: 'Progress Log' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  onStartDailyCircuit,
  circuitActive,
}) => {
  return (
    <header className="bg-[var(--ea-surface)] border-b border-[var(--ea-border)] sticky top-0 z-30 transition-colors">
      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('workout')}
          className="text-lg font-bold tracking-tight text-[var(--ea-text)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)] rounded"
        >
          ErgoAxis Lab
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="Primary Navigation"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)] ${
                  isActive
                    ? 'text-[var(--ea-text)] border-[var(--ea-accent)]'
                    : 'text-[var(--ea-text-secondary)] border-transparent hover:text-[var(--ea-text)] hover:border-[var(--ea-border)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartDailyCircuit}
            className="px-4 py-2 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)] focus-visible:ring-offset-2"
          >
            {circuitActive ? 'Resume Circuit' : 'Start Daily Circuit'}
          </button>
        </div>
      </div>
    </header>
  );
};
