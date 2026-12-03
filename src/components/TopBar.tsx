import React, { useEffect, useState } from 'react';
import { Activity, Compass, Crosshair, Star, TrendingUp } from 'lucide-react';
import type { AppView } from '../types/ergo';
import {
  fetchGithubStars,
  formatStarCount,
  getGithubRepoUrl,
  resolveGithubRepo,
} from '../utils/github';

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
  const githubRepo = resolveGithubRepo();
  const githubUrl = getGithubRepoUrl(githubRepo);
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchGithubStars(githubRepo, controller.signal).then((count) => {
      if (!controller.signal.aborted) {
        setStars(count);
      }
    });
    return () => controller.abort();
  }, [githubRepo]);

  return (
    <>
      <header className="bg-[var(--ea-surface)] border-b border-[var(--ea-border)] sticky top-0 z-30 transition-colors">
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-2 md:gap-6 lg:gap-8">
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

          {/* Zone 3: GitHub Repository Star Link + Primary Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`View ${githubRepo} on GitHub`}
              aria-label={
                stars !== null
                  ? `Visit ${githubRepo} on GitHub (${stars.toLocaleString()} stars)`
                  : `Visit ${githubRepo} on GitHub`
              }
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--ea-border)] bg-[var(--ea-surface-alt)] text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)] hover:border-[var(--ea-accent-border)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0"
              >
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
              </svg>
              <span
                className="h-3 w-px bg-[var(--ea-border)]"
                aria-hidden="true"
              />
              <Star
                className="w-3 h-3 text-[var(--ea-warn)] fill-[var(--ea-warn)] shrink-0"
                aria-hidden="true"
              />
              <span className="font-mono tabular-nums text-[var(--ea-text)]">
                {stars !== null ? formatStarCount(stars) : 'Star'}
              </span>
            </a>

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
