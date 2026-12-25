'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  DEFAULT_CATEGORY_COLOR,
  SPIRIT_FLAVOR_TAXONOMY,
  getStoredCustomSubcategories,
  RADAR_DIMENSION_COLORS,
  type FlavorDescriptor,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import type { CustomFlavorDescriptor } from '@/types/spirit.types';
import { useLanguage } from '@/context/LanguageContext';
import { useFlavorTaxonomy } from '@/hooks/useFlavorTaxonomy';
import {
  doesTagMatchCustomFlavor,
  doesTagMatchDescriptor,
  isCustomFlavorSelected,
  isTagSelected,
} from '@/lib/flavor-matching';
import { X, Check, Search } from 'lucide-react';
import { AromaIcon } from '@/components/ui/AromaIcon';
import { ModalShell } from '@/components/ui/ModalShell';
import { cn } from '@/lib/utils';

interface SensoryCompassDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  noseFlavorTags?: string[];
  tasteFlavorTags?: string[];
  onNoseTagsChange?: (tags: string[]) => void;
  onTasteTagsChange?: (tags: string[]) => void;
  activeSensoryMode: 'nose' | 'taste';
  onSensoryModeChange: (mode: 'nose' | 'taste') => void;
  customFlavors: CustomFlavorDescriptor[];
}

export function isCustomFlavorInCategory(cf: CustomFlavorDescriptor, catId: string): boolean {
  if (cf.categoryId) return cf.categoryId.toLowerCase() === catId.toLowerCase();
  const cat = SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id === catId);
  if (!cat) return false;
  if (cf.radarDimension === cat.radarDimension) return true;
  if (catId === 'holzig' && (cf.radarDimension === 'woody' || cf.radarDimension === 'nutty')) return true;
  if (catId === 'suesse' && (cf.radarDimension === 'cereal' || cf.radarDimension === 'chocolate')) return true;
  return false;
}

interface SelectableAromaRow {
  id: string;
  name: string;
  description?: string;
  subcategoryId?: string;
  emoji: string;
  color: string;
  isSelectedInCurrent: boolean;
  isSelectedInOther: boolean;
  onToggle: () => void;
}

const matchesQuery = (q: string, fields: Array<string | undefined>): boolean =>
  !q || fields.some((f) => Boolean(f && f.toLowerCase().includes(q)));

const categoryPillClass = (selected: boolean) =>
  cn(
    'min-h-[42px] px-4 py-2 rounded-full text-xs sm:text-sm font-body font-semibold border transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 shrink-0 snap-start active:scale-95',
    selected
      ? 'bg-[var(--wood-selection)] text-white border-[var(--wood-selection)] shadow-xs'
      : 'bg-[var(--pub-bg-panel)] text-[var(--foreground)] border-[var(--parchment-border)] hover:bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)]'
  );

export function SensoryCompassDrawer({
  isOpen,
  onClose,
  noseFlavorTags = [],
  tasteFlavorTags = [],
  onNoseTagsChange,
  onTasteTagsChange,
  activeSensoryMode,
  onSensoryModeChange,
  customFlavors,
}: SensoryCompassDrawerProps) {
  const { language, t } = useLanguage();
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const effectiveTaxonomy = useFlavorTaxonomy();
  const isNose = activeSensoryMode === 'nose';
  const currentActiveTags = isNose ? noseFlavorTags : tasteFlavorTags;
  const otherActiveTags = isNose ? tasteFlavorTags : noseFlavorTags;

  const updateActiveTags = useCallback(
    (updated: string[]) => (isNose ? onNoseTagsChange?.(updated) : onTasteTagsChange?.(updated)),
    [isNose, onNoseTagsChange, onTasteTagsChange]
  );

  const handleDescriptorToggle = useCallback(
    (desc: FlavorDescriptor) => {
      const name = desc.name[language] ?? desc.name.EN;
      updateActiveTags(
        isTagSelected(desc, currentActiveTags)
          ? currentActiveTags.filter((tag) => !doesTagMatchDescriptor(tag, desc))
          : [...currentActiveTags, name]
      );
    },
    [currentActiveTags, language, updateActiveTags]
  );

  const handleCustomFlavorToggle = useCallback(
    (cf: CustomFlavorDescriptor) => {
      updateActiveTags(
        isCustomFlavorSelected(cf, currentActiveTags)
          ? currentActiveTags.filter((tag) => !doesTagMatchCustomFlavor(tag, cf))
          : [...currentActiveTags, cf.name]
      );
    },
    [currentActiveTags, updateActiveTags]
  );

  const q = searchQuery.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    const customSubcategories = getStoredCustomSubcategories(language);
    return effectiveTaxonomy
      .filter((cat) => selectedCategoryId === 'all' || cat.id === selectedCategoryId)
      .map((cat) => {
        const catColor = cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR;
        const catSubcategories = customSubcategories.filter((s) => s.categoryId === cat.id);
        const validSubIds = new Set(catSubcategories.map((s) => s.id));
        const resolveSub = (subId?: string) => (subId && validSubIds.has(subId) ? subId : undefined);
        const rows: SelectableAromaRow[] = [];

        for (const cf of customFlavors) {
          if (!isCustomFlavorInCategory(cf, cat.id) || !matchesQuery(q, [cf.name, cf.id, cf.description])) continue;
          const isSelectedInCurrent = isCustomFlavorSelected(cf, currentActiveTags);
          rows.push({
            id: cf.id,
            name: cf.name,
            description: cf.description,
            subcategoryId: resolveSub(cf.subcategoryId),
            emoji: cf.emoji !== undefined ? cf.emoji : cat.emoji,
            color: cf.color || catColor,
            isSelectedInCurrent,
            isSelectedInOther: !isSelectedInCurrent && isCustomFlavorSelected(cf, otherActiveTags),
            onToggle: () => handleCustomFlavorToggle(cf),
          });
        }

        for (const sub of cat.subcategories) {
          for (const desc of sub.descriptors) {
            if (!matchesQuery(q, [desc.name.EN, desc.name.DE, desc.id, desc.description, ...(desc.aliases || [])])) continue;
            const isSelectedInCurrent = isTagSelected(desc, currentActiveTags);
            rows.push({
              id: desc.id,
              name: desc.name[language] ?? desc.name.EN,
              description: desc.description,
              subcategoryId: resolveSub(desc.subcategoryId),
              emoji: desc.emoji !== undefined ? desc.emoji : cat.emoji,
              color: desc.color || catColor,
              isSelectedInCurrent,
              isSelectedInOther: !isSelectedInCurrent && isTagSelected(desc, otherActiveTags),
              onToggle: () => handleDescriptorToggle(desc),
            });
          }
        }

        return { ...cat, catColor, rows, catSubcategories, selectedInCatCount: rows.filter((r) => r.isSelectedInCurrent).length };
      })
      .filter((cat) => cat.rows.length > 0 || (selectedCategoryId === cat.id && !q));
  }, [effectiveTaxonomy, selectedCategoryId, customFlavors, q, language, currentActiveTags, otherActiveTags, handleCustomFlavorToggle, handleDescriptorToggle]);

  const totalSelectedCount = noseFlavorTags.length + tasteFlavorTags.length;

  const renderSelectableRow = (row: SelectableAromaRow) => (
    <button
      key={row.id}
      type="button"
      onClick={row.onToggle}
      aria-pressed={row.isSelectedInCurrent}
      className={cn(
        'w-full flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[var(--parchment-border)]/50 md:odd:border-r text-left transition-all cursor-pointer select-none',
        row.isSelectedInCurrent
          ? isNose ? 'bg-[var(--sensory-nose)]/15 hover:bg-[var(--sensory-nose)]/25' : 'bg-[var(--sensory-taste)]/15 hover:bg-[var(--sensory-taste)]/25'
          : 'hover:bg-[var(--pub-bg-panel)]'
      )}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {row.emoji && <span className="text-lg leading-none select-none shrink-0 w-6 text-center">{row.emoji}</span>}
        <div className="min-w-0 flex-1 flex flex-col">
          <div className="flex items-center gap-2 min-w-0">
            <span className={cn('font-body text-sm truncate', row.isSelectedInCurrent ? 'font-bold text-[var(--foreground)]' : 'font-semibold text-[var(--sepia-text)]')}>
              {row.name}
            </span>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
          </div>
          {row.description && <span className="font-body text-xs text-[var(--sepia-muted)] italic truncate mt-0.5">{row.description}</span>}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {row.isSelectedInOther && (
          <span className={cn('px-2 py-0.5 rounded-full text-[11px] font-body font-semibold border pointer-events-none', isNose ? 'bg-[var(--sensory-taste)]/15 border-[var(--sensory-taste)]/40 text-[var(--sensory-taste)]' : 'bg-[var(--sensory-nose)]/15 border-[var(--sensory-nose)]/40 text-[var(--sensory-nose)]')}>
            {isNose ? t('inTaste') : t('inNose')}
          </span>
        )}
        {row.isSelectedInCurrent ? (
          <span className={cn('px-2.5 py-1 rounded-full text-white text-xs font-body font-bold flex items-center gap-1 shadow-2xs', isNose ? 'bg-[var(--sensory-nose)]' : 'bg-[var(--sensory-taste)]')}>
            <Check className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">{isNose ? t('inNose') : t('inTaste')}</span>
          </span>
        ) : (
          <span className="w-6 h-6 rounded-full border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] flex items-center justify-center text-transparent">
            <Check className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </button>
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('sensoryDrawerTitle')}
      headerIcon={<AromaIcon className="w-6 h-6 text-amber-200 shrink-0" />}
      closeLabel={t('close')}
      maxWidthClassName="max-w-6xl"
      panelClassName="h-[96dvh] sm:h-[90vh] max-h-none bg-[var(--pub-bg)]"
      overlayClassName="p-2 sm:p-4 md:p-6"
      zIndexClassName="z-[999]"
    >
      {/* 2-Tab Bar (Nase | Geschmack) */}
      <div className="px-3 sm:px-6 py-2.5 bg-[var(--parchment-bg-alt)]/60 border-b border-[var(--parchment-border)]/60 flex items-center shrink-0">
        <div className="grid grid-cols-2 gap-2 w-full p-1 rounded-xl bg-black/5 border border-[var(--parchment-border)]/40">
          {(['nose', 'taste'] as const).map((modeKey) => {
            const isActive = activeSensoryMode === modeKey;
            const count = modeKey === 'nose' ? noseFlavorTags.length : tasteFlavorTags.length;
            const label = modeKey === 'nose' ? (language === 'DE' ? 'Nase' : 'Nose') : language === 'DE' ? 'Geschmack' : 'Taste';
            return (
              <button
                key={modeKey}
                type="button"
                onClick={() => onSensoryModeChange(modeKey)}
                className={cn(
                  'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-display font-bold transition-all cursor-pointer truncate',
                  isActive
                    ? `${modeKey === 'nose' ? 'bg-[var(--sensory-nose)]' : 'bg-[var(--sensory-taste)]'} text-white shadow-xs`
                    : 'text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-[var(--pub-bg-panel)]'
                )}
              >
                <span>{label}</span>
                <span className={cn('px-2 py-0.5 rounded-full text-[11px] font-mono font-extrabold', isActive ? 'bg-white/25 text-white' : 'bg-black/15 text-[var(--foreground)]')}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Category Quick-Filter Bar */}
      <div className="px-3 sm:px-6 pt-3 pb-1 bg-[var(--pub-bg)] shrink-0">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-[var(--sepia-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchAromaCatalogPlaceholder')}
            className="w-full h-10 pl-9 pr-8 rounded-lg border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] text-xs sm:text-sm font-body text-[var(--sepia-text)] placeholder:text-[var(--placeholder-text)] focus:outline-none focus:border-[var(--wood-selection)] transition-colors shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              title={t('clearSearch')}
              aria-label={t('clearSearch')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-black/10 text-[var(--sepia-muted)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2.5 pb-1.5 flex-nowrap overflow-x-auto no-scrollbar snap-x snap-mandatory md:flex-wrap md:overflow-visible">
          <button type="button" onClick={() => setSelectedCategoryId('all')} className={cn(categoryPillClass(selectedCategoryId === 'all'), 'justify-center')}>
            {t('allCategoriesFilter')}
          </button>
          {effectiveTaxonomy.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const totalCatActive =
              cat.subcategories.flatMap((s) => s.descriptors).filter((d) => isTagSelected(d, currentActiveTags)).length +
              customFlavors.filter((cf) => isCustomFlavorInCategory(cf, cat.id) && isCustomFlavorSelected(cf, currentActiveTags)).length;
            return (
              <button key={cat.id} type="button" onClick={() => setSelectedCategoryId(isSelected ? 'all' : cat.id)} className={categoryPillClass(isSelected)}>
                <span className="text-lg leading-none">{cat.emoji}</span>
                <span>{cat.name[language] ?? cat.name.EN}</span>
                {totalCatActive > 0 && (
                  <span className={cn('px-2 py-0.5 rounded-full text-[11px] font-mono font-extrabold', isSelected ? 'bg-white/25 text-white' : 'bg-[var(--wood-selection)] text-white')}>
                    {totalCatActive}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="divider-clover-glow mt-1 mb-1" />
      </div>

      {/* Main Scrollable Catalog Body */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-3 flex flex-col gap-5">
        {filteredCategories.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-3 border border-dashed border-[var(--parchment-border)] rounded-2xl bg-[var(--parchment-bg)]">
            <AromaIcon className="w-10 h-10 text-[var(--sepia-muted)] opacity-50" />
            <p className="text-sm sm:text-base text-[var(--sepia-muted)] font-body max-w-md">
              {language === 'DE' ? `Keine passenden Aromen für "${searchQuery}" gefunden.` : `No matching flavors found for "${searchQuery}".`}
            </p>
          </div>
        ) : (
          filteredCategories.map((cat) => {
            const folders =
              cat.catSubcategories.length > 0
                ? [
                    { id: `general_${cat.id}`, emoji: cat.emoji, title: language === 'DE' ? 'Allgemein' : 'General', rows: cat.rows.filter((r) => !r.subcategoryId) },
                    ...cat.catSubcategories.map((sub) => ({ id: sub.id, emoji: sub.emoji, title: sub.name, rows: cat.rows.filter((r) => r.subcategoryId === sub.id) })),
                  ].filter((f) => f.rows.length > 0)
                : null;
            return (
              <section key={cat.id} className="rounded-2xl border border-[var(--parchment-border)] bg-[var(--parchment-bg)] shadow-xs overflow-hidden shrink-0">
                <div className="px-4 sm:px-5 py-2.5 sm:py-3 border-b border-[var(--wood-dark)]/80 bg-[var(--wood-dark)] flex items-center justify-between gap-3" style={{ borderLeftWidth: '5px', borderLeftColor: cat.catColor }}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg sm:text-xl leading-none shrink-0">{cat.emoji}</span>
                    <h4 className="font-display font-bold text-sm sm:text-base text-[var(--fab-text)] tracking-wide truncate">{cat.name[language] ?? cat.name.EN}</h4>
                  </div>
                  {cat.selectedInCatCount > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-white/20 border border-white/30 text-white text-xs font-body font-bold flex items-center gap-1 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>{cat.selectedInCatCount} {language === 'DE' ? 'ausgewählt' : 'selected'}</span>
                    </span>
                  )}
                </div>
                {!folders ? (
                  <div className="divide-y divide-[var(--parchment-border)]/60 grid grid-cols-1 md:grid-cols-2 md:divide-y-0">{cat.rows.map(renderSelectableRow)}</div>
                ) : (
                  <div className="flex flex-col gap-3 p-3 sm:p-4">
                    {folders.map((folder) => (
                      <div key={folder.id} className="w-full rounded-xl border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)]/45 overflow-hidden">
                        <div className="px-4 py-2 bg-[var(--pub-bg-alt)]/75 border-b border-[var(--parchment-border)] flex items-center gap-2">
                          {folder.emoji && <span className="text-base leading-none shrink-0">{folder.emoji}</span>}
                          <span className="font-display font-bold text-xs sm:text-sm text-[var(--foreground)] truncate">{folder.title}</span>
                        </div>
                        <div className="divide-y divide-[var(--parchment-border)]/50 grid grid-cols-1 md:grid-cols-2 md:divide-y-0">{folder.rows.map(renderSelectableRow)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>

      {/* Sticky Bottom Summary & Done Bar */}
      <div className="flex items-center justify-between px-5 sm:px-6 py-3 bg-[var(--pub-bg-alt)]/90 border-t border-[var(--parchment-border)] shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="text-xs sm:text-sm font-display font-bold text-[var(--sepia-text)]">{t('activeFlavorsSummary')}:</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[var(--wood-selection)] text-white text-xs sm:text-sm font-extrabold shadow-2xs">{totalSelectedCount}</span>
        </div>
        <button type="button" onClick={onClose} className="px-5 py-2 rounded-lg bg-[var(--wood-selection)] text-white text-xs sm:text-sm font-display font-bold shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center">
          <span>{t('done')}</span>
        </button>
      </div>
    </ModalShell>
  );
}
