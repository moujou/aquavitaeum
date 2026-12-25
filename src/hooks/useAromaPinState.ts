import {
  useReducer,
  useCallback,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
} from 'react';

export type SensoryFilterMode = 'both' | 'nose' | 'taste';

export interface HoveredAromaNode {
  type: 'category' | 'subcategory' | 'descriptor';
  categoryId: string;
  categoryName: string;
  categoryEmoji: string;
  subcategoryName?: string;
  tagName?: string;
  score?: number;
  tagCount?: number;
  color?: string;
}

export function isTouchOrMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < 768) return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none), (pointer: coarse)').matches
  ) {
    return true;
  }
  return false;
}

function subscribeToViewportResize(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('resize', callback);
  return () => window.removeEventListener('resize', callback);
}

const getServerMobileSnapshot = () => false;

export function useIsMobileViewport(): boolean {
  return useSyncExternalStore(
    subscribeToViewportResize,
    isTouchOrMobileViewport,
    getServerMobileSnapshot
  );
}

interface AromaPinState {
  pinnedNode: HoveredAromaNode | null;
  hoveredNode: HoveredAromaNode | null;
}

type AromaPinAction =
  | { type: 'TOGGLE_PIN'; node: HoveredAromaNode }
  | { type: 'SET_HOVER'; node: HoveredAromaNode | null }
  | { type: 'CLEAR' };

const INITIAL_PIN_STATE: AromaPinState = {
  pinnedNode: null,
  hoveredNode: null,
};

function aromaPinReducer(state: AromaPinState, action: AromaPinAction): AromaPinState {
  switch (action.type) {
    case 'SET_HOVER':
      return {
        ...state,
        hoveredNode: action.node,
      };

    case 'CLEAR':
      if (state.pinnedNode === null && state.hoveredNode === null) {
        return state;
      }
      return INITIAL_PIN_STATE;

    case 'TOGGLE_PIN': {
      const { node } = action;
      const prev = state.pinnedNode;

      if (!prev) {
        return { ...state, pinnedNode: node };
      }

      // 1. Clicking the same category that is currently active (at category or descriptor level) toggles OFF
      if (node.type === 'category') {
        if (prev.categoryId === node.categoryId) {
          return INITIAL_PIN_STATE;
        }
        return { ...state, pinnedNode: node };
      }

      // 2. Clicking a descriptor that is already selected steps back to category level
      if (node.type === 'descriptor') {
        if (
          prev.type === 'descriptor' &&
          prev.tagName === node.tagName &&
          prev.categoryId === node.categoryId
        ) {
          return {
            pinnedNode: {
              type: 'category',
              categoryId: node.categoryId,
              categoryName: node.categoryName,
              categoryEmoji: node.categoryEmoji,
              score: node.score,
              color: node.color,
            },
            hoveredNode: null,
          };
        }
        return { ...state, pinnedNode: node };
      }

      // 3. Fallback matching (e.g. subcategory)
      if (
        prev.type === node.type &&
        prev.categoryId === node.categoryId &&
        prev.subcategoryName === node.subcategoryName &&
        prev.tagName === node.tagName
      ) {
        return INITIAL_PIN_STATE;
      }
      return { ...state, pinnedNode: node };
    }
  }
}

export function useAromaPinState() {
  const [state, dispatch] = useReducer(aromaPinReducer, INITIAL_PIN_STATE);

  const setHoveredNode = useCallback((node: HoveredAromaNode | null) => {
    if (node !== null && isTouchOrMobileViewport()) return;
    dispatch({ type: 'SET_HOVER', node });
  }, []);

  const togglePin = useCallback((node: HoveredAromaNode, e?: ReactMouseEvent) => {
    e?.stopPropagation();
    dispatch({ type: 'TOGGLE_PIN', node });
  }, []);

  const clearSelection = useCallback(() => {
    dispatch({ type: 'CLEAR' });
  }, []);

  const activeNode = state.hoveredNode || state.pinnedNode;

  return {
    pinnedNode: state.pinnedNode,
    hoveredNode: state.hoveredNode,
    activeNode,
    togglePin,
    setHoveredNode,
    clearSelection,
  };
}
