'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SpeedDialItem {
  id: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  destructive?: boolean;
}

interface SpeedDialFabProps {
  /** Items ordered nearest-to-button first (rendered bottom-to-top). */
  items: SpeedDialItem[];
  triggerLabel: string;
  closeLabel: string;
  variant: 'mobile' | 'desktop';
  /** Mobile only: hides the FAB together with the scroll-hiding bottom bar. */
  visible?: boolean;
}

const TRIGGER_BASE =
  'rounded-full bg-[var(--fab-bg)] text-[var(--fab-text)] flex items-center justify-center cursor-pointer hover:bg-[var(--fab-bg-hover)] active:scale-95 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-light)] focus-visible:ring-offset-2';

/**
 * Floating action button that expands a labelled action menu upwards (Material "speed dial").
 */
export function SpeedDialFab({ items, triggerLabel, closeLabel, variant, visible = true }: SpeedDialFabProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const isShown = visible || variant === 'desktop';
  const isExpanded = isOpen && isShown;

  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded]);

  const menu = isExpanded && (
    <ul id={menuId} role="menu" aria-label={triggerLabel} className="flex flex-col-reverse items-end gap-2.5 mb-3">
      {items.map((item, index) => (
        <li key={item.id} role="none" className="animate-fade-in" style={{ animationDelay: `${index * 35}ms` }}>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              item.onClick();
            }}
            className="group/item flex items-center gap-3 cursor-pointer focus-visible:outline-none"
          >
            <span className="px-3 py-1.5 rounded-full bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] text-[var(--sepia-text)] text-sm font-body font-semibold shadow-md whitespace-nowrap group-hover/item:bg-[var(--pub-bg-alt)] group-focus-visible/item:ring-2 group-focus-visible/item:ring-[var(--brass-accent)] transition-colors">
              {item.label}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'w-11 h-11 rounded-full flex items-center justify-center shadow-md border transition-colors',
                item.destructive
                  ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)] group-hover/item:bg-[var(--danger-bg-hover)]'
                  : 'bg-[var(--pub-bg-panel)] border-[var(--parchment-border)] text-[var(--forest-green)] group-hover/item:bg-[var(--pub-bg-alt)]'
              )}
            >
              {item.icon}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  const trigger = (
    <button
      type="button"
      onClick={() => setIsOpen((prev) => !prev)}
      aria-expanded={isExpanded}
      aria-haspopup="menu"
      aria-controls={isExpanded ? menuId : undefined}
      title={isExpanded ? closeLabel : triggerLabel}
      aria-label={isExpanded ? closeLabel : triggerLabel}
      className={cn(
        TRIGGER_BASE,
        variant === 'mobile'
          ? 'w-13 h-13 shadow-[0_8px_24px_-2px_rgba(0,0,0,0.35),0_4px_10px_-2px_rgba(24,94,55,0.28)]'
          : 'w-16 h-16 shadow-[var(--shadow-fab)] hover:scale-108'
      )}
    >
      <Plus
        size={variant === 'mobile' ? 25 : 28}
        strokeWidth={2.5}
        className={cn('transition-transform duration-200', isExpanded && 'rotate-45')}
        aria-hidden="true"
      />
    </button>
  );

  return (
    <>
      {isExpanded && (
        <div
          aria-hidden="true"
          onClick={() => setIsOpen(false)}
          className={cn('fixed inset-0 z-40 bg-black/25 animate-fade-in', variant === 'mobile' ? 'lg:hidden' : 'hidden lg:block')}
        />
      )}

      {variant === 'mobile' ? (
        <div
          className={cn(
            'lg:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-50 flex flex-col items-end transition-all duration-250 ease-out',
            isShown ? 'translate-y-0 opacity-100' : 'translate-y-16 opacity-0 pointer-events-none'
          )}
        >
          {menu}
          {trigger}
        </div>
      ) : (
        <div className="hidden lg:block fixed inset-0 pointer-events-none z-50">
          <div className="w-full max-w-6xl mx-auto h-full relative px-4 sm:px-6">
            <div className="pointer-events-auto absolute bottom-10 right-4 xl:-right-10 2xl:-right-16 flex flex-col items-end">
              {menu}
              {trigger}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
