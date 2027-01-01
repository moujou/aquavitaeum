import type {
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  FlavorProfile,
  Spirit,
} from '@/types/spirit.types';
import type { JournalWithStats } from '@/hooks/useJournals';
import type { AromaDeleteSource } from '@/lib/flavor-matching';
import {
  DEFAULT_CATEGORY_COLOR,
  RADAR_DIMENSION_COLORS,
  type FlavorCategory,
  type FlavorDescriptor,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import type { Language } from '@/lib/i18n/translations';

export interface AromaCatalogViewProps {
  journals: JournalWithStats[];
  /** Optional preloaded reactive spirit list from useJournals to avoid redundant IndexedDB reads on mount. */
  preloadedSpirits?: Spirit[];
  searchQuery?: string;
  isCreateOpen: boolean;
  onOpenCreate: () => void;
  onCloseCreate: () => void;
  onNavigateToSpirit?: (spiritId: string, journalId: string) => void;
  onSelectModeChange?: (active: boolean) => void;
}

export interface SpiritAromaMatch {
  spirit: Spirit;
  journalName: string;
  inNose: boolean;
  inTaste: boolean;
}

export interface UnifiedAromaRow {
  id: string;
  name: string;
  description?: string;
  subcategoryId?: string;
  emoji: string;
  color: string;
  radarDimension: keyof FlavorProfile;
  matches: SpiritAromaMatch[];
  source: AromaDeleteSource;
}

export interface InspectorTarget {
  name: string;
  color: string;
  emoji?: string;
  matches: SpiritAromaMatch[];
}

export interface DraggedAroma {
  id: string;
  isCustom: boolean;
  categoryId: string;
}

export interface FilteredCategoryGroup extends FlavorCategory {
  rows: UnifiedAromaRow[];
  catSubcategories: CustomFlavorSubcategory[];
  matchingSubIds: Set<string>;
  totalItems: number;
}

export interface CatalogModalEditState {
  editingFlavor: CustomFlavorDescriptor | null;
  editingStandardDesc: FlavorDescriptor | null;
  editingCategory: CustomFlavorCategory | null;
  editingSubcategory: CustomFlavorSubcategory | null;
  preselectedDimension?: keyof FlavorProfile;
  preselectedCategoryId?: string;
  initialMode: 'aroma' | 'category' | 'subcategory';
}

export const INITIAL_MODAL_EDIT_STATE: CatalogModalEditState = {
  editingFlavor: null,
  editingStandardDesc: null,
  editingCategory: null,
  editingSubcategory: null,
  preselectedDimension: undefined,
  preselectedCategoryId: undefined,
  initialMode: 'aroma',
};

export function createEditRowModalState(
  row: UnifiedAromaRow,
  catId?: string
): CatalogModalEditState {
  if (row.source.type === 'custom') {
    const cf = row.source.cf;
    return {
      ...INITIAL_MODAL_EDIT_STATE,
      editingFlavor: { ...cf, categoryId: cf.categoryId ?? catId },
      preselectedDimension: cf.radarDimension,
      preselectedCategoryId: cf.categoryId ?? catId,
    };
  }
  const desc = row.source.desc;
  return {
    ...INITIAL_MODAL_EDIT_STATE,
    editingFlavor: {
      id: desc.id,
      name: row.name,
      radarDimension: desc.radarDimension,
      categoryId: desc.categoryId ?? catId,
      emoji: row.emoji,
      color: row.color,
      description: row.description,
      subcategoryId: row.subcategoryId,
    },
    editingStandardDesc: desc,
    preselectedDimension: desc.radarDimension,
    preselectedCategoryId: desc.categoryId ?? catId,
  };
}

export function createEditCategoryModalState(
  cat: FlavorCategory,
  language: Language
): CatalogModalEditState {
  return {
    ...INITIAL_MODAL_EDIT_STATE,
    initialMode: 'category',
    editingCategory: {
      id: cat.id,
      name: cat.name[language] ?? cat.name.DE,
      emoji: cat.emoji,
      color: cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR,
      radarDimension: cat.radarDimension,
    },
  };
}

export interface CategoryFolderItem {
  dropKey: string;
  targetSubId?: string;
  emoji?: string;
  title: string;
  rows: UnifiedAromaRow[];
  emptyHint: string;
  sub: CustomFlavorSubcategory | null;
}

export function buildCategoryFolders(
  cat: FilteredCategoryGroup,
  q: string,
  language: Language
): CategoryFolderItem[] | null {
  if (cat.catSubcategories.length === 0) return null;

  const isDE = language === 'DE';
  const uncategorizedRows = cat.rows.filter((r) => !r.subcategoryId);
  const folders: CategoryFolderItem[] = [];

  if (!q || uncategorizedRows.length > 0) {
    folders.push({
      dropKey: `general_${cat.id}`,
      targetSubId: undefined,
      emoji: cat.emoji,
      title: isDE ? 'Allgemein' : 'General',
      rows: uncategorizedRows,
      emptyHint: isDE ? 'Ziehe allgemeine Aromen hierher' : 'Drag general aromas here',
      sub: null,
    });
  }

  for (const sub of cat.catSubcategories) {
    const subRows = cat.rows.filter((r) => r.subcategoryId === sub.id);
    if (q && subRows.length === 0 && !cat.matchingSubIds.has(sub.id)) continue;
    folders.push({
      dropKey: sub.id,
      targetSubId: sub.id,
      emoji: sub.emoji,
      title: sub.name,
      rows: subRows,
      emptyHint: isDE
        ? 'Ziehe Aromen hierher oder weise sie über ✏️ zu'
        : 'Drag aromas here or assign via ✏️',
      sub,
    });
  }

  return folders;
}

export function summarizeSelectedAromas(
  selectedIds: ReadonlySet<string>,
  allRowsMap: ReadonlyMap<string, UnifiedAromaRow>
): { selectedAromaRows: UnifiedAromaRow[]; affectedSpiritsCount: number } {
  const selectedAromaRows: UnifiedAromaRow[] = [];
  const spiritIds = new Set<string>();
  selectedIds.forEach((id) => {
    const row = allRowsMap.get(id);
    if (!row) return;
    selectedAromaRows.push(row);
    row.matches.forEach((m) => spiritIds.add(m.spirit.id));
  });
  return { selectedAromaRows, affectedSpiritsCount: spiritIds.size };
}
