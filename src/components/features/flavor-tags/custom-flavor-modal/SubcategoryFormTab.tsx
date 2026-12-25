'use client';

import { useId } from 'react';
import {
  RADAR_DIMENSION_COLORS,
  type FlavorCategory,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { EmojiPickerField } from './EmojiColorPicker';
import { DEFAULT_CATEGORY_COLOR } from './modal-constants';

interface SubcategoryFormTabProps {
  subName: string;
  onSubNameChange: (value: string) => void;
  subCategoryId: string;
  onSubCategoryIdChange: (catId: string) => void;
  subEmoji: string;
  onSubEmojiChange: (emoji: string) => void;
  effectiveTaxonomy: FlavorCategory[];
}

export function SubcategoryFormTab({
  subName,
  onSubNameChange,
  subCategoryId,
  onSubCategoryIdChange,
  subEmoji,
  onSubEmojiChange,
  effectiveTaxonomy,
}: SubcategoryFormTabProps) {
  const { language } = useLanguage();
  const subNameInputId = useId();

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      {/* Left Column: Subcategory Name & Parent Category */}
      <div className="md:col-span-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={subNameInputId}
            className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]"
          >
            Name <span className="text-red-500">*</span>
          </label>
          <input
            id={subNameInputId}
            type="text"
            autoFocus
            value={subName}
            onChange={(e) => onSubNameChange(e.target.value)}
            placeholder={
              language === 'DE'
                ? 'z. B. Zitrus, Tropisch, Beeren, Rauchig...'
                : 'e.g. Citrus, Tropical, Berries, Medicinal...'
            }
            className="w-full bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] rounded-lg px-3.5 py-2.5 text-sm sm:text-base font-body text-[var(--foreground)] focus:outline-none focus:border-[var(--wood-selection)] placeholder:text-[var(--placeholder-text)] transition-colors shadow-inner"
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]">
            {language === 'DE' ? 'Kategorie' : 'Category'}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1.5 bg-black/5 rounded-xl border border-[var(--parchment-border)]/40">
            {effectiveTaxonomy.map((cat) => {
              const isCatActive = subCategoryId === cat.id;
              const catNameLabel = cat.name[language] ?? cat.name.EN;
              const catColorVal =
                cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSubCategoryIdChange(cat.id)}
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
                  {cat.emoji && <span className="text-base shrink-0">{cat.emoji}</span>}
                  <span className="truncate">{catNameLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Subcategory Emoji Picker & Live Preview */}
      <div className="md:col-span-6 flex flex-col gap-5">
        <EmojiPickerField
          label="Icon"
          value={subEmoji}
          onChange={onSubEmojiChange}
          language={language}
          keyPrefix="sub"
        />

        <div className="flex flex-col gap-2 pt-2 border-t border-[var(--parchment-divider)]">
          <span className="text-[11px] font-display tracking-wide text-[var(--sepia-muted)] font-bold text-center">
            {language === 'DE' ? 'Vorschau' : 'Preview'}
          </span>
          <div className="p-4 rounded-xl bg-black/5 border border-dashed border-[var(--parchment-border)]">
            <div className="px-4 py-2 bg-[var(--pub-bg-alt)]/75 border border-[var(--parchment-border)] rounded-xl flex items-center gap-2">
              {subEmoji.trim() && (
                <span className="text-base leading-none shrink-0">{subEmoji}</span>
              )}
              <span className="font-display font-bold text-xs sm:text-sm text-[var(--foreground)] truncate">
                {subName.trim() || 'Name'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
