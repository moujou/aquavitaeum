'use client';

import {
  memo,
  useRef,
  useCallback,
  useEffect,
  type KeyboardEvent,
  type MouseEvent,
  type TouchEvent,
} from 'react';
import { Edit3, Trash2, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DraggedAroma, InspectorTarget, UnifiedAromaRow } from './aroma-catalog.types';

interface AromaRowProps {
  row: UnifiedAromaRow;
  catId: string;
  isSelectMode: boolean;
  isSelected: boolean;
  isDragging: boolean;
  editLabel: string;
  deleteLabel: string;
  onToggleSelect: (id: string) => void;
  onEnterSelectMode: (id: string) => void;
  onTouchStart: (e: TouchEvent, id: string) => void;
  onTouchEnd: (e: TouchEvent) => void;
  onCancelLongPress: () => void;
  onInspect: (target: InspectorTarget) => void;
  onEdit: (row: UnifiedAromaRow, catId: string) => void;
  onRequestDelete: (row: UnifiedAromaRow) => void;
  onDragStartAroma: (dragged: DraggedAroma) => void;
  onDragEndAroma: () => void;
}

export const AromaRow = memo(function AromaRow({
  row,
  catId,
  isSelectMode,
  isSelected,
  isDragging,
  editLabel,
  deleteLabel,
  onToggleSelect,
  onEnterSelectMode,
  onTouchStart,
  onTouchEnd,
  onCancelLongPress,
  onInspect,
  onEdit,
  onRequestDelete,
  onDragStartAroma,
  onDragEndAroma,
}: AromaRowProps) {
  const mouseLongPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mouseLongPressActive = useRef(false);

  const cancelMouseLongPress = useCallback(() => {
    if (mouseLongPressTimer.current) {
      clearTimeout(mouseLongPressTimer.current);
      mouseLongPressTimer.current = null;
    }
  }, []);

  useEffect(() => cancelMouseLongPress, [cancelMouseLongPress]);

  const handleMouseDown = (e: MouseEvent) => {
    if (isSelectMode || e.button !== 0) {
      mouseLongPressActive.current = false;
      return;
    }
    mouseLongPressActive.current = false;
    mouseLongPressTimer.current = setTimeout(() => {
      mouseLongPressActive.current = true;
      onEnterSelectMode(row.id);
    }, 500);
  };

  const handleRowClick = () => {
    if (mouseLongPressActive.current) {
      mouseLongPressActive.current = false;
      return;
    }
    if (isSelectMode) {
      onToggleSelect(row.id);
    }
  };

  const handleRowKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isSelectMode && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onToggleSelect(row.id);
    }
  };

  return (
    <div
      draggable={!isSelectMode}
      role={isSelectMode ? 'button' : undefined}
      tabIndex={isSelectMode ? 0 : undefined}
      aria-pressed={isSelectMode ? isSelected : undefined}
      onClick={handleRowClick}
      onKeyDown={isSelectMode ? handleRowKeyDown : undefined}
      onTouchStart={(e) => onTouchStart(e, row.id)}
      onTouchEnd={onTouchEnd}
      onTouchMove={onCancelLongPress}
      onMouseDown={handleMouseDown}
      onMouseUp={cancelMouseLongPress}
      onMouseLeave={cancelMouseLongPress}
      onContextMenu={(e) => {
        if (!isSelectMode) e.preventDefault();
      }}
      onDragStart={(e) => {
        if (isSelectMode) {
          e.preventDefault();
          return;
        }
        cancelMouseLongPress();
        e.dataTransfer.effectAllowed = 'move';
        onDragStartAroma({
          id: row.id,
          isCustom: row.source.type === 'custom',
          categoryId: catId,
        });
      }}
      onDragEnd={onDragEndAroma}
      className={cn(
        'group/row flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[var(--parchment-border)]/50 md:odd:border-r transition-all duration-300 select-none',
        isSelectMode
          ? isSelected
            ? 'cursor-pointer rounded-xl border border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/45 shadow-[0_0_25px_rgba(46,148,93,0.35)] scale-[1.015] opacity-100 bg-[var(--pub-bg-panel)] z-20 relative'
            : 'cursor-pointer opacity-40 scale-[0.99] hover:opacity-65'
          : 'hover:bg-[var(--pub-bg-panel)]',
        isDragging && 'opacity-45'
      )}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {row.emoji && (
          <span className="text-lg leading-none select-none shrink-0 w-6 text-center">
            {row.emoji}
          </span>
        )}

        <div className="min-w-0 flex-1 flex flex-col">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-body font-semibold text-sm text-[var(--sepia-text)] truncate">
              {row.name}
            </span>
            <span
              className="w-4 h-4 rounded-md border border-black/20 dark:border-white/25 shadow-2xs shrink-0"
              style={{ backgroundColor: row.color }}
              title={row.color}
            />
          </div>
          {row.description && (
            <span className="font-body text-xs text-[var(--sepia-muted)] italic truncate mt-0.5">
              {row.description}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {row.matches.length > 0 &&
          (isSelectMode ? (
            <span className="px-2 py-1 rounded-md bg-[var(--forest-green)]/15 text-[var(--forest-green)] font-mono text-xs font-bold pointer-events-none">
              {row.matches.length}×
            </span>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect({
                  name: row.name,
                  color: row.color,
                  emoji: row.emoji,
                  matches: row.matches,
                });
              }}
              className="px-2 py-1 rounded-md bg-[var(--forest-green)]/15 hover:bg-[var(--forest-green)]/25 text-[var(--forest-green)] font-mono text-xs font-bold cursor-pointer transition-colors"
            >
              {row.matches.length}×
            </button>
          ))}

        {isSelectMode ? (
          <div className="h-8 w-9 flex items-center justify-center shrink-0">
            <div
              className={cn(
                'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shadow-2xs',
                isSelected
                  ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)]'
                  : 'bg-[var(--pub-bg-panel)] border-[var(--parchment-border)]'
              )}
            >
              {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--fab-text)]" />}
            </div>
          </div>
        ) : (
          <div
            className={cn(
              'flex items-center gap-1 shrink-0 overflow-hidden w-0 opacity-0 transition-[width,opacity,margin] duration-200',
              'group-hover/row:w-[60px] group-hover/row:ml-1 group-hover/row:opacity-100',
              'focus-within:w-[60px] focus-within:ml-1 focus-within:opacity-100',
              '[@media(hover:none)]:hidden'
            )}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(row, catId);
              }}
              onTouchStart={(e) => e.stopPropagation()}
              title={editLabel}
              aria-label={editLabel}
              className="w-7 h-7 shrink-0 rounded-full border border-[var(--parchment-border)] bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)] hover:text-[var(--forest-green)] text-[var(--sepia-text)] flex items-center justify-center transition-all cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brass-accent)]"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestDelete(row);
              }}
              onTouchStart={(e) => e.stopPropagation()}
              title={deleteLabel}
              aria-label={`${deleteLabel}: ${row.name}`}
              className="w-7 h-7 shrink-0 rounded-full border border-[var(--parchment-border)] bg-[var(--pub-bg-alt)] hover:bg-[var(--danger-bg)] hover:border-[var(--danger-border)] hover:text-[var(--danger-text)] text-[var(--sepia-text)] flex items-center justify-center transition-all cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brass-accent)]"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
