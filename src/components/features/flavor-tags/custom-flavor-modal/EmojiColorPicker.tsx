'use client';

import { Pipette } from 'lucide-react';
import type { Language } from '@/lib/i18n/translations';
import { cn } from '@/lib/utils';
import { COLOR_SWATCHES, EMOJI_QUICK_PICKS } from './modal-constants';

interface ColorSwatchPickerProps {
  label: string;
  value: string;
  onChange: (color: string) => void;
  customColorLabel: string;
  resetLabel?: string;
  showReset?: boolean;
  onReset?: () => void;
}

export function ColorSwatchPicker({
  label,
  value,
  onChange,
  customColorLabel,
  resetLabel,
  showReset = false,
  onReset,
}: ColorSwatchPickerProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]">
          {label}
        </label>
        {showReset && onReset && resetLabel && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-[var(--wood-selection)] hover:underline font-body cursor-pointer font-semibold"
          >
            {resetLabel} ↺
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap p-2.5 bg-black/5 rounded-xl border border-[var(--parchment-border)]/40">
        {COLOR_SWATCHES.map((swatch) => {
          const isSelected = value.toLowerCase() === swatch.value.toLowerCase();
          return (
            <button
              key={swatch.value}
              type="button"
              onClick={() => onChange(swatch.value)}
              title={swatch.label}
              aria-label={swatch.label}
              aria-pressed={isSelected}
              className={cn(
                'w-7 h-7 rounded-full border transition-all cursor-pointer relative flex items-center justify-center',
                isSelected
                  ? 'border-white ring-2 ring-[var(--wood-selection)] scale-110 shadow-sm'
                  : 'border-black/20 hover:scale-110 opacity-85 hover:opacity-100'
              )}
              style={{ backgroundColor: swatch.value }}
            >
              {isSelected && <span className="w-2 h-2 rounded-full bg-white shadow-xs" />}
            </button>
          );
        })}

        <label
          title={customColorLabel}
          className="w-7 h-7 rounded-full border border-dashed border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] flex items-center justify-center cursor-pointer hover:scale-110 transition-transform relative overflow-hidden"
        >
          <Pipette className="w-3.5 h-3.5 text-[var(--sepia-text)] pointer-events-none" />
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={customColorLabel}
            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
}

interface EmojiPickerFieldProps {
  label: string;
  value: string;
  onChange: (emoji: string) => void;
  language: Language;
  keyPrefix: string;
}

export function EmojiPickerField({
  label,
  value,
  onChange,
  language,
  keyPrefix,
}: EmojiPickerFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs sm:text-sm font-display font-bold tracking-wide text-[var(--foreground)]">
          {label}
        </label>
        <button
          type="button"
          onClick={() => onChange('')}
          className={cn(
            'px-2.5 py-1 rounded-lg border text-xs font-body font-semibold flex items-center justify-center transition-all cursor-pointer',
            value === ''
              ? 'bg-[var(--wood-selection)] text-white border-[var(--wood-selection)] shadow-2xs'
              : 'bg-[var(--pub-bg-panel)] text-[var(--sepia-text)] border-[var(--parchment-border)] hover:border-[var(--wood-selection)]'
          )}
        >
          <span>{language === 'DE' ? 'Kein Icon' : 'No Icon'}</span>
        </button>
      </div>

      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            maxLength={4}
            placeholder="—"
            aria-label={label}
            className="w-14 h-12 text-center text-2xl bg-[var(--pub-bg-panel)] border-2 border-[var(--wood-selection)] rounded-xl focus:outline-none shadow-sm shrink-0 placeholder:text-[var(--sepia-muted)]/40 not-italic"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 items-center max-h-56 overflow-y-auto p-2 bg-black/5 rounded-xl border border-[var(--parchment-border)]/40 w-full">
          {EMOJI_QUICK_PICKS.map((em, index) => (
            <button
              key={`${keyPrefix}_${em}_${index}`}
              type="button"
              onClick={() => onChange(em)}
              className={cn(
                'w-8 h-8 text-base rounded-lg flex items-center justify-center transition-all cursor-pointer select-none',
                value === em
                  ? 'bg-[var(--wood-selection)] text-white scale-110 shadow-sm'
                  : 'hover:bg-black/10 hover:scale-105'
              )}
            >
              {em}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
