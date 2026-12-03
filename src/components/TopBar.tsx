import React from 'react';
import { Activity, Compass, Crosshair, TrendingUp } from 'lucide-react';
import type { AppView } from '../types/ergo';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onStartDailyCircuit: () => void;
  circuitActive: boolean;
  hideMobileTabBar?: boolean;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  mobileLabel: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'workout', label: 'Daily Workout', mobileLabel: 'Workout', Icon: Activity },
  { id: 'studio', label: 'Drill Studio', mobileLabel: 'Studio', Icon: Crosshair },
  { id: 'biomechanics', label: 'Biomechanics', mobileLabel: 'Mechanics', Icon: Compass },
  { id: 'progress', label: 'Progress Log', mobileLabel: 'Progress', Icon: TrendingUp },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  onStartDailyCircuit,
  circuitActive,
  hideMobileTabBar = false,
}) => {
  return (
    <>
      <header className="bg-[var(--ea-surface)] border-b border-[var(--ea-border)] sticky top-0 z-30 transition-colors">
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-3 md:gap-6 lg:gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('workout')}
            className="text-base sm:text-lg font-bold tracking-tight text-[var(--ea-text)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)] rounded"
          >
            ErgoAxis Lab
          </button>

          {/* Zone 2: Desktop/Tablet single-line text nav links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-5 lg:gap-6"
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
              className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)] focus-visible:ring-offset-2"
            >
              {circuitActive ? (
                <span>
                  <span className="sm:hidden">Resume</span>
                  <span className="hidden sm:inline">Resume Circuit</span>
                </span>
              ) : (
                <span>
                  <span className="sm:hidden">Daily Circuit</span>
                  <span className="hidden sm:inline">Start Daily Circuit</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Small-Screen Bottom Navigation Bar */}
      {!hideMobileTabBar && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--ea-surface)]/95 backdrop-blur-md border-t border-[var(--ea-border)] grid grid-cols-4 h-14 px-1"
        >
          {NAV_ITEMS.map(({ id, mobileLabel, Icon }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[var(--ea-accent)] font-semibold'
                    : 'text-[var(--ea-text-muted)] hover:text-[var(--ea-text)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] leading-none tracking-tight">
                  {mobileLabel}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
};
