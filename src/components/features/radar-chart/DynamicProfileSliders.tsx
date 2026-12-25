'use client';

import { useMemo } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useFlavorTaxonomy } from '@/hooks/useFlavorTaxonomy';
import {
  SPIRIT_FLAVOR_TAXONOMY,
  translateFlavorTag,
  getCategoryByDescriptorId,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { cn } from '@/lib/utils';

interface DynamicProfileSlidersProps {
  title: string;
  type: 'nose' | 'taste';
  activeTags: string[];
  tagIntensities: Record<string, number>;
  onIntensityChange: (tagName: string, value: number) => void;
  className?: string;
}

export function DynamicProfileSliders({
  title,
  type,
  activeTags,
  tagIntensities,
  onIntensityChange,
  className,
}: DynamicProfileSlidersProps) {
  const { language } = useLanguage();
  const effectiveTaxonomy = useFlavorTaxonomy();
  const isNose = type === 'nose';
  const accentClass = isNose ? 'accent-[var(--sensory-nose)]' : 'accent-[var(--sensory-taste)]';
  const valueColorClass = isNose
    ? 'text-[var(--sensory-nose)] font-black'
    : 'text-[var(--sensory-taste)] font-black';

  const categoriesWithTags = useMemo(() => {
    if (activeTags.length === 0) return [];

    const groups: {
      category: (typeof effectiveTaxonomy)[number];
      tags: string[];
    }[] = [];

    effectiveTaxonomy.forEach((cat) => {
      const tagsInCat = activeTags.filter((tagName) => {
        const catForTag = getCategoryByDescriptorId(tagName);
        return catForTag?.id === cat.id;
      });

      if (tagsInCat.length > 0) {
        groups.push({ category: cat, tags: tagsInCat });
      }
    });

    // Ensure any unmapped tags fallback into an active category rather than an isolated section
    const categorizedTagSet = new Set(groups.flatMap((c) => c.tags));
    const remainingTags = activeTags.filter((t) => !categorizedTagSet.has(t));
    if (remainingTags.length > 0) {
      const fallbackCategory =
        effectiveTaxonomy.find((c) => c.id === 'fruchtig') ??
        effectiveTaxonomy[0] ??
        SPIRIT_FLAVOR_TAXONOMY[0];
      const existingGroup = groups.find((c) => c.category.id === fallbackCategory.id);
      if (existingGroup) {
        existingGroup.tags.push(...remainingTags);
      } else {
        groups.push({ category: fallbackCategory, tags: remainingTags });
      }
    }

    return groups;
  }, [activeTags, effectiveTaxonomy]);

  if (activeTags.length === 0) {
    return (
      <div className={cn('flex flex-col gap-2 w-full', className)}>
        <div className="flex items-center justify-between border-b border-[var(--parchment-border)]/50 pb-1">
          <SectionHeader>{title}</SectionHeader>
        </div>
        <p className="text-xs text-[var(--sepia-light)] italic py-3 text-center border border-dashed border-[var(--parchment-border)]/40 rounded-sm">
          {language === 'DE'
            ? `Wähle oben Aromen für ${isNose ? 'Nase' : 'Geschmack'} aus, um Intensitäts-Regler hinzuzufügen.`
            : `Select flavor tags under ${isNose ? 'Nose' : 'Taste'} above to add intensity sliders.`}
        </p>
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-3 w-full', className)}>
      <div className="flex items-center justify-between border-b border-[var(--parchment-border)]/50 pb-1">
        <SectionHeader>
          {title} ({activeTags.length})
        </SectionHeader>
        <span className="text-xs text-[var(--sepia-light)] font-body italic">
          {language === 'DE' ? 'Skala 0–10' : '0–10 Scale'}
        </span>
      </div>

      <div className="flex flex-col gap-3.5">
        {categoriesWithTags.map(({ category, tags }) => (
          <div
            key={category.id}
            className="flex flex-col gap-2 bg-[var(--parchment-bg)] border border-[var(--parchment-border)] rounded-lg p-2.5 sm:p-3 shadow-2xs"
          >
            {/* Category Sub-Header */}
            <div className="flex items-center justify-between border-b border-[var(--parchment-border)]/50 pb-1 px-0.5">
              <span className="font-display font-bold text-xs uppercase tracking-wider text-[var(--sepia-text)]">
                {category.name[language]}
              </span>
              <span className="text-[11px] font-bold text-[var(--sepia-muted)]">
                {tags.length}{' '}
                {tags.length === 1
                  ? language === 'DE'
                    ? 'Aroma'
                    : 'Note'
                  : language === 'DE'
                    ? 'Aromen'
                    : 'Notes'}
              </span>
            </div>

            {/* Individual Tag Sliders */}
            <div className="flex flex-col gap-1.5">
              {tags.map((tagName) => {
                const val = tagIntensities[tagName] ?? 5;
                const displayTagName = translateFlavorTag(tagName, language);

                return (
                  <div
                    key={tagName}
                    className="grid grid-cols-[90px_1fr_24px] sm:grid-cols-[130px_1fr_28px] items-center gap-2 sm:gap-3 bg-[var(--parchment-bg)] px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-md border border-[var(--parchment-border)]/50"
                  >
                    <span
                      className="font-body text-xs sm:text-[13px] font-bold text-[var(--sepia-text)] truncate"
                      title={displayTagName}
                    >
                      {displayTagName}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={val}
                      onChange={(e) => onIntensityChange(tagName, Number(e.target.value))}
                      className={cn(
                        'h-2 rounded-full cursor-pointer w-full touch-pan-y bg-[var(--parchment-border)]/60 accent-[var(--wood-selection)]',
                        accentClass
                      )}
                      aria-label={`${title} ${tagName}`}
                    />
                    <span className={cn('text-right text-xs sm:text-sm font-bold', valueColorClass)}>
                      {val}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
