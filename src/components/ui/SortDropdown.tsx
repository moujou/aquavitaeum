'use client';

import { useState, useRef, useCallback, type ReactNode } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDismissable } from '@/hooks/useDismissable';

export interface SortOptionItem<T extends string> {
  value: T;
  label: string;
  icon: ReactNode;
}

export interface GenericSortDropdownProps<T extends string> {
  value: T;
  options: readonly SortOptionItem<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  labelClassName?: string;
}

export function SortDropdown<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  labelClassName = 'max-w-[190px] sm:max-w-none',
}: GenericSortDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => setIsOpen(false), []);
  useDismissable(menuRef, isOpen, handleClose);

  const currentOption = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div className={cn('relative inline-block text-left', className)} ref={menuRef}>
      {/* Trigger Button (Written-out Sort Label + Dropdown Chevron) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={ariaLabel}
        title={ariaLabel}
        className={cn(
          'h-9 px-3 rounded-lg border border-[var(--forest-green)]/35 bg-[var(--pub-bg-panel)] hover:bg-[var(--forest-green)]/10 text-[var(--forest-green)] hover:border-[var(--forest-green)] flex items-center gap-1.5 text-xs font-body font-semibold not-italic transition-all shadow-xs active:scale-95 cursor-pointer min-h-[36px]',
          isOpen && 'bg-[var(--forest-green)]/15 border-[var(--forest-green)] text-[var(--forest-green)] ring-2 ring-[var(--forest-green)]/25 shadow-sm',
        )}
      >
        <span className={cn('truncate text-[var(--foreground)] not-italic', labelClassName)}>
          {currentOption?.label}
        </span>
        <ChevronDown
          size={13}
          aria-hidden="true"
          className={cn('text-[var(--sepia-muted)] transition-transform duration-200 shrink-0', isOpen && 'rotate-180')}
        />
      </button>

      {/* Floating Parchment Dropdown Menu */}
      {isOpen && (
        <div
          role="menu"
          aria-label={ariaLabel}
          className="absolute left-0 top-full mt-2 w-56 sm:w-60 bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] shadow-[0_12px_36px_rgba(40,28,15,0.24)] rounded-xl p-1.5 z-[100] animate-fade-in flex flex-col gap-0.5 select-none"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className={cn(
                  'flex items-center justify-between gap-2.5 w-full px-3 py-2.5 text-xs font-body font-semibold not-italic rounded-lg transition-colors text-left cursor-pointer active:scale-[0.99] min-h-[38px]',
                  isSelected
                    ? 'bg-[var(--forest-green)]/15 text-[var(--forest-green)] font-bold'
                    : 'text-[var(--foreground)] hover:bg-[var(--forest-green)]/10 hover:text-[var(--forest-green)]',
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={cn('shrink-0', isSelected ? 'text-[var(--forest-green)]' : 'text-[var(--sepia-muted)]')}>
                    {option.icon}
                  </span>
                  <span className="truncate">{option.label}</span>
                </div>
                {isSelected && <Check size={15} aria-hidden="true" className="text-[var(--brass-accent)] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
