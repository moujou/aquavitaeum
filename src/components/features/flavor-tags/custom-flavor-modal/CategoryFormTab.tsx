'use client';

import { useId } from 'react';
import { MAX_FLAVOR_CATEGORIES } from '@/lib/taxonomy/flavor-taxonomy-service';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { ColorSwatchPicker, EmojiPickerField } from './EmojiColorPicker';

interface CategoryFormTabProps {
  catName: string;
  onCatNameChange: (value: string) => void;
  catColor: string;
  onCatColorChange: (color: string) => void;
  catEmoji: string;
  onCatEmojiChange: (emoji: string) => void;
  activeCategoryCount: number;
  isMaxCategoriesReached: boolean;
}

export function CategoryFormTab({
  catName,
  onCatNameChange,
  catColor,
  onCatColorChange,
  catEmoji,
  onCatEmojiChange,
  activeCategoryCount,
  isMaxCategoriesReached,
}: CategoryFormTabProps) {
  const { language, t } = useLanguage();
  const catNameInputId = useId();

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      {/* Left Column: Capacity Status, Name & Color */}
      <div className="md:col-span-6 flex flex-col gap-5">
        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)]">
          <div className="flex flex-col">
            <span className="text-xs font-display font-bold text-[var(--foreground)]">
              {language === 'DE'
                ? 'Diagramm-Achsen & Aromarad'
                : 'Radar Chart Axes & Aroma Wheel'}
            </span>
            <span className="text-[11px] font-body text-[var(--sepia-muted)]">
              {language === 'DE'
                ? 'Maximal 12 Hauptkategorien für optimale Übersicht'
                : 'Maximum 12 main categories for optimal clarity'}
            </span>
          </div>
          <span
            className={cn(
              'px-2.5 py-1 rounded-full text-xs font-mono font-bold shrink-0',
              isMaxCategoriesReached
                ? 'bg-[var(--brass-accent)]/20 text-[var(--brass-accent)] border border-[var(--brass-accent)]/40'
                : 'bg-[var(--wood-selection)]/15 text-[var(--wood-selection)] border border-[var(--wood-selection)]/30'
            )}
          >
            {activeCategoryCount} / {MAX_FLAVOR_CATEGORIES}
          </span>
        </div>

        {isMaxCategoriesReached && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--brass-accent)]/15 border border-[var(--brass-accent)]/40 text-xs font-body text-[var(--sepia-text)]">
            {language === 'DE'
              ? 'Das Maximum von 12 Hauptkategorien ist erreicht. Du kannst bestehende Kategorien jederzeit bearbeiten oder im Auswählen-Modus löschen.'
              : 'The maximum of 12 main categories has been reached. You can edit existing categories or delete one in Select Mode.'}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={catNameInputId}
            className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]"
          >
            Name <span className="text-red-500">*</span>
          </label>
          <input
            id={catNameInputId}
            type="text"
            autoFocus
            value={catName}
            onChange={(e) => onCatNameChange(e.target.value)}
            disabled={isMaxCategoriesReached}
            placeholder={
              language === 'DE'
                ? 'z. B. Röstaromen & Kaffee, Tropenfrüchte...'
                : 'e.g. Roast & Coffee, Tropical Fruits...'
            }
            className="w-full bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] rounded-lg px-3.5 py-2.5 text-sm sm:text-base font-body text-[var(--foreground)] focus:outline-none focus:border-[var(--wood-selection)] placeholder:text-[var(--placeholder-text)] transition-colors shadow-inner disabled:opacity-50"
            required
          />
        </div>

        <ColorSwatchPicker
          label={language === 'DE' ? 'Farbe' : 'Color'}
          value={catColor}
          onChange={onCatColorChange}
          customColorLabel={t('customColor')}
        />
      </div>

      {/* Right Column: Emoji Icon Wall & Live Category Header Preview */}
      <div className="md:col-span-6 flex flex-col gap-5">
        <EmojiPickerField
          label="Icon"
          value={catEmoji}
          onChange={onCatEmojiChange}
          language={language}
          keyPrefix="cat"
        />

        <div className="flex flex-col gap-2 pt-2 border-t border-[var(--parchment-divider)]">
          <span className="text-[11px] font-display tracking-wide text-[var(--sepia-muted)] font-bold text-center">
            {language === 'DE' ? 'Vorschau' : 'Preview'}
          </span>
          <div className="p-4 rounded-xl bg-black/5 border border-dashed border-[var(--parchment-border)]">
            <div
              className="px-4 py-2.5 rounded-xl bg-[var(--wood-dark)] flex items-center justify-between gap-3 shadow-md"
              style={{ borderLeftWidth: '6px', borderLeftColor: catColor }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {catEmoji.trim() && (
                  <span className="text-xl leading-none shrink-0">{catEmoji}</span>
                )}
                <span className="font-display font-bold text-sm sm:text-base text-[var(--fab-text)] tracking-wide truncate">
                  {catName.trim() || (language === 'DE' ? 'Kategorie-Name' : 'Category Name')}
                </span>
              </div>
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: catColor }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
