'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DEFAULT_CATEGORY_COLOR,
  RADAR_DIMENSION_COLORS,
  getStoredCustomFlavors,
  registerCustomFlavor,
  updateStoredCustomFlavor,
  deleteStoredCustomFlavor,
  saveStandardFlavorOverride,
  deleteStandardFlavor,
  saveCustomCategory,
  deleteCustomCategory,
  getStoredCustomSubcategories,
  saveCustomSubcategory,
  deleteCustomSubcategory,
  assignAromaToSubcategory,
  isCustomFlavorInCategory,
  type FlavorCategory,
  type FlavorDescriptor,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import type {
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  Spirit,
} from '@/types/spirit.types';
import type { JournalWithStats } from '@/hooks/useJournals';
import { useFlavorTaxonomy } from '@/hooks/useFlavorTaxonomy';
import {
  getAllSpirits,
  bulkPurgeAromasFromSpirits,
  bulkRenameAromaInSpirits,
} from '@/lib/repositories/spirit-repository';
import {
  doesTagMatchDescriptor,
  doesTagMatchCustomFlavor,
  type AromaDeleteSource,
} from '@/lib/flavor-matching';
import {
  DATA_MUTATED_EVENT,
  REMOTE_SYNC_COMPLETED_EVENT,
  notifyDataMutated,
} from '@/lib/sync-events';
import { useLanguage } from '@/context/LanguageContext';
import { useToastActions } from '@/context/ToastContext';
import type {
  FilteredCategoryGroup,
  SpiritAromaMatch,
  UnifiedAromaRow,
} from './aroma-catalog.types';

interface UseAromaCatalogOptions {
  journals: JournalWithStats[];
  preloadedSpirits?: Spirit[];
  searchQuery: string;
  selectedCategoryId: string;
}

export function useAromaCatalog({
  journals,
  preloadedSpirits,
  searchQuery,
  selectedCategoryId,
}: UseAromaCatalogOptions) {
  const { language } = useLanguage();
  const { showToast } = useToastActions();
  const effectiveTaxonomy = useFlavorTaxonomy();
  const [localSpirits, setLocalSpirits] = useState<Spirit[]>([]);
  const hasPreloaded = preloadedSpirits !== undefined;
  const allSpirits = preloadedSpirits ?? localSpirits;

  const loadSpirits = useCallback(async () => {
    if (hasPreloaded) return;
    try {
      const spirits = await getAllSpirits();
      setLocalSpirits(spirits);
    } catch {
      // ignore in environments without full indexedDB
    }
  }, [hasPreloaded]);

  useEffect(() => {
    if (hasPreloaded) return;
    let active = true;
    const refresh = () => {
      getAllSpirits()
        .then((spirits) => {
          if (active) setLocalSpirits(spirits);
        })
        .catch(() => {
          // ignore in environments without full indexedDB
        });
    };

    refresh();
    window.addEventListener(DATA_MUTATED_EVENT, refresh);
    window.addEventListener(REMOTE_SYNC_COMPLETED_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(DATA_MUTATED_EVENT, refresh);
      window.removeEventListener(REMOTE_SYNC_COMPLETED_EVENT, refresh);
    };
  }, [hasPreloaded]);

  // Derived from effectiveTaxonomy so updates whenever AromaCatalogStore mutates
  const { customFlavors, customSubcategories } = useMemo(() => {
    const validCatIds = new Set(effectiveTaxonomy.map((c) => c.id));
    return {
      customFlavors: getStoredCustomFlavors(),
      customSubcategories: getStoredCustomSubcategories(language).filter((s) =>
        validCatIds.has(s.categoryId)
      ),
    };
  }, [effectiveTaxonomy, language]);

  const journalNameMap = useMemo(() => {
    const map = new Map<string, string>();
    journals.forEach((j) => map.set(j.id, j.name));
    return map;
  }, [journals]);

  const getDescriptorMatches = useCallback(
    (desc: FlavorDescriptor): SpiritAromaMatch[] => {
      const matches: SpiritAromaMatch[] = [];
      for (const s of allSpirits) {
        const noseTags = s.noseFlavorTags || [];
        const tasteTags = s.tasteFlavorTags || [];
        const legacyTags = s.flavorTags || [];
        const inNose =
          noseTags.some((tag) => doesTagMatchDescriptor(tag, desc)) ||
          (noseTags.length === 0 && legacyTags.some((tag) => doesTagMatchDescriptor(tag, desc)));
        const inTaste = tasteTags.some((tag) => doesTagMatchDescriptor(tag, desc));
        if (inNose || inTaste) {
          matches.push({
            spirit: s,
            journalName: journalNameMap.get(s.journalId) || 'Journal',
            inNose,
            inTaste,
          });
        }
      }
      return matches;
    },
    [allSpirits, journalNameMap]
  );

  const getCustomFlavorMatches = useCallback(
    (cf: CustomFlavorDescriptor): SpiritAromaMatch[] => {
      const matches: SpiritAromaMatch[] = [];
      for (const s of allSpirits) {
        const noseTags = s.noseFlavorTags || [];
        const tasteTags = s.tasteFlavorTags || [];
        const legacyTags = s.flavorTags || [];
        const inNose =
          noseTags.some((tag) => doesTagMatchCustomFlavor(tag, cf)) ||
          (noseTags.length === 0 && legacyTags.some((tag) => doesTagMatchCustomFlavor(tag, cf)));
        const inTaste = tasteTags.some((tag) => doesTagMatchCustomFlavor(tag, cf));
        if (inNose || inTaste) {
          matches.push({
            spirit: s,
            journalName: journalNameMap.get(s.journalId) || 'Journal',
            inNose,
            inTaste,
          });
        }
      }
      return matches;
    },
    [allSpirits, journalNameMap]
  );

  // Complete unfiltered catalog lookup map for selection & bulk deletion
  const allRowsMap = useMemo(() => {
    const map = new Map<string, UnifiedAromaRow>();
    effectiveTaxonomy.forEach((cat) => {
      const catColor =
        cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR;
      const validSubIds = new Set(
        customSubcategories.filter((s) => s.categoryId === cat.id).map((s) => s.id)
      );

      customFlavors.forEach((cf) => {
        if (!isCustomFlavorInCategory(cf, cat)) return;
        map.set(cf.id, {
          id: cf.id,
          name: cf.name,
          description: cf.description,
          subcategoryId: cf.subcategoryId && validSubIds.has(cf.subcategoryId) ? cf.subcategoryId : undefined,
          emoji: cf.emoji !== undefined ? cf.emoji : cat.emoji,
          color: cf.color || catColor,
          radarDimension: cf.radarDimension,
          matches: getCustomFlavorMatches(cf),
          source: { type: 'custom', cf },
        });
      });

      cat.subcategories.forEach((sub) => {
        sub.descriptors.forEach((desc) => {
          map.set(desc.id, {
            id: desc.id,
            name: desc.name[language] ?? desc.name.EN,
            description: desc.description,
            subcategoryId:
              desc.subcategoryId && validSubIds.has(desc.subcategoryId) ? desc.subcategoryId : undefined,
            emoji: desc.emoji !== undefined ? desc.emoji : cat.emoji,
            color: desc.color || catColor,
            radarDimension: desc.radarDimension,
            matches: getDescriptorMatches(desc),
            source: { type: 'standard', desc },
          });
        });
      });
    });
    return map;
  }, [effectiveTaxonomy, customFlavors, customSubcategories, language, getCustomFlavorMatches, getDescriptorMatches]);

  const q = searchQuery.trim().toLowerCase();

  const filteredCategories: FilteredCategoryGroup[] = useMemo(() => {
    return effectiveTaxonomy
      .filter((cat) => selectedCategoryId === 'all' || cat.id === selectedCategoryId)
      .map((cat) => {
        const catColor =
          cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR;
        const rows: UnifiedAromaRow[] = [];
        const catSubcategories = customSubcategories.filter((s) => s.categoryId === cat.id);
        const validSubIds = new Set(catSubcategories.map((s) => s.id));
        const catMatchesSearch = Boolean(
          q && (cat.name.DE.toLowerCase().includes(q) || cat.name.EN.toLowerCase().includes(q))
        );
        const matchingSubIds = new Set(
          catSubcategories
            .filter((s) => Boolean(q && s.name.toLowerCase().includes(q)))
            .map((s) => s.id)
        );

        customFlavors.forEach((cf) => {
          if (!isCustomFlavorInCategory(cf, cat)) return;
          const resolvedSubId =
            cf.subcategoryId && validSubIds.has(cf.subcategoryId) ? cf.subcategoryId : undefined;
          if (q && !catMatchesSearch && !(resolvedSubId && matchingSubIds.has(resolvedSubId))) {
            if (!cf.name.toLowerCase().includes(q) && !cf.description?.toLowerCase().includes(q)) {
              return;
            }
          }
          rows.push({
            id: cf.id,
            name: cf.name,
            description: cf.description,
            subcategoryId: resolvedSubId,
            emoji: cf.emoji !== undefined ? cf.emoji : cat.emoji,
            color: cf.color || catColor,
            radarDimension: cf.radarDimension,
            matches: getCustomFlavorMatches(cf),
            source: { type: 'custom', cf },
          });
        });

        cat.subcategories.forEach((sub) => {
          sub.descriptors.forEach((desc) => {
            const resolvedSubId =
              desc.subcategoryId && validSubIds.has(desc.subcategoryId) ? desc.subcategoryId : undefined;
            if (q && !catMatchesSearch && !(resolvedSubId && matchingSubIds.has(resolvedSubId))) {
              const matchesSearch =
                desc.name.EN.toLowerCase().includes(q) ||
                desc.name.DE.toLowerCase().includes(q) ||
                desc.id.toLowerCase().includes(q) ||
                Boolean(desc.description && desc.description.toLowerCase().includes(q)) ||
                (desc.aliases || []).some((a) => a.toLowerCase().includes(q));
              if (!matchesSearch) return;
            }
            rows.push({
              id: desc.id,
              name: desc.name[language] ?? desc.name.EN,
              description: desc.description,
              subcategoryId: resolvedSubId,
              emoji: desc.emoji !== undefined ? desc.emoji : cat.emoji,
              color: desc.color || catColor,
              radarDimension: desc.radarDimension,
              matches: getDescriptorMatches(desc),
              source: { type: 'standard', desc },
            });
          });
        });

        return {
          ...cat,
          rows,
          catSubcategories,
          matchingSubIds,
          totalItems: rows.length,
        };
      })
      .filter((cat) => (q ? cat.totalItems > 0 || cat.matchingSubIds.size > 0 : true));
  }, [
    effectiveTaxonomy,
    selectedCategoryId,
    customFlavors,
    customSubcategories,
    q,
    language,
    getCustomFlavorMatches,
    getDescriptorMatches,
  ]);

  const saveFlavor = useCallback(
    async (
      saved: CustomFlavorDescriptor,
      editingStandardDesc: FlavorDescriptor | null,
      editingFlavor: CustomFlavorDescriptor | null
    ) => {
      if (editingStandardDesc) {
        const oldPrimaryEN = editingStandardDesc.name.EN;
        const oldPrimaryDE = editingStandardDesc.name.DE;
        const updatedName =
          language === 'DE'
            ? { EN: oldPrimaryEN, DE: saved.name }
            : { EN: saved.name, DE: oldPrimaryDE };

        saveStandardFlavorOverride({
          id: editingStandardDesc.id,
          name: updatedName,
          radarDimension: saved.radarDimension,
          categoryId: saved.categoryId,
          emoji: saved.emoji,
          color: saved.color,
          description: saved.description,
          subcategoryId: saved.subcategoryId,
        });

        try {
          const matchesOld = (tag: string) =>
            tag.trim().toLowerCase() === oldPrimaryEN.toLowerCase() ||
            tag.trim().toLowerCase() === oldPrimaryDE.toLowerCase();
          await bulkRenameAromaInSpirits(matchesOld, saved.name);
        } catch (err) {
          console.error('[Aqua Vitaeum] Failed to cascade aroma rename in IndexedDB:', err);
        }
      } else if (editingFlavor) {
        const oldName = editingFlavor.name;
        updateStoredCustomFlavor(editingFlavor.id, saved);
        if (oldName.toLowerCase() !== saved.name.toLowerCase()) {
          try {
            const matchesOld = (tag: string) => tag.trim().toLowerCase() === oldName.toLowerCase();
            await bulkRenameAromaInSpirits(matchesOld, saved.name);
          } catch (err) {
            console.error('[Aqua Vitaeum] Failed to cascade custom aroma rename in IndexedDB:', err);
          }
        }
      } else {
        registerCustomFlavor(saved);
      }

      const wasEditing = Boolean(editingStandardDesc || editingFlavor);
      await loadSpirits();
      notifyDataMutated();
      showToast(
        wasEditing
          ? language === 'DE' ? 'Aroma gespeichert' : 'Aroma saved'
          : language === 'DE' ? 'Aroma erstellt' : 'Aroma created',
        'success'
      );
    },
    [language, loadSpirits, showToast]
  );

  const saveCategory = useCallback(
    async (cat: CustomFlavorCategory, wasEditing: boolean) => {
      saveCustomCategory(cat);
      await loadSpirits();
      notifyDataMutated();
      showToast(
        wasEditing
          ? language === 'DE' ? 'Kategorie gespeichert' : 'Category saved'
          : language === 'DE' ? 'Kategorie erstellt' : 'Category created',
        'success'
      );
    },
    [language, loadSpirits, showToast]
  );

  const saveSubcategory = useCallback(
    async (sub: CustomFlavorSubcategory, wasEditing: boolean) => {
      saveCustomSubcategory(sub);
      await loadSpirits();
      notifyDataMutated();
      showToast(
        wasEditing
          ? language === 'DE' ? 'Unterkategorie gespeichert' : 'Subcategory saved'
          : language === 'DE' ? 'Unterkategorie erstellt' : 'Subcategory created',
        'success'
      );
    },
    [language, loadSpirits, showToast]
  );

  const deleteAromas = useCallback(
    async (rows: UnifiedAromaRow[]) => {
      if (rows.length === 0) return;

      const deletedSources = rows.map((r) => r.source);
      try {
        await bulkPurgeAromasFromSpirits(deletedSources);
      } catch (err) {
        console.error('[Aqua Vitaeum] Failed to cascade aroma deletion in IndexedDB:', err);
      }

      for (const row of rows) {
        if (row.source.type === 'custom') {
          deleteStoredCustomFlavor(row.source.cf.id);
        } else {
          deleteStandardFlavor(row.source.desc.id);
        }
      }

      const count = rows.length;
      await loadSpirits();
      notifyDataMutated();
      showToast(
        language === 'DE'
          ? count === 1 ? 'Aroma gelöscht' : `${count} Aromen gelöscht`
          : count === 1 ? 'Aroma deleted' : `${count} aromas deleted`,
        'info'
      );
    },
    [language, loadSpirits, showToast]
  );

  const deleteCategory = useCallback(
    async (catToDelete: FlavorCategory): Promise<boolean> => {
      const catDeletedSources: AromaDeleteSource[] = [];
      customFlavors.forEach((cf) => {
        if (isCustomFlavorInCategory(cf, catToDelete)) {
          catDeletedSources.push({ type: 'custom', cf });
        }
      });
      catToDelete.subcategories.forEach((sub) => {
        sub.descriptors.forEach((desc) => {
          catDeletedSources.push({ type: 'standard', desc });
        });
      });

      const deleted = deleteCustomCategory(catToDelete.id);
      if (deleted && catDeletedSources.length > 0) {
        try {
          await bulkPurgeAromasFromSpirits(catDeletedSources);
        } catch (err) {
          console.error('[Aqua Vitaeum] Failed to cascade category deletion in IndexedDB:', err);
        }
      }

      await loadSpirits();
      notifyDataMutated();
      if (deleted) {
        showToast(language === 'DE' ? 'Kategorie gelöscht' : 'Category deleted', 'info');
      }
      return deleted;
    },
    [customFlavors, language, loadSpirits, showToast]
  );

  const deleteSubcategory = useCallback(
    (sub: CustomFlavorSubcategory) => {
      deleteCustomSubcategory(sub.id);
      notifyDataMutated();
      showToast(language === 'DE' ? 'Unterkategorie gelöscht' : 'Subcategory deleted', 'info');
    },
    [language, showToast]
  );

  const moveAromaToSubcategory = useCallback(
    (aromaId: string, isCustom: boolean, targetSubcategoryId: string | undefined) => {
      assignAromaToSubcategory(aromaId, isCustom, targetSubcategoryId);
      notifyDataMutated();
    },
    []
  );

  return {
    effectiveTaxonomy,
    customSubcategories,
    allRowsMap,
    filteredCategories,
    saveFlavor,
    saveCategory,
    saveSubcategory,
    deleteAromas,
    deleteCategory,
    deleteSubcategory,
    moveAromaToSubcategory,
  };
}
