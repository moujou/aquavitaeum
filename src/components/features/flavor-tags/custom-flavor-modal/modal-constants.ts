import { DEFAULT_CATEGORY_COLOR } from '@/data/spirit-flavor-taxonomy';
import type {
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  FlavorProfile,
} from '@/types/spirit.types';
import type { FlavorCategory } from '@/lib/taxonomy/flavor-taxonomy-service';
import type { Language } from '@/lib/i18n/translations';

export { DEFAULT_CATEGORY_COLOR };

export type ModalEntityMode = 'aroma' | 'category' | 'subcategory';

export function buildEntitySlugId(prefix: string, rawName: string): string {
  const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return `${prefix}_${slug}_${crypto.randomUUID().slice(0, 8)}`;
}

export function resolveModalTitle(
  language: Language,
  mode: ModalEntityMode,
  editing: {
    flavor: CustomFlavorDescriptor | null;
    category: CustomFlavorCategory | null;
    subcategory: CustomFlavorSubcategory | null;
  }
): string {
  const isDE = language === 'DE';
  if (editing.category) return isDE ? 'Kategorie bearbeiten' : 'Edit Category';
  if (editing.subcategory) return isDE ? 'Unterkategorie bearbeiten' : 'Edit Subcategory';
  if (editing.flavor) return isDE ? 'Aroma bearbeiten' : 'Edit Aroma';
  if (mode === 'category') return isDE ? 'Kategorie erstellen' : 'Create Category';
  if (mode === 'subcategory') return isDE ? 'Unterkategorie erstellen' : 'Create Subcategory';
  return isDE ? 'Aroma hinzufügen' : 'Add Aroma';
}

export function findMatchingCategory(
  taxonomy: FlavorCategory[],
  categoryId?: string
): FlavorCategory | undefined {
  if (!categoryId) return undefined;
  const target = categoryId.toLowerCase();
  return taxonomy.find((c) => c.id.toLowerCase() === target);
}

export function computeDialogKeyAndMode(params: {
  editingCategory?: CustomFlavorCategory | null;
  editingSubcategory?: CustomFlavorSubcategory | null;
  editingFlavor?: CustomFlavorDescriptor | null;
  initialMode?: ModalEntityMode;
  initialName?: string;
  initialDimension?: keyof FlavorProfile;
  initialCategoryId?: string;
}): { dialogKey: string; resolvedInitialMode: ModalEntityMode } {
  const {
    editingCategory,
    editingSubcategory,
    editingFlavor,
    initialMode = 'aroma',
    initialName = '',
    initialDimension,
    initialCategoryId,
  } = params;

  if (editingCategory) {
    return { dialogKey: `edit_cat_${editingCategory.id}`, resolvedInitialMode: 'category' };
  }
  if (editingSubcategory) {
    return { dialogKey: `edit_sub_${editingSubcategory.id}`, resolvedInitialMode: 'subcategory' };
  }
  if (editingFlavor) {
    return { dialogKey: `edit_aroma_${editingFlavor.id}`, resolvedInitialMode: 'aroma' };
  }
  return {
    dialogKey: `new_${initialMode}_${initialName}_${initialDimension ?? ''}_${initialCategoryId ?? ''}`,
    resolvedInitialMode: initialMode,
  };
}

export const EMOJI_QUICK_PICKS: readonly string[] = [
  // Orchard, Stone Fruit, Citrus & Melons
  '🍏', '🍎', '🍐', '🍑', '🍒', '🍋', '🍊', '🍈', '🍉', '🍇', '🍅', '🫒', '🥑',
  // Berries & Tropical Fruits
  '🍓', '🫐', '🥭', '🍍', '🥥', '🥝', '🍌',
  // Sweets, Honey, Caramel, Candy & Desserts
  '🍯', '🍬', '🍭', '🍮', '🍦', '🍧', '🍨', '🍩', '🍪', '🎂', '🍰', '🧁', '🥧', '🍫', '🍿', '🍡', '🥮',
  // Bakery, Bread, Grain, Malt & Cereal
  '🌾', '🌽', '🍞', '🥐', '🥖', '🫓', '🥨', '🥯', '🥞', '🧇', '🥣', '🍚', '🍘',
  // Coffee, Tea, Cocoa, Wine, Spirits & Drinks
  '☕', '🍵', '🫖', '🧋', '🍶', '🍾', '🍷', '🍸', '🍹', '🍺', '🍻', '🥂', '🥃', '🫗', '🥛', '🧃', '🧉', '🧊',
  // Nuts, Seeds, Roast & Cask Wood
  '🌰', '🥜', '🫘', '🪵', '🌳', '🌲', '🌴', '🎋', '🎍', '🛢️', '📦',
  // Spices, Pepper, Roots & Vegetables
  '🌶️', '🫚', '🧄', '🧅', '🫑', '🫛', '🥕', '🥔', '🍠', '🍆', '🥒', '🥬', '🥦', '🍄',
  // Herbs, Leaves, Grass, Floral & Botanicals
  '🌿', '🌱', '☘️', '🍀', '🍃', '🍂', '🍁', '🌸', '💮', '🏵️', '🌹', '🥀', '🌺', '🌻', '🌼', '🌷', '🪻', '🪷', '🌵',
  // Fire, Smoke, Peat, Ash, Medicinal & Lab
  '🔥', '💨', '🏕️', '🌋', '⚡', '🕯️', '🪔', '🧪', '💊', '🩹', '🧴', '🧼', '🧽',
  // Leather, Wax, Bees, Parchment & Vintage
  '👞', '🥾', '👜', '📜', '📖', '🐝', '🧶', '🧵', '🧺',
  // Savory, Meaty, Dairy & Umami
  '🥩', '🥓', '🍖', '🍗', '🧀', '🧈', '🥚', '🍳', '🍲', '🥘', '🫕', '🥣', '🥫',
  // Maritime, Sea, Salt, Mineral & Weather
  '🌊', '💧', '💦', '🧂', '🦪', '🐚', '🦀', '🦞', '🦐', '🦑', '🐟', '⚓', '🪨', '⛰️', '🌧️', '🌫️',
];

export interface ColorSwatch {
  label: string;
  value: string;
}

export const COLOR_SWATCHES: readonly ColorSwatch[] = [
  { label: 'Flame Smoke', value: '#E65100' },
  { label: 'Crimson Berry', value: '#D81B60' },
  { label: 'Warm Amber', value: '#F57C00' },
  { label: 'Golden Honey', value: '#C59B27' },
  { label: 'Clover Green', value: '#2E945D' },
  { label: 'Forest Olive', value: '#558B2F' },
  { label: 'Coastal Teal', value: '#00796B' },
  { label: 'Lavender', value: '#8E24AA' },
  { label: 'Burgundy', value: '#880E4F' },
  { label: 'Dark Cocoa', value: '#3E2723' },
  { label: 'Toasted Oak', value: '#6D4C41' },
  { label: 'Smoke Slate', value: '#4F565C' },
];
