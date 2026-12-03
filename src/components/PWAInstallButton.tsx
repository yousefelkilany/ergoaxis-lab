import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install ErgoAxis Lab for offline use"
        aria-label="Install ErgoAxis Lab app"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--ea-accent-border)] bg-[var(--ea-accent-soft)] text-[var(--ea-text)] hover:border-[var(--ea-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)]"
      >
        <Download className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0" />
        <span className="sm:hidden">Install</span>
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install ErgoAxis Lab on iPhone or iPad"
          aria-label="Install ErgoAxis Lab on iOS"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--ea-accent-border)] bg-[var(--ea-accent-soft)] text-[var(--ea-text)] hover:border-[var(--ea-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)]"
        >
          <Download className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0" />
          <span className="sm:hidden">Install</span>
          <span className="hidden sm:inline">Install App</span>
        </button>

        {showIOSGuide &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
              onClick={() => setShowIOSGuide(false)}
            >
              <div
                className="w-full max-w-sm rounded-xl border border-[var(--ea-border)] bg-[var(--ea-surface)] p-5 shadow-2xl text-[var(--ea-text)]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3
                      id="ios-install-title"
                      className="text-base font-semibold text-[var(--ea-text)]"
                    >
                      Install ErgoAxis Lab
                    </h3>
                    <p className="mt-1 text-xs text-[var(--ea-text-secondary)]">
                      Run offline drills directly from your Home Screen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label="Close install instructions"
                    className="p-1 rounded-lg text-[var(--ea-text-muted)] hover:text-[var(--ea-text)] hover:bg-[var(--ea-surface-alt)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <ol className="mt-4 space-y-3 text-xs text-[var(--ea-text-secondary)]">
                  <li className="flex items-center gap-2.5 rounded-lg border border-[var(--ea-border)] bg-[var(--ea-surface-alt)] p-2.5">
                    <Share className="w-4 h-4 text-[var(--ea-accent)] shrink-0" />
                    <span>
                      1. Tap the <strong className="text-[var(--ea-text)]">Share</strong> button in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5 rounded-lg border border-[var(--ea-border)] bg-[var(--ea-surface-alt)] p-2.5">
                    <PlusSquare className="w-4 h-4 text-[var(--ea-accent)] shrink-0" />
                    <span>
                      2. Scroll down and select{' '}
                      <strong className="text-[var(--ea-text)]">Add to Home Screen</strong>.
                    </span>
                  </li>
                </ol>

                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-4 w-full rounded-lg bg-[var(--ea-accent)] py-2 text-xs font-semibold text-[var(--ea-accent-fg)] hover:bg-[var(--ea-accent-hover)] transition-colors cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  return null;
};
