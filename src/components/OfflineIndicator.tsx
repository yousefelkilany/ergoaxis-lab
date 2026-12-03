import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 md:bottom-4 left-3.5 sm:left-5 z-50 flex items-center gap-2 rounded-xl border border-[var(--ea-warn)] bg-[var(--ea-surface)] px-3 py-2 text-xs font-medium text-[var(--ea-text)] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[var(--ea-warn)] shrink-0" />
      <span>Offline Mode — Running from local cache</span>
    </div>
  );
};
