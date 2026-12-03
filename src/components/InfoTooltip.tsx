import React, { useId, useState } from 'react';
import { Info } from 'lucide-react';

interface InfoTooltipProps {
  label?: string;
  title?: string;
  description: string;
  detail?: string;
  align?: 'left' | 'center' | 'right';
  placement?: 'top' | 'bottom';
  widthClass?: string;
  showIcon?: boolean;
  className?: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  label,
  title,
  description,
  detail,
  align = 'left',
  placement = 'bottom',
  widthClass = 'w-64',
  showIcon = true,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-0';

  const placementClass =
    placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';

  return (
    <span
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        aria-label={label ? `Explain ${label}` : title ?? 'More information'}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex items-center gap-1 rounded transition-colors cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ea-accent)] ${
          label
            ? 'text-xs font-medium text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)] border-b border-dotted border-[var(--ea-text-muted)] pb-0.5'
            : 'p-0.5 text-[var(--ea-text-muted)] hover:text-[var(--ea-text)]'
        }`}
      >
        {label && <span>{label}</span>}
        {showIcon && (
          <Info className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0" />
        )}
      </button>

      {open && (
        <div
          id={tooltipId}
          role="tooltip"
          className={`absolute ${placementClass} ${alignClass} ${widthClass} max-w-[calc(100vw-2rem)] z-50 pointer-events-none bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-lg p-3 shadow-xl text-left space-y-1`}
        >
          {(title || label) && (
            <p className="text-[11px] font-semibold text-[var(--ea-text)]">
              {title ?? label}
            </p>
          )}
          <p className="text-[11px] text-[var(--ea-text-secondary)] leading-relaxed">
            {description}
          </p>
          {detail && (
            <p className="text-[10px] font-mono text-[var(--ea-accent)] pt-0.5 leading-snug">
              {detail}
            </p>
          )}
        </div>
      )}
    </span>
  );
};
