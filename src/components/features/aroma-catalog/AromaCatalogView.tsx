'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  DEFAULT_CATEGORY_COLOR,
  MIN_FLAVOR_CATEGORIES,
  RADAR_DIMENSION_COLORS,
  type FlavorCategory,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import type {
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
} from '@/types/spirit.types';
import { useLanguage } from '@/context/LanguageContext';
import { CustomFlavorModal } from '@/components/features/flavor-tags/CustomFlavorModal';
import { useMultiSelect } from '@/hooks/useMultiSelect';
import { Edit3, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  INITIAL_MODAL_EDIT_STATE,
  buildCategoryFolders,
  createEditCategoryModalState,
  createEditRowModalState,
  summarizeSelectedAromas,
  type AromaCatalogViewProps,
  type CatalogModalEditState,
  type DraggedAroma,
  type InspectorTarget,
  type UnifiedAromaRow,
} from './aroma-catalog.types';
import { useAromaCatalog } from './useAromaCatalog';
import { AromaCategoryFilterBar } from './AromaCategoryFilterBar';
import { AromaRow } from './AromaRow';
import { AromaUsageModal } from './AromaUsageModal';
import { AromaDeleteDialogs } from './AromaDeleteDialogs';

export type { AromaDeleteSource } from '@/lib/flavor-matching';
export type { UnifiedAromaRow, AromaCatalogViewProps };
export {
  doesTagMatchDescriptor,
  doesTagMatchCustomFlavor,
  doesTagMatchAromaSource,
  purgeDeletedAromasFromSpirit,
} from '@/lib/flavor-matching';

export function AromaCatalogView({
  journals,
  searchQuery = '',
  isCreateOpen,
  onOpenCreate,
  onCloseCreate,
  onNavigateToSpirit,
  onSelectModeChange,
}: AromaCatalogViewProps) {
  const { language, t } = useLanguage();
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [categoryPendingDelete, setCategoryPendingDelete] = useState<FlavorCategory | null>(null);
  const [subcategoryPendingDelete, setSubcategoryPendingDelete] = useState<CustomFlavorSubcategory | null>(null);
  const [modalState, setModalState] = useState<CatalogModalEditState>(INITIAL_MODAL_EDIT_STATE);
  const [draggedAroma, setDraggedAroma] = useState<DraggedAroma | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [inspectedAroma, setInspectedAroma] = useState<InspectorTarget | null>(null);

  const catalog = useAromaCatalog({ journals, searchQuery, selectedCategoryId });
  const multiSelect = useMultiSelect(onSelectModeChange);
  const { isSelectMode, selectedIds, confirmBulkDelete, setConfirmBulkDelete } = multiSelect;

  const handleCloseModal = useCallback(() => {
    setModalState(INITIAL_MODAL_EDIT_STATE);
    onCloseCreate();
  }, [onCloseCreate]);

  const handleSaveFlavor = async (saved: CustomFlavorDescriptor) => {
    const { editingStandardDesc, editingFlavor } = modalState;
    handleCloseModal();
    await catalog.saveFlavor(saved, editingStandardDesc, editingFlavor);
  };

  const handleSaveCategory = async (cat: CustomFlavorCategory) => {
    const wasEditing = Boolean(modalState.editingCategory);
    handleCloseModal();
    await catalog.saveCategory(cat, wasEditing);
  };

  const handleSaveSubcategory = async (sub: CustomFlavorSubcategory) => {
    const wasEditing = Boolean(modalState.editingSubcategory);
    handleCloseModal();
    await catalog.saveSubcategory(sub, wasEditing);
  };

  const openEditRow = useCallback(
    (row: UnifiedAromaRow, catId?: string) => {
      setModalState(createEditRowModalState(row, catId));
      onOpenCreate();
    },
    [onOpenCreate]
  );

  const openEditCategory = (cat: FlavorCategory) => {
    setModalState(createEditCategoryModalState(cat, language));
    onOpenCreate();
  };

  const openEditSubcategory = (sub: CustomFlavorSubcategory) => {
    setModalState({ ...INITIAL_MODAL_EDIT_STATE, initialMode: 'subcategory', editingSubcategory: sub });
    onOpenCreate();
  };

  const handleDragEnd = useCallback(() => {
    setDraggedAroma(null);
    setDragOverTarget(null);
  }, []);

  const handleDropIntoSubcategory = (targetCategoryId: string, targetSubcategoryId?: string) => {
    if (draggedAroma?.categoryId === targetCategoryId) {
      catalog.moveAromaToSubcategory(draggedAroma.id, draggedAroma.isCustom, targetSubcategoryId);
    }
    handleDragEnd();
  };

  const { selectedAromaRows, affectedSpiritsCount } = useMemo(
    () => summarizeSelectedAromas(selectedIds, catalog.allRowsMap),
    [selectedIds, catalog.allRowsMap]
  );

  const confirmDeleteSelectedAromas = async () => {
    setConfirmBulkDelete(false);
    multiSelect.exitSelectMode();
    await catalog.deleteAromas(selectedAromaRows);
  };

  const confirmDeleteCategory = async () => {
    if (!categoryPendingDelete) return;
    const target = categoryPendingDelete;
    if (selectedCategoryId === target.id) setSelectedCategoryId('all');
    setCategoryPendingDelete(null);
    await catalog.deleteCategory(target);
  };

  const confirmDeleteSubcategory = () => {
    if (!subcategoryPendingDelete) return;
    catalog.deleteSubcategory(subcategoryPendingDelete);
    setSubcategoryPendingDelete(null);
  };

  const handleEditFromSelectMode = () => {
    const [id] = selectedIds;
    const row = id ? catalog.allRowsMap.get(id) : undefined;
    if (!row) return;
    multiSelect.exitSelectMode();
    openEditRow(row);
  };

  const q = searchQuery.trim().toLowerCase();
  const editFlavorLabel = t('editCustomFlavorTitle');
  const isDE = language === 'DE';

  const renderRowList = (rows: UnifiedAromaRow[], catId: string) => (
    <div className="divide-y divide-[var(--parchment-border)]/50 grid grid-cols-1 md:grid-cols-2 md:divide-y-0">
      {rows.map((row) => (
        <AromaRow
          key={row.id}
          row={row}
          catId={catId}
          isSelectMode={isSelectMode}
          isSelected={selectedIds.has(row.id)}
          isDragging={draggedAroma?.id === row.id}
          editLabel={editFlavorLabel}
          onToggleSelect={multiSelect.toggleSelection}
          onEnterSelectMode={multiSelect.enterSelectMode}
          onTouchStart={multiSelect.handleTouchStart}
          onTouchEnd={multiSelect.handleTouchEnd}
          onCancelLongPress={multiSelect.cancelLongPress}
          onInspect={setInspectedAroma}
          onEdit={openEditRow}
          onDragStartAroma={setDraggedAroma}
          onDragEndAroma={handleDragEnd}
        />
      ))}
    </div>
  );

  const onDeleteEditingFlavor = modalState.editingFlavor
    ? () => {
        const targetId = modalState.editingFlavor!.id;
        handleCloseModal();
        multiSelect.enterSelectMode(targetId);
        setConfirmBulkDelete(true);
      }
    : undefined;

  const onDeleteEditingCategory =
    modalState.editingCategory && catalog.effectiveTaxonomy.length > MIN_FLAVOR_CATEGORIES
      ? () => {
          const targetId = modalState.editingCategory!.id.toLowerCase();
          const targetCat = catalog.effectiveTaxonomy.find((c) => c.id.toLowerCase() === targetId);
          handleCloseModal();
          if (targetCat) setCategoryPendingDelete(targetCat);
        }
      : undefined;

  const onDeleteEditingSubcategory = modalState.editingSubcategory
    ? () => {
        const targetSub = modalState.editingSubcategory;
        handleCloseModal();
        setSubcategoryPendingDelete(targetSub);
      }
    : undefined;

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-2 sm:pt-4 pb-20 animate-fade-in">
      <AromaCategoryFilterBar
        effectiveTaxonomy={catalog.effectiveTaxonomy}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
        isSelectMode={isSelectMode}
        selectedCount={selectedIds.size}
        onEnterSelectMode={() => multiSelect.enterSelectMode()}
        onExitSelectMode={multiSelect.exitSelectMode}
        onEditSelected={handleEditFromSelectMode}
        onRequestDeleteSelected={() => setConfirmBulkDelete(true)}
      />

      <div className="flex flex-col gap-5">
        {catalog.filteredCategories.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center justify-center gap-2 border border-dashed border-[var(--parchment-border)] rounded-2xl bg-[var(--parchment-bg)]">
            <p className="text-sm sm:text-base text-[var(--sepia-muted)] font-body max-w-md">
              {isDE
                ? `Keine passenden Aromen für „${searchQuery}“ gefunden.`
                : `No matching flavors found for "${searchQuery}".`}
            </p>
          </div>
        ) : (
          catalog.filteredCategories.map((cat) => {
            const catColor = cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR;
            const folders = buildCategoryFolders(cat, q, language);
            const catActionLabel = isSelectMode
              ? isDE ? 'Kategorie löschen' : 'Delete Category'
              : isDE ? 'Kategorie bearbeiten' : 'Edit Category';

            return (
              <section key={cat.id} className="rounded-2xl border border-[var(--parchment-border)] bg-[var(--parchment-bg)] shadow-xs">
                <div
                  className="px-4 sm:px-5 py-2.5 sm:py-3 border-b border-[var(--wood-dark)]/80 bg-[var(--wood-dark)] rounded-t-2xl flex items-center justify-between gap-3"
                  style={{ borderLeftWidth: '5px', borderLeftColor: catColor }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {cat.emoji && <span className="text-lg sm:text-xl leading-none shrink-0">{cat.emoji}</span>}
                    <h3 className="font-display font-bold text-sm sm:text-base text-[var(--fab-text)] tracking-wide truncate">
                      {cat.name[language] ?? cat.name.EN}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSelectMode ? (
                      catalog.effectiveTaxonomy.length > MIN_FLAVOR_CATEGORIES && (
                        <button type="button" onClick={() => setCategoryPendingDelete(cat)} title={catActionLabel} aria-label={catActionLabel} className="h-7 px-2 rounded-lg border border-red-300/40 bg-red-500/20 hover:bg-red-500/35 text-white cursor-pointer transition-all active:scale-95 flex items-center justify-center shrink-0">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    ) : (
                      <button type="button" onClick={() => openEditCategory(cat)} title={catActionLabel} aria-label={catActionLabel} className="h-7 px-2 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-[var(--fab-text)] shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center shrink-0">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {!folders ? (
                  cat.rows.length > 0 ? (
                    renderRowList(cat.rows, cat.id)
                  ) : (
                    <div className="px-4 py-4 text-center text-xs text-[var(--sepia-muted)] italic font-body">
                      {isDE ? 'Noch keine Aromen in dieser Kategorie — füge über + ein Aroma hinzu.' : 'No aromas in this category yet — add one via +.'}
                    </div>
                  )
                ) : (
                  <div className="flex flex-col gap-3 p-3 sm:p-4">
                    {folders.map((folder) => {
                      const subActionLabel = isSelectMode
                        ? isDE ? 'Unterkategorie entfernen' : 'Remove Subcategory'
                        : isDE ? 'Unterkategorie bearbeiten' : 'Edit Subcategory';
                      return (
                        <div
                          key={folder.dropKey}
                          onDragOver={(e) => {
                            if (draggedAroma?.categoryId === cat.id) {
                              e.preventDefault();
                              setDragOverTarget(folder.dropKey);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverTarget === folder.dropKey) setDragOverTarget(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropIntoSubcategory(cat.id, folder.targetSubId);
                          }}
                          className={cn(
                            'w-full rounded-xl border bg-[var(--pub-bg-panel)]/45 transition-all',
                            dragOverTarget === folder.dropKey
                              ? 'border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/40 bg-[var(--wood-selection)]/10'
                              : 'border-[var(--parchment-border)]'
                          )}
                        >
                          <div className="px-4 py-2 bg-[var(--pub-bg-alt)]/75 border-b border-[var(--parchment-border)] rounded-t-xl flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {folder.emoji && <span className="text-base leading-none shrink-0">{folder.emoji}</span>}
                              <span className="font-display font-bold text-xs sm:text-sm text-[var(--foreground)] truncate">{folder.title}</span>
                            </div>
                            {folder.sub && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isSelectMode ? (
                                  <button type="button" onClick={() => setSubcategoryPendingDelete(folder.sub)} title={subActionLabel} aria-label={subActionLabel} className="h-7 px-2 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 cursor-pointer transition-all active:scale-95 flex items-center justify-center">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button type="button" onClick={() => { if (folder.sub) openEditSubcategory(folder.sub); }} title={subActionLabel} aria-label={subActionLabel} className="h-7 px-2 rounded-lg border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] hover:bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)] text-[var(--sepia-text)] shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center">
                                    <Edit3 className="w-3.5 h-3.5 text-[var(--sepia-text)]" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                          {folder.rows.length > 0 ? (
                            renderRowList(folder.rows, cat.id)
                          ) : (
                            <div className="px-4 py-3 text-center text-xs text-[var(--sepia-muted)] italic font-body">{folder.emptyHint}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>

      <AromaUsageModal target={inspectedAroma} onClose={() => setInspectedAroma(null)} onNavigateToSpirit={onNavigateToSpirit} />

      <AromaDeleteDialogs
        confirmBulkDelete={confirmBulkDelete}
        selectedAromaRows={selectedAromaRows}
        affectedSpiritsCount={affectedSpiritsCount}
        onConfirmBulkDelete={confirmDeleteSelectedAromas}
        onCancelBulkDelete={() => setConfirmBulkDelete(false)}
        subcategoryPendingDelete={subcategoryPendingDelete}
        onConfirmDeleteSubcategory={confirmDeleteSubcategory}
        onCancelDeleteSubcategory={() => setSubcategoryPendingDelete(null)}
        categoryPendingDelete={categoryPendingDelete}
        onConfirmDeleteCategory={confirmDeleteCategory}
        onCancelDeleteCategory={() => setCategoryPendingDelete(null)}
      />

      <CustomFlavorModal
        isOpen={isCreateOpen}
        onClose={handleCloseModal}
        onSave={handleSaveFlavor}
        onSaveCategory={handleSaveCategory}
        onSaveSubcategory={handleSaveSubcategory}
        onDeleteFlavor={onDeleteEditingFlavor}
        onDeleteCategory={onDeleteEditingCategory}
        onDeleteSubcategory={onDeleteEditingSubcategory}
        customSubcategories={catalog.customSubcategories}
        initialDimension={modalState.preselectedDimension}
        initialCategoryId={modalState.preselectedCategoryId}
        initialMode={modalState.initialMode}
        editingFlavor={modalState.editingFlavor}
        editingCategory={modalState.editingCategory}
        editingSubcategory={modalState.editingSubcategory}
        submitLabel={t('saveCustomFlavorBtn')}
      />
    </div>
  );
}
