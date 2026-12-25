'use client';

import { useId } from 'react';
import type { CustomFlavorSubcategory, FlavorProfile } from '@/types/spirit.types';
import {
  RADAR_DIMENSION_COLORS,
  type FlavorCategory,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { ColorSwatchPicker, EmojiPickerField } from './EmojiColorPicker';
import { DEFAULT_CATEGORY_COLOR } from './modal-constants';

interface AromaFormTabProps {
  name: string;
  onNameChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  selectedCategoryId: string;
  onSelectCategory: (catId: string, dim: keyof FlavorProfile) => void;
  selectedSubcategoryId?: string;
  onSelectSubcategory: (subId: string | undefined) => void;
  subcategoriesForCurrentCategory: CustomFlavorSubcategory[];
  effectiveTaxonomy: FlavorCategory[];
  activeColor: string;
  hasCustomColor: boolean;
  onSelectColor: (color: string) => void;
  onResetColor: () => void;
  emoji: string;
  onEmojiChange: (emoji: string) => void;
}

export function AromaFormTab({
  name,
  onNameChange,
  description,
  onDescriptionChange,
  selectedCategoryId,
  onSelectCategory,
  selectedSubcategoryId,
  onSelectSubcategory,
  subcategoriesForCurrentCategory,
  effectiveTaxonomy,
  activeColor,
  hasCustomColor,
  onSelectColor,
  onResetColor,
  emoji,
  onEmojiChange,
}: AromaFormTabProps) {
  const { language, t } = useLanguage();
  const nameInputId = useId();
  const descriptionInputId = useId();

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      {/* Left Column: Name, Description, Category, Subcategory & Color */}
      <div className="md:col-span-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={nameInputId}
            className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]"
          >
            {t('flavorNameLabel')} <span className="text-red-500">*</span>
          </label>
          <input
            id={nameInputId}
            type="text"
            autoFocus
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={t('flavorNamePlaceholder')}
            className="w-full bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] rounded-lg px-3.5 py-2.5 text-sm sm:text-base font-body text-[var(--foreground)] focus:outline-none focus:border-[var(--wood-selection)] placeholder:text-[var(--placeholder-text)] transition-colors shadow-inner"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={descriptionInputId}
            className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]"
          >
            {language === 'DE' ? 'Beschreibung' : 'Description'}
          </label>
          <input
            id={descriptionInputId}
            type="text"
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder={
              language === 'DE'
                ? 'z. B. Medizinischer Küstenrauch, süßes Karamell...'
                : 'e.g. Medicinal coastal smoke, rich butterscotch...'
            }
            className="w-full bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] rounded-lg px-3.5 py-2 text-xs sm:text-sm font-body text-[var(--foreground)] focus:outline-none focus:border-[var(--wood-selection)] placeholder:text-[var(--placeholder-text)] transition-colors shadow-inner"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]">
            {t('flavorDimensionLabel')}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto p-1.5 bg-black/5 rounded-xl border border-[var(--parchment-border)]/40">
            {effectiveTaxonomy.map((cat) => {
              const isCatActive = selectedCategoryId === cat.id;
              const catNameLabel = cat.name[language] ?? cat.name.EN;
              const catColorVal =
                cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id, cat.radarDimension)}
                  className={cn(
                    'px-3 py-2 rounded-lg border text-xs sm:text-sm font-body font-semibold transition-all flex items-center gap-2 cursor-pointer text-left',
                    isCatActive
                      ? 'border-transparent text-white shadow-xs scale-[1.01]'
                      : 'border-[var(--parchment-border)]/60 bg-[var(--pub-bg-panel)] text-[var(--foreground)] hover:bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)]/60'
                  )}
                  style={{
                    backgroundColor: isCatActive ? catColorVal : undefined,
                  }}
                >
                  <span className="text-base shrink-0">{cat.emoji}</span>
                  <span className="truncate">{catNameLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {subcategoriesForCurrentCategory.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]">
              {language === 'DE' ? 'Unterkategorie' : 'Subcategory'}
            </label>
            <div className="flex flex-wrap gap-2 p-2 bg-black/5 rounded-xl border border-[var(--parchment-border)]/40">
              <button
                type="button"
                onClick={() => onSelectSubcategory(undefined)}
                className={cn(
                  'px-3 py-1.5 rounded-lg border text-xs font-body font-semibold transition-all cursor-pointer',
                  !selectedSubcategoryId
                    ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)] text-white shadow-xs'
                    : 'bg-[var(--pub-bg-panel)] border-[var(--parchment-border)] text-[var(--sepia-text)] hover:bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)]'
                )}
              >
                {language === 'DE' ? 'Allgemein' : 'General'}
              </button>
              {subcategoriesForCurrentCategory.map((sub) => {
                const isSubSelected = selectedSubcategoryId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onSelectSubcategory(sub.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg border text-xs font-body font-semibold transition-all flex items-center gap-1.5 cursor-pointer',
                      isSubSelected
                        ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)] text-white shadow-xs'
                        : 'bg-[var(--pub-bg-panel)] border-[var(--parchment-border)] text-[var(--sepia-text)] hover:bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)]'
                    )}
                  >
                    <span>{sub.emoji || '📁'}</span>
                    <span>{sub.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <ColorSwatchPicker
          label={t('flavorColorLabel')}
          value={activeColor}
          onChange={onSelectColor}
          customColorLabel={t('customColor')}
          resetLabel={t('defaultCategoryColor')}
          showReset={hasCustomColor}
          onReset={onResetColor}
        />
      </div>

      {/* Right Column: Emoji Palette & Live Large Chip Preview */}
      <div className="md:col-span-6 flex flex-col gap-5">
        <EmojiPickerField
          label={t('flavorEmojiLabel')}
          value={emoji}
          onChange={onEmojiChange}
          language={language}
          keyPrefix="aroma"
        />

        <div className="flex flex-col gap-2 pt-2 border-t border-[var(--parchment-divider)]">
          <span className="text-[11px] font-display tracking-wide text-[var(--sepia-muted)] font-bold text-center">
            {language === 'DE' ? 'Vorschau' : 'Preview'}
          </span>
          <div className="flex items-center justify-center p-5 rounded-xl bg-black/5 border border-dashed border-[var(--parchment-border)]">
            <div
              className="px-5 py-2 rounded-full text-white text-sm sm:text-base font-body font-bold flex items-center gap-2.5 shadow-md transition-all scale-105"
              style={{ backgroundColor: activeColor }}
            >
              {emoji.trim() && <span className="text-lg">{emoji}</span>}
              <span>{name.trim() || 'Name'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
