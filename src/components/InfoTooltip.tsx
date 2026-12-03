import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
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

interface TooltipCoords {
  top: number;
  left: number;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  label,
  title,
  description,
  detail,
  align = 'left',
  placement = 'bottom',
  widthClass = 'sm:w-64',
  showIcon = true,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const tooltipId = useId();
  const wrapperRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const desktop = window.innerWidth >= 640;
    setIsDesktop(desktop);
    if (!desktop) {
      setCoords(null);
      return;
    }

    const trigger = wrapperRef.current;
    const tip = tooltipRef.current;
    if (!trigger || !tip) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const margin = 12;
    const gap = 8;

    let left =
      align === 'right'
        ? rect.right - tipRect.width
        : align === 'center'
        ? rect.left + rect.width / 2 - tipRect.width / 2
        : rect.left;
    left = Math.max(margin, Math.min(left, vw - tipRect.width - margin));

    let top =
      placement === 'top'
        ? rect.top - tipRect.height - gap
        : rect.bottom + gap;

    if (
      placement === 'top' &&
      top < margin &&
      rect.bottom + gap + tipRect.height <= vh - margin
    ) {
      top = rect.bottom + gap;
    } else if (
      placement === 'bottom' &&
      top + tipRect.height > vh - margin &&
      rect.top - gap - tipRect.height >= margin
    ) {
      top = rect.top - tipRect.height - gap;
    }
    top = Math.max(margin, Math.min(top, vh - tipRect.height - margin));

    setCoords({ top, left });
  }, [align, placement]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition, title, description, detail]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const portalTarget = typeof document !== 'undefined' ? document.body : null;

  return (
    <span
      ref={wrapperRef}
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
            : 'p-1 text-[var(--ea-text-muted)] hover:text-[var(--ea-text)]'
        }`}
      >
        {label && <span>{label}</span>}
        {showIcon && (
          <Info className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0" />
        )}
      </button>

      {open &&
        portalTarget &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={
              isDesktop
                ? coords
                  ? { top: coords.top, left: coords.left, visibility: 'visible' }
                  : { top: 0, left: 0, visibility: 'hidden' }
                : undefined
            }
            className={`fixed z-50 pointer-events-none bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-lg p-3 shadow-xl text-left space-y-1 ${
              isDesktop
                ? `${widthClass} max-w-[calc(100vw-24px)]`
                : 'inset-x-4 bottom-16 mx-auto max-w-sm'
            }`}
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
          </div>,
          portalTarget
        )}
    </span>
  );
};
