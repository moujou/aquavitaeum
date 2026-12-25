'use client';

import { useState, type FormEvent } from 'react';
import type {
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  FlavorProfile,
} from '@/types/spirit.types';
import {
  MAX_FLAVOR_CATEGORIES,
  RADAR_DIMENSION_COLORS,
  SPIRIT_FLAVOR_TAXONOMY,
  getCategoryForRadarDimension,
  inferCategoryFromTagName,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import { useFlavorTaxonomy } from '@/hooks/useFlavorTaxonomy';
import { useLanguage } from '@/context/LanguageContext';
import { Trash2 } from 'lucide-react';
import { AromaIcon } from '@/components/ui/AromaIcon';
import { ModalShell } from '@/components/ui/ModalShell';
import { cn } from '@/lib/utils';
import {
  DEFAULT_CATEGORY_COLOR,
  buildEntitySlugId,
  computeDialogKeyAndMode,
  findMatchingCategory,
  resolveModalTitle,
  type ModalEntityMode,
} from './custom-flavor-modal/modal-constants';
import { AromaFormTab } from './custom-flavor-modal/AromaFormTab';
import { CategoryFormTab } from './custom-flavor-modal/CategoryFormTab';
import { SubcategoryFormTab } from './custom-flavor-modal/SubcategoryFormTab';

export interface CustomFlavorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (flavor: CustomFlavorDescriptor) => void;
  onSaveCategory?: (category: CustomFlavorCategory) => void;
  onSaveSubcategory?: (subcategory: CustomFlavorSubcategory) => void;
  onDeleteFlavor?: () => void;
  onDeleteCategory?: () => void;
  onDeleteSubcategory?: () => void;
  customSubcategories?: CustomFlavorSubcategory[];
  initialName?: string;
  initialDimension?: keyof FlavorProfile;
  initialCategoryId?: string;
  initialMode?: ModalEntityMode;
  editingFlavor?: CustomFlavorDescriptor | null;
  editingCategory?: CustomFlavorCategory | null;
  editingSubcategory?: CustomFlavorSubcategory | null;
  submitLabel?: string;
}

export function CustomFlavorModal(props: CustomFlavorModalProps) {
  if (!props.isOpen) return null;
  const { dialogKey, resolvedInitialMode } = computeDialogKeyAndMode(props);
  return <CustomFlavorDialog key={dialogKey} {...props} initialMode={resolvedInitialMode} />;
}

function CustomFlavorDialog({
  onClose,
  onSave,
  onSaveCategory,
  onSaveSubcategory,
  onDeleteFlavor,
  onDeleteCategory,
  onDeleteSubcategory,
  customSubcategories = [],
  initialName = '',
  initialDimension,
  initialCategoryId,
  initialMode = 'aroma',
  editingFlavor = null,
  editingCategory = null,
  editingSubcategory = null,
  submitLabel,
}: CustomFlavorModalProps) {
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<ModalEntityMode>(initialMode);
  const effectiveTaxonomy = useFlavorTaxonomy();

  const activeCategoryCount = effectiveTaxonomy.length;
  const isMaxCategoriesReached = !editingCategory && activeCategoryCount >= MAX_FLAVOR_CATEGORIES;
  const defaultDim: keyof FlavorProfile = editingFlavor?.radarDimension ?? initialDimension ?? 'fruity';
  const defaultCat =
    findMatchingCategory(effectiveTaxonomy, editingFlavor?.categoryId) ??
    findMatchingCategory(effectiveTaxonomy, initialCategoryId) ??
    getCategoryForRadarDimension(defaultDim) ??
    effectiveTaxonomy[0] ??
    SPIRIT_FLAVOR_TAXONOMY[0];

  const [name, setName] = useState(editingFlavor ? editingFlavor.name : initialName);
  const [description, setDescription] = useState(editingFlavor?.description || '');
  const [emoji, setEmoji] = useState(editingFlavor ? (editingFlavor.emoji ?? '') : (defaultCat?.emoji ?? '🍎'));
  const [selectedDimension, setSelectedDimension] = useState<keyof FlavorProfile>(
    defaultCat?.radarDimension ?? defaultDim
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState(defaultCat.id);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string | undefined>(
    editingFlavor?.subcategoryId
  );
  const [customColor, setCustomColor] = useState<string | null>(editingFlavor?.color ?? null);

  const [catName, setCatName] = useState(editingCategory ? editingCategory.name : '');
  const [catEmoji, setCatEmoji] = useState(editingCategory ? (editingCategory.emoji ?? '') : '☕');
  const [catColor, setCatColor] = useState(editingCategory?.color || DEFAULT_CATEGORY_COLOR);

  const [subName, setSubName] = useState(editingSubcategory ? editingSubcategory.name : '');
  const [subCategoryId, setSubCategoryId] = useState(
    editingSubcategory?.categoryId || initialCategoryId || defaultCat.id
  );
  const [subEmoji, setSubEmoji] = useState(editingSubcategory ? (editingSubcategory.emoji ?? '') : '📁');

  const activeCategoryForAroma =
    findMatchingCategory(effectiveTaxonomy, selectedCategoryId) ??
    getCategoryForRadarDimension(selectedDimension) ??
    effectiveTaxonomy[0] ??
    SPIRIT_FLAVOR_TAXONOMY[0];
  const activeColor =
    customColor ||
    activeCategoryForAroma?.color ||
    RADAR_DIMENSION_COLORS[selectedDimension] ||
    DEFAULT_CATEGORY_COLOR;
  const subcategoriesForCurrentCategory = customSubcategories.filter(
    (s) => s.categoryId === activeCategoryForAroma?.id
  );

  const handleCategorySelectForAroma = (catId: string, dim: keyof FlavorProfile) => {
    setSelectedCategoryId(catId);
    setSelectedDimension(dim);
    setCustomColor(null);
    if (
      selectedSubcategoryId &&
      !customSubcategories.some((s) => s.id === selectedSubcategoryId && s.categoryId === catId)
    ) {
      setSelectedSubcategoryId(undefined);
    }
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'category' && onSaveCategory) {
      const trimmedCat = catName.trim();
      if (!trimmedCat || isMaxCategoriesReached) return;
      onSaveCategory({
        id: editingCategory?.id ?? buildEntitySlugId('cat', trimmedCat),
        name: trimmedCat,
        emoji: catEmoji.trim(),
        color: catColor || DEFAULT_CATEGORY_COLOR,
        radarDimension:
          editingCategory?.radarDimension ?? inferCategoryFromTagName(trimmedCat)?.radarDimension ?? 'woody',
      });
      onClose();
      return;
    }

    if (mode === 'subcategory' && onSaveSubcategory) {
      const trimmedSub = subName.trim();
      if (!trimmedSub) return;
      onSaveSubcategory({
        id: editingSubcategory?.id ?? buildEntitySlugId('subcat', trimmedSub),
        name: trimmedSub,
        categoryId: subCategoryId,
        emoji: subEmoji.trim(),
      });
      onClose();
      return;
    }

    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: editingFlavor?.id ?? buildEntitySlugId('custom', trimmed),
      name: trimmed,
      emoji: emoji.trim(),
      radarDimension: selectedDimension,
      categoryId: selectedCategoryId,
      color: activeColor,
      description: description.trim() || undefined,
      subcategoryId: selectedSubcategoryId || undefined,
    });
    onClose();
  };

  const canSwitchMode =
    !editingFlavor &&
    !editingCategory &&
    !editingSubcategory &&
    (Boolean(onSaveSubcategory) || Boolean(onSaveCategory));

  const isSubmitDisabled =
    mode === 'category'
      ? !catName.trim() || isMaxCategoriesReached
      : mode === 'subcategory'
        ? !subName.trim()
        : !name.trim();

  const modalTitle = resolveModalTitle(language, mode, {
    flavor: editingFlavor,
    category: editingCategory,
    subcategory: editingSubcategory,
  });

  const activeDeleteHandler =
    mode === 'category' && editingCategory
      ? onDeleteCategory
      : mode === 'subcategory' && editingSubcategory
        ? onDeleteSubcategory
        : mode === 'aroma' && editingFlavor
          ? onDeleteFlavor
          : undefined;

  const modeTabs: Array<{ id: ModalEntityMode; label: string }> = [
    { id: 'aroma', label: 'Aroma' },
    ...(onSaveCategory ? [{ id: 'category' as const, label: language === 'DE' ? 'Kategorie' : 'Category' }] : []),
    ...(onSaveSubcategory
      ? [{ id: 'subcategory' as const, label: language === 'DE' ? 'Unterkategorie' : 'Subcategory' }]
      : []),
  ];

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={modalTitle}
      headerIcon={<AromaIcon className="w-6 h-6 text-[var(--brass-light)] shrink-0" />}
      closeLabel={t('close')}
      maxWidthClassName="max-w-4xl"
      zIndexClassName="z-[1100]"
    >
      {canSwitchMode && (
        <div className="px-4 sm:px-6 py-2.5 bg-[var(--parchment-bg-alt)]/60 border-b border-[var(--parchment-border)]/60 flex items-center shrink-0">
          <div className={cn('grid gap-2 w-full p-1 rounded-xl bg-black/5 border border-[var(--parchment-border)]/40', modeTabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
            {modeTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={cn(
                  'flex items-center justify-center py-2 px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-display font-bold transition-all cursor-pointer truncate',
                  mode === tab.id
                    ? 'bg-[var(--wood-selection)] text-white shadow-xs'
                    : 'text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-[var(--pub-bg-panel)]'
                )}
              >
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="p-6 flex-1 overflow-y-auto flex flex-col gap-6">
        {mode === 'category' ? (
          <CategoryFormTab
            catName={catName}
            onCatNameChange={setCatName}
            catColor={catColor}
            onCatColorChange={setCatColor}
            catEmoji={catEmoji}
            onCatEmojiChange={setCatEmoji}
            activeCategoryCount={activeCategoryCount}
            isMaxCategoriesReached={isMaxCategoriesReached}
          />
        ) : mode === 'subcategory' ? (
          <SubcategoryFormTab
            subName={subName}
            onSubNameChange={setSubName}
            subCategoryId={subCategoryId}
            onSubCategoryIdChange={setSubCategoryId}
            subEmoji={subEmoji}
            onSubEmojiChange={setSubEmoji}
            effectiveTaxonomy={effectiveTaxonomy}
          />
        ) : (
          <AromaFormTab
            name={name}
            onNameChange={setName}
            description={description}
            onDescriptionChange={setDescription}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={handleCategorySelectForAroma}
            selectedSubcategoryId={selectedSubcategoryId}
            onSelectSubcategory={setSelectedSubcategoryId}
            subcategoriesForCurrentCategory={subcategoriesForCurrentCategory}
            effectiveTaxonomy={effectiveTaxonomy}
            activeColor={activeColor}
            hasCustomColor={Boolean(customColor)}
            onSelectColor={setCustomColor}
            onResetColor={() => setCustomColor(null)}
            emoji={emoji}
            onEmojiChange={setEmoji}
          />
        )}

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--parchment-divider)] shrink-0">
          <div>
            {activeDeleteHandler && (
              <button
                type="button"
                onClick={activeDeleteHandler}
                title={t('deleteAction')}
                aria-label={t('deleteAction')}
                className="w-10 h-10 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-all flex items-center justify-center shadow-2xs active:scale-95 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[var(--parchment-border)] text-xs sm:text-sm font-display tracking-wide font-semibold text-[var(--sepia-text)] hover:bg-black/5 transition-colors cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitDisabled}
              className={cn(
                'px-6 py-2 rounded-lg bg-[var(--wood-selection)] text-white text-xs sm:text-sm font-display tracking-wide font-bold shadow-md transition-all flex items-center justify-center cursor-pointer',
                isSubmitDisabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.02] active:scale-[0.98]'
              )}
            >
              <span>{submitLabel || t('saveAction')}</span>
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
