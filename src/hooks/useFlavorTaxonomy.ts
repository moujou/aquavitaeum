import { useSyncExternalStore } from 'react';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';
import {
  getEffectiveFlavorTaxonomy,
  type FlavorCategory,
} from '@/lib/taxonomy/flavor-taxonomy-service';

const subscribe = (listener: () => void) => aromaCatalogStore.subscribe(listener);

/**
 * Reactive hook backed by `useSyncExternalStore` that returns the cached effective
 * flavor taxonomy and automatically re-renders when any custom aroma, override,
 * category, or subcategory mutates — replacing `void dep` cache-busting hacks.
 */
export function useFlavorTaxonomy(): FlavorCategory[] {
  return useSyncExternalStore(subscribe, getEffectiveFlavorTaxonomy, getEffectiveFlavorTaxonomy);
}
