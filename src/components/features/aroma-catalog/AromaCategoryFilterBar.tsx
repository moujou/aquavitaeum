'use client';

import { X, Edit3, Trash2, CheckSquare } from 'lucide-react';
import type { FlavorCategory } from '@/lib/taxonomy/flavor-taxonomy-service';
import { useLanguage } from '@/context/LanguageContext';
import { PageActionsDropdown } from '@/components/ui/PageActionsDropdown';
import { cn } from '@/lib/utils';

interface AromaCategoryFilterBarProps {
  effectiveTaxonomy: FlavorCategory[];
  selectedCategoryId: string;
  onSelectCategory: (catId: string) => void;
  isSelectMode: boolean;
  selectedCount: number;
  onEnterSelectMode: () => void;
  onExitSelectMode: () => void;
  onEditSelected: () => void;
  onRequestDeleteSelected: () => void;
}

export function AromaCategoryFilterBar({
  effectiveTaxonomy,
  selectedCategoryId,
  onSelectCategory,
  isSelectMode,
  selectedCount,
  onEnterSelectMode,
  onExitSelectMode,
  onEditSelected,
  onRequestDeleteSelected,
}: AromaCategoryFilterBarProps) {
  const { language, t } = useLanguage();
  const canDeleteSelected = selectedCount > 0;
  const canEditSelected = selectedCount === 1;

  return (
    <div className="pb-1 w-full relative z-30">
      <div className="flex items-start justify-between gap-2 w-full min-h-[36px]">
        {/* Category Quick-Filter Pills (Left) */}
        <div className="flex-1 min-w-0 flex items-center gap-2 pb-1.5 md:pb-0 flex-nowrap overflow-x-auto no-scrollbar snap-x snap-mandatory md:flex-wrap md:overflow-visible">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={cn(
              'h-9 min-h-[36px] px-3.5 rounded-full text-xs sm:text-sm font-body font-semibold border transition-all cursor-pointer whitespace-nowrap flex items-center justify-center shrink-0 snap-start active:scale-95',
              selectedCategoryId === 'all'
                ? 'bg-[var(--wood-selection)] text-white border-[var(--wood-selection)] shadow-xs'
                : 'bg-[var(--pub-bg-panel)] text-[var(--foreground)] border-[var(--parchment-border)] hover:bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)]'
            )}
          >
            {t('allCategoriesFilter')}
          </button>
          {effectiveTaxonomy.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const catTitle = cat.name[language] ?? cat.name.EN;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(isSelected ? 'all' : cat.id)}
                className={cn(
                  'h-9 min-h-[36px] px-3.5 rounded-full text-xs sm:text-sm font-body font-semibold border transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 shrink-0 snap-start active:scale-95',
                  isSelected
                    ? 'bg-[var(--wood-selection)] text-white border-[var(--wood-selection)] shadow-xs'
                    : 'bg-[var(--pub-bg-panel)] text-[var(--foreground)] border-[var(--parchment-border)] hover:bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)]'
                )}
              >
                {cat.emoji && <span className="text-base sm:text-lg leading-none">{cat.emoji}</span>}
                <span>{catTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Multi-Select / Page Actions (Right) */}
        {isSelectMode ? (
          <div className="flex items-center gap-1.5 shrink-0">
            {selectedCount > 0 && (
              <span className="text-xs font-body text-[var(--brass-accent)] font-semibold tabular-nums shrink-0 bg-[var(--brass-accent)]/10 px-2.5 py-1 rounded-full border border-[var(--brass-accent)]/30">
                {selectedCount} {language === 'DE' ? 'ausgewählt' : 'selected'}
              </span>
            )}

            <button
              type="button"
              disabled={!canDeleteSelected}
              onClick={() => {
                if (canDeleteSelected) onRequestDeleteSelected();
              }}
              title={language === 'DE' ? 'Auswahl entfernen' : 'Remove selected'}
              aria-label={language === 'DE' ? 'Auswahl entfernen' : 'Remove selected'}
              className={cn(
                'w-9 h-9 rounded-lg border transition-all flex items-center justify-center shadow-2xs select-none min-h-[36px]',
                canDeleteSelected
                  ? 'border-red-500/40 bg-red-500/10 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white active:scale-95 cursor-pointer'
                  : 'border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] text-[var(--sepia-muted)] opacity-40 cursor-not-allowed'
              )}
            >
              <Trash2 className="w-4 h-4 shrink-0" />
            </button>

            <PageActionsDropdown
              title={language === 'DE' ? 'Aktionen' : 'Actions'}
              items={[
                {
                  id: 'edit-selected-aroma',
                  label: language === 'DE' ? 'Bearbeiten' : 'Edit',
                  icon: <Edit3 size={16} />,
                  onClick: onEditSelected,
                  disabled: !canEditSelected,
                },
                {
                  id: 'delete-selected-aromas',
                  label: `${language === 'DE' ? 'Löschen' : 'Delete'}${selectedCount > 0 ? ` (${selectedCount})` : ''}`,
                  icon: <Trash2 size={16} />,
                  onClick: () => {
                    if (canDeleteSelected) onRequestDeleteSelected();
                  },
                  disabled: !canDeleteSelected,
                  destructive: true,
                },
              ]}
            />

            <button
              type="button"
              onClick={onExitSelectMode}
              title={language === 'DE' ? 'Fertig' : 'Done'}
              aria-label={language === 'DE' ? 'Fertig' : 'Done'}
              className="w-9 h-9 rounded-lg border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] hover:bg-[var(--pub-bg-alt)] text-[var(--foreground)] transition-all flex items-center justify-center shadow-2xs active:scale-95 cursor-pointer select-none min-h-[36px]"
            >
              <X className="w-4 h-4 shrink-0" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 shrink-0">
            <PageActionsDropdown
              title={language === 'DE' ? 'Aktionen' : 'Actions'}
              items={[
                {
                  id: 'select-aromas',
                  label: language === 'DE' ? 'Aromen auswählen' : 'Select Aromas',
                  icon: <CheckSquare size={16} />,
                  onClick: onEnterSelectMode,
                },
              ]}
            />
          </div>
        )}
      </div>

      {/* Specular Clover Green Gradient Divider */}
      <div className="divider-clover-glow mt-1.5 mb-2.5" />
    </div>
  );
}
