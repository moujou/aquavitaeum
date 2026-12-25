'use client';

import type { MouseEvent as ReactMouseEvent } from 'react';
import { cn } from '@/lib/utils';
import { isTouchOrMobileViewport, type HoveredAromaNode } from '@/hooks/useAromaPinState';
import { getCategoryWheelColorConfig, type ActiveCategoryData } from './wheel-data';

export interface SommelierCategoryLegendProps {
  activeCategoriesData: ActiveCategoryData[];
  activeNode: HoveredAromaNode | null;
  pinnedNode: HoveredAromaNode | null;
  language: 'DE' | 'EN';
  togglePin: (node: HoveredAromaNode, e?: ReactMouseEvent) => void;
  setHoveredNode: (node: HoveredAromaNode | null) => void;
  clearSelection: () => void;
  onSelectTag?: (tagName: string) => void;
  className?: string;
}

export function SommelierCategoryLegendAndInspector({
  activeCategoriesData,
  activeNode,
  pinnedNode,
  language,
  togglePin,
  setHoveredNode: rawSetHoveredNode,
  clearSelection,
  onSelectTag,
  className,
}: SommelierCategoryLegendProps) {
  const setHoveredNode = (node: HoveredAromaNode | null) => {
    if (node !== null && isTouchOrMobileViewport()) return;
    rawSetHoveredNode(node);
  };

  if (activeCategoriesData.length === 0) return null;

  return (
    <div className={cn('w-full flex flex-col gap-2.5 select-none', className)}>
      {/* ─── Level 2: Category Cards Grid (2-3 Columns Legend & Filter) ─── */}
      <div
        className="w-full grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs sm:text-sm font-body font-semibold text-[var(--sepia-muted)]"
        onClick={(e) => e.stopPropagation()}
      >
        {activeCategoriesData.map(({ category: cat, activeDescriptors }) => {
          const colorConfig = getCategoryWheelColorConfig(cat);
          const activeInCatCount = activeDescriptors.length;
          const isSelected = activeNode?.categoryId === cat.id;
          const maxScore = activeDescriptors.reduce((m, d) => Math.max(m, d.intensity), 0);

          const catNodeData: HoveredAromaNode = {
            type: 'category',
            categoryId: cat.id,
            categoryName: cat.name[language],
            categoryEmoji: cat.emoji,
            score: maxScore,
            tagCount: activeInCatCount,
            color: colorConfig.base,
          };

          return (
            <button
              type="button"
              key={cat.id}
              onClick={(e) => togglePin(catNodeData, e)}
              onMouseEnter={() => setHoveredNode(catNodeData)}
              onMouseLeave={() => setHoveredNode(null)}
              className={cn(
                'flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[var(--foreground)] shadow-xs text-left transition-all duration-150 cursor-pointer min-h-[38px]',
                isSelected
                  ? 'bg-[var(--wood-selection)] text-white border-[var(--brass-accent)] ring-2 ring-[var(--brass-accent)]/50 scale-[1.02] shadow-sm font-bold'
                  : 'bg-[var(--pub-bg-panel)] border-[var(--parchment-border)] hover:border-[var(--sepia-muted)] hover:bg-[var(--pub-bg-alt)]'
              )}
              title={cat.name[language]}
            >
              <div className="flex items-center gap-2 min-w-0 truncate">
                <span className="text-sm sm:text-base shrink-0 select-none">{cat.emoji}</span>
                <span className="truncate text-xs sm:text-sm font-semibold">{cat.name[language]}</span>
              </div>
              <span
                className={cn(
                  'ml-auto text-xs font-mono font-bold px-2 py-0.5 rounded-full shrink-0 transition-colors',
                  isSelected
                    ? 'bg-black/35 text-amber-200 border border-[var(--brass-accent)]/50'
                    : 'bg-[var(--parchment-border)]/60 text-[var(--sepia-text)]'
                )}
              >
                {activeInCatCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* ─── Level 3: Sommelier Inspector & Aroma Notes Breakdown (Drill-Down Details) ─── */}
      <div
        className="w-full flex flex-col p-2.5 rounded-lg border bg-[var(--pub-bg-panel)] border-[var(--parchment-border)] shadow-xs transition-all duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {activeNode ? (
          <div className="flex flex-col gap-2 w-full">
            {/* Header: Breadcrumb (Category › Subcategory) */}
            <div className="flex items-center justify-between w-full gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-base shrink-0 select-none">{activeNode.categoryEmoji}</span>
                <span className="font-bold text-xs text-[var(--foreground)] truncate">{activeNode.categoryName}</span>
                {activeNode.subcategoryName && (
                  <>
                    <span className="text-[var(--sepia-muted)]/70 text-[10px]">›</span>
                    <span className="text-[var(--sepia-muted)] text-xs truncate">{activeNode.subcategoryName}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-bold text-[var(--sepia-muted)]">
                  {activeNode.tagCount ??
                    activeCategoriesData.find((c) => c.category.id === activeNode.categoryId)?.activeDescriptors.length ??
                    0}{' '}
                  {language === 'DE' ? 'Noten' : 'Notes'}
                </span>

                {pinnedNode && (
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-[var(--parchment-border)]/50 text-xs transition-all cursor-pointer"
                    title={language === 'DE' ? 'Auswahl aufheben' : 'Clear selection'}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Active Aroma Tags (2-3 Columns Masonry / Grid) */}
            {(() => {
              const catData = activeCategoriesData.find((c) => c.category.id === activeNode.categoryId);
              if (!catData || catData.activeDescriptors.length === 0) return null;

              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-2 border-t border-[var(--parchment-border)]/60">
                  {catData.activeDescriptors.map((d, dIdx) => {
                    const descName = d.descriptor.name[language] ?? d.descriptor.name.EN;
                    const isSelected = activeNode.tagName === descName;

                    return (
                      <button
                        key={`${catData.category.id}_${d.descriptor.id}_${dIdx}`}
                        type="button"
                        onClick={(e) => {
                          togglePin(
                            {
                              type: 'descriptor',
                              categoryId: catData.category.id,
                              categoryName: catData.category.name[language],
                              categoryEmoji: catData.category.emoji,
                              subcategoryName: d.subcategory.name[language],
                              tagName: descName,
                              score: d.intensity,
                              color: getCategoryWheelColorConfig(catData.category).base,
                            },
                            e
                          );
                          onSelectTag?.(d.descriptor.name.EN);
                        }}
                        className={cn(
                          'flex items-center justify-between gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-body font-semibold transition-all cursor-pointer shadow-2xs min-w-0 text-left min-h-[32px]',
                          isSelected
                            ? 'bg-[var(--wood-selection)] text-white font-bold border border-[var(--brass-accent)] ring-2 ring-[var(--brass-accent)]/50 scale-[1.02] shadow-xs'
                            : 'bg-[var(--parchment-bg)] text-[var(--foreground)] border border-[var(--parchment-border)] hover:border-[var(--sepia-muted)] hover:bg-[var(--pub-bg-alt)]'
                        )}
                        title={descName}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="truncate">{descName}</span>
                        </div>
                        <span
                          className={cn(
                            'text-[10px] font-mono font-bold shrink-0 ml-auto pl-1',
                            isSelected ? 'text-amber-200 font-extrabold' : 'text-[var(--sepia-muted)]'
                          )}
                        >
                          {d.intensity}/10
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-[var(--sepia-muted)] font-display italic py-0.5">
            <span>💡</span>
            <span>
              {language === 'DE'
                ? 'Tippe oder fahre über ein Segment oder eine Kategorie, um alle Details zu sehen.'
                : 'Tap or hover over any segment or category to inspect its details.'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
