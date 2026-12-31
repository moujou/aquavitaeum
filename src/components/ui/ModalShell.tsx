'use client';

import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { cn } from '@/lib/utils';

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  headerIcon?: ReactNode;
  closeLabel: string;
  children: ReactNode;
  maxWidthClassName?: string;
  panelClassName?: string;
  overlayClassName?: string;
  zIndexClassName?: string;
}

export function ModalShell({
  isOpen,
  onClose,
  title,
  subtitle,
  headerIcon,
  closeLabel,
  children,
  maxWidthClassName = 'max-w-4xl',
  panelClassName,
  overlayClassName,
  zIndexClassName = 'z-[1100]',
}: ModalShellProps) {
  const titleId = useId();
  useLockBodyScroll(isOpen, onClose);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in',
        zIndexClassName,
        overlayClassName
      )}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative w-full bg-[var(--parchment-bg)] border border-[var(--parchment-border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]',
          maxWidthClassName,
          panelClassName
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Standard Irish Wood Green Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-[var(--wood-dark)] text-white border-b border-black/10 shadow-sm shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            {headerIcon && <span className="shrink-0 flex items-center">{headerIcon}</span>}
            <div className="min-w-0">
              <h3
                id={titleId}
                className="font-display font-bold text-base sm:text-xl tracking-wide text-white drop-shadow-xs truncate"
              >
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-white/80 font-body truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
            aria-label={closeLabel}
            title={closeLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children}
      </div>
    </div>,
    document.body
  );
}
