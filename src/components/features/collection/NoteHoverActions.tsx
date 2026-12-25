'use client';

import type { MouseEvent, TouchEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';

interface NoteHoverActionsProps {
  itemLabel: string;
  onDelete: () => void;
  className?: string;
}

/**
 * Desktop hover quick-action (Delete) for tasting note cards.
 * Collapses to zero width when hidden, so it never steals space from the title.
 * Not rendered on touch devices, where Select Mode handles deletion instead.
 */
export function NoteHoverActions({ itemLabel, onDelete, className }: NoteHoverActionsProps) {
  const { t } = useLanguage();
  const deleteLabel = t('deleteAction');

  const stop = (e: MouseEvent | TouchEvent) => e.stopPropagation();

  return (
    <div
      className={cn(
        'flex items-center shrink-0 overflow-hidden w-0 opacity-0 transition-[width,opacity,margin] duration-200',
        'group-hover:w-8 group-hover:ml-2 group-hover:opacity-100',
        'focus-within:w-8 focus-within:ml-2 focus-within:opacity-100',
        '[@media(hover:none)]:hidden',
        className
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          stop(e);
          onDelete();
        }}
        onTouchStart={stop}
        className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-black/25 hover:bg-[var(--danger-bg)] text-[var(--fab-text)] transition-all cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-light)]"
        title={deleteLabel}
        aria-label={`${deleteLabel}: ${itemLabel}`}
      >
        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
