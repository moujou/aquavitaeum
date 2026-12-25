import { useState, useCallback, useRef, useEffect } from 'react';
import { Spirit, FlavorProfile } from '@/types/spirit.types';
import type { SpiritApplyMode } from '@/types/scan.types';
import {
  createBlankSpirit,
  deduplicateTags,
  scoreToStars,
  formatSpiritProvenance,
} from '@/lib/spirit-utils';
import { SpiritAnalysisResult } from '@/services/ai-assistant-service';
import {
  applyScanResultToSpirit,
  extractScanSuggestedTags,
} from '@/lib/scan/apply-scan-result';
import { registerCustomFlavorIfMissing } from '@/lib/taxonomy/flavor-taxonomy-service';

export function useTastingCardForm(
  initialSpirit?: Spirit,
  onSave?: (spirit: Spirit) => void,
  onDelete?: (id: string) => void
) {
  const [spirit, setSpirit] = useState<Spirit>(initialSpirit ?? createBlankSpirit());
  const [saved, setSaved] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSpiritRef = useRef<Spirit | null>(null);
  const onSaveRef = useRef(onSave);
  const prevSpiritIdRef = useRef<string | null>(initialSpirit?.id ?? null);
  const spiritRef = useRef<Spirit>(spirit);

  useEffect(() => {
    spiritRef.current = spirit;
  }, [spirit]);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  const cleanSpiritForSave = useCallback(
    (s: Spirit): Spirit => ({
      ...s,
      flavorTags: deduplicateTags(s.flavorTags),
      starRating: scoreToStars(s.rating100),
    }),
    []
  );

  // Sync state and flush old modifications if initialSpirit changes (e.g. user selected different card)
  useEffect(() => {
    if (initialSpirit) {
      const isDifferentSpirit = prevSpiritIdRef.current !== initialSpirit.id;

      if (isDifferentSpirit) {
        if (pendingSpiritRef.current) {
          onSaveRef.current?.(cleanSpiritForSave(pendingSpiritRef.current));
        }
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        pendingSpiritRef.current = null;
        spiritRef.current = initialSpirit;
        setSpirit(initialSpirit);
        setSaved(true);
        prevSpiritIdRef.current = initialSpirit.id;
      } else if (!pendingSpiritRef.current) {
        spiritRef.current = initialSpirit;
        setSpirit(initialSpirit);
        setSaved(true);
      }
    }
  }, [initialSpirit, cleanSpiritForSave]);

  // Save instantly on unmount if there are pending changes
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (pendingSpiritRef.current) {
        onSaveRef.current?.(cleanSpiritForSave(pendingSpiritRef.current));
      }
    };
  }, [cleanSpiritForSave]);

  const triggerSave = useCallback(
    (updatedSpirit: Spirit) => {
      pendingSpiritRef.current = updatedSpirit;
      setSaved(false);

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        if (pendingSpiritRef.current) {
          onSave?.(cleanSpiritForSave(pendingSpiritRef.current));
          setSaved(true);
          pendingSpiritRef.current = null;
        }
      }, 1000);
    },
    [onSave, cleanSpiritForSave]
  );

  const update = useCallback(
    <K extends keyof Spirit>(key: K, value: Spirit[K]) => {
      const prev = spiritRef.current;
      const nextSpirit = { ...prev, [key]: value };

      // Auto-thumbnail logic
      if (key === 'images') {
        const imgs = value as string[];
        if (imgs.length > 0) {
          if (!prev.thumbnailImage || !imgs.includes(prev.thumbnailImage)) {
            nextSpirit.thumbnailImage = imgs[0];
          }
        } else {
          nextSpirit.thumbnailImage = undefined;
        }
      }

      spiritRef.current = nextSpirit;
      setSpirit(nextSpirit);
      triggerSave(nextSpirit);
    },
    [triggerSave]
  );

  const updateProfile = useCallback(
    (profile: 'noseProfile' | 'tasteProfile', key: keyof FlavorProfile, value: number) => {
      const prev = spiritRef.current;
      const nextSpirit = {
        ...prev,
        [profile]: { ...prev[profile], [key]: value },
      };
      spiritRef.current = nextSpirit;
      setSpirit(nextSpirit);
      triggerSave(nextSpirit);
    },
    [triggerSave]
  );

  const handleSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    onSave?.(cleanSpiritForSave(spiritRef.current));
    setSaved(true);
    pendingSpiritRef.current = null;
  }, [onSave, cleanSpiritForSave]);

  const handleReset = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    const next = initialSpirit ?? createBlankSpirit();
    spiritRef.current = next;
    setSpirit(next);
    setSaved(true);
    pendingSpiritRef.current = null;
  }, [initialSpirit]);

  const confirmDelete = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setShowDeleteModal(false);
    onDelete?.(spiritRef.current.id);
    pendingSpiritRef.current = null;
  }, [onDelete]);

  const importSpirit = useCallback(
    (imported: Spirit) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      const prev = spiritRef.current;
      const merged: Spirit = {
        ...imported,
        id: prev.id,
        journalId: prev.journalId,
        updatedAt: new Date().toISOString(),
      };
      spiritRef.current = merged;
      setSpirit(merged);
      onSave?.(merged);
      setSaved(true);
      pendingSpiritRef.current = null;
    },
    [onSave]
  );

  const applyScanResult = useCallback(
    (result: SpiritAnalysisResult, uploadedImage?: string, mode: SpiritApplyMode = 'facts-only') => {
      for (const { tag, dimension } of extractScanSuggestedTags(result, mode)) {
        registerCustomFlavorIfMissing(tag, dimension);
      }
      const nextSpirit = applyScanResultToSpirit(spiritRef.current, result, uploadedImage, mode, {
        isNewNote: false,
      });
      spiritRef.current = nextSpirit;
      setSpirit(nextSpirit);
      triggerSave(nextSpirit);
    },
    [triggerSave]
  );

  const stars = scoreToStars(spirit.rating100);
  const displayName = spirit.name.trim() || 'Untitled Spirit Note';
  const subtitleLocation = formatSpiritProvenance(spirit);

  return {
    spirit,
    saved,
    showDeleteModal,
    setShowDeleteModal,
    stars,
    displayName,
    subtitleLocation,
    update,
    updateProfile,
    importSpirit,
    applyScanResult,
    handleSave,
    handleReset,
    confirmDelete,
  };
}
