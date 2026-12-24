import { useState, useCallback, useRef, useEffect } from 'react';
import { Spirit, FlavorProfile } from '@/types/spirit.types';
import {
  createBlankSpirit,
  deduplicateTags,
  scoreToStars,
  formatSpiritProvenance,
  formatCombinedScanNotes,
  buildInitialFinishCurves,
} from '@/lib/spirit-utils';
import { SpiritAnalysisResult } from '@/services/ai-assistant-service';
import { SpiritApplyMode } from '@/components/features/scanner/SpiritScanModal';
import { registerCustomFlavorIfMissing } from '@/data/spirit-flavor-taxonomy';

export function useTastingCardForm(
  initialSpirit?: Spirit,
  onSave?: (spirit: Spirit) => void,
  onDelete?: (id: string) => void,
) {
  const [spirit, setSpirit] = useState<Spirit>(initialSpirit ?? createBlankSpirit());
  const [saved, setSaved] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pendingSpiritRef = useRef<Spirit | null>(null);
  const onSaveRef = useRef(onSave);
  const prevSpiritIdRef = useRef<string | null>(initialSpirit?.id ?? null);

  // Keep onSave callback reference updated dynamically
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Sync state and flush old modifications if initialSpirit changes (e.g. user selected different card)
  useEffect(() => {
    if (initialSpirit) {
      const isDifferentSpirit = prevSpiritIdRef.current !== initialSpirit.id;

      if (isDifferentSpirit) {
        // Flush pending changes of the previous spirit
        if (pendingSpiritRef.current) {
          const cleaned: Spirit = {
            ...pendingSpiritRef.current,
            flavorTags: deduplicateTags(pendingSpiritRef.current.flavorTags),
            starRating: scoreToStars(pendingSpiritRef.current.rating100),
          };
          onSaveRef.current?.(cleaned);
        }
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        pendingSpiritRef.current = null;
        setSpirit(initialSpirit);
        setSaved(true);
        prevSpiritIdRef.current = initialSpirit.id;
      } else {
        // Same spirit: Only overwrite local state with parent changes if there are no local unsaved edits
        if (!pendingSpiritRef.current) {
          setSpirit(initialSpirit);
          setSaved(true);
        }
      }
    }
  }, [initialSpirit]);

  // Save instantly on unmount if there are pending changes
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (pendingSpiritRef.current) {
        const cleaned: Spirit = {
          ...pendingSpiritRef.current,
          flavorTags: deduplicateTags(pendingSpiritRef.current.flavorTags),
          starRating: scoreToStars(pendingSpiritRef.current.rating100),
        };
        onSaveRef.current?.(cleaned);
      }
    };
  }, []); // True unmount only

  const triggerSave = useCallback((updatedSpirit: Spirit) => {
    pendingSpiritRef.current = updatedSpirit;
    setSaved(false);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      if (pendingSpiritRef.current) {
        const cleaned: Spirit = {
          ...pendingSpiritRef.current,
          flavorTags: deduplicateTags(pendingSpiritRef.current.flavorTags),
          starRating: scoreToStars(pendingSpiritRef.current.rating100),
        };
        onSave?.(cleaned);
        setSaved(true);
        pendingSpiritRef.current = null;
      }
    }, 1000);
  }, [onSave]);

  const update = useCallback(<K extends keyof Spirit>(key: K, value: Spirit[K]) => {
    setSpirit((prev) => {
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

      triggerSave(nextSpirit);
      return nextSpirit;
    });
    setSaved(false);
  }, [triggerSave]);

  const updateProfile = useCallback(
    (profile: 'noseProfile' | 'tasteProfile', key: keyof FlavorProfile, value: number) => {
      setSpirit((prev) => {
        const nextSpirit = {
          ...prev,
          [profile]: { ...prev[profile], [key]: value },
        };
        triggerSave(nextSpirit);
        return nextSpirit;
      });
      setSaved(false);
    },
    [triggerSave],
  );

  const handleSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    const cleaned: Spirit = {
      ...spirit,
      flavorTags: deduplicateTags(spirit.flavorTags),
      starRating: scoreToStars(spirit.rating100),
    };
    onSave?.(cleaned);
    setSaved(true);
    pendingSpiritRef.current = null;
  }, [spirit, onSave]);

  const handleReset = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSpirit(initialSpirit ?? createBlankSpirit());
    setSaved(true);
    pendingSpiritRef.current = null;
  }, [initialSpirit]);

  const confirmDelete = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setShowDeleteModal(false);
    onDelete?.(spirit.id);
    pendingSpiritRef.current = null;
  }, [spirit.id, onDelete]);

  const importSpirit = useCallback((imported: Spirit) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    const merged: Spirit = {
      ...imported,
      id: spirit.id, // Preserve current card ID
      journalId: spirit.journalId, // Preserve current journal ID
      updatedAt: new Date().toISOString(),
    };
    setSpirit(merged);
    onSave?.(merged);
    setSaved(true);
    pendingSpiritRef.current = null;
  }, [spirit.id, spirit.journalId, onSave]);

  const applyScanResult = useCallback(
    (result: SpiritAnalysisResult, uploadedImage?: string, mode: SpiritApplyMode = 'facts-only') => {
      setSpirit((prev) => {
        let updatedImages = prev.images ? [...prev.images] : [];
        let updatedThumbnail = prev.thumbnailImage;

        if (uploadedImage && !updatedImages.includes(uploadedImage)) {
          updatedImages = [uploadedImage, ...updatedImages];
          if (!updatedThumbnail) {
            updatedThumbnail = uploadedImage;
          }
        }

        const detectedCaskFinish =
          result.caskFinish ||
          (result.caskTypes && result.caskTypes.length > 0 ? result.caskTypes.join(', ') : prev.finish);

        const nextSpirit: Spirit = {
          ...prev,
          name: result.name || prev.name,
          distillery: result.distillery || prev.distillery,
          bottler: result.bottler || prev.bottler,
          region: result.region || prev.region,
          spiritType: result.spiritType || prev.spiritType,
          abv: result.abv || prev.abv,
          age: result.age !== undefined ? result.age : prev.age,
          volumeMl: result.volumeMl !== undefined ? result.volumeMl : (prev.volumeMl || 700),
          caskNo: result.caskNo || prev.caskNo,
          characteristics:
            result.characteristics && result.characteristics.length > 0
              ? result.characteristics
              : prev.characteristics,
          colour: result.colour || prev.colour,
          glance: result.glance && result.glance.length > 0 ? result.glance : prev.glance,
          finish: detectedCaskFinish,
          finishCharacter:
            result.finishCharacter && result.finishCharacter.length > 0
              ? result.finishCharacter
              : prev.finishCharacter,
          servingNotes: result.servingNotes || prev.servingNotes,
          barRole: result.barRole && result.barRole.length > 0 ? result.barRole : prev.barRole,
          images: updatedImages,
          thumbnailImage: updatedThumbnail,
          updatedAt: new Date().toISOString(),
        };

        if (mode === 'full') {
          const combinedNotes = formatCombinedScanNotes(result);
          if (combinedNotes) {
            nextSpirit.finishNotes = combinedNotes;
          }
          if (result.suggestedNoseTags && result.suggestedNoseTags.length > 0) {
            result.suggestedNoseTags.forEach((tag) => {
              const dim = result.suggestedNoseTagDimensions?.[tag];
              registerCustomFlavorIfMissing(tag, dim);
            });
            nextSpirit.noseFlavorTags = Array.from(
              new Set([...(prev.noseFlavorTags ?? []), ...result.suggestedNoseTags])
            );
          }
          if (result.suggestedTasteTags && result.suggestedTasteTags.length > 0) {
            result.suggestedTasteTags.forEach((tag) => {
              const dim = result.suggestedTasteTagDimensions?.[tag];
              registerCustomFlavorIfMissing(tag, dim);
            });
            nextSpirit.tasteFlavorTags = Array.from(
              new Set([...(prev.tasteFlavorTags ?? []), ...result.suggestedTasteTags])
            );
          }
          if (result.noseTagIntensities && Object.keys(result.noseTagIntensities).length > 0) {
            nextSpirit.noseTagIntensities = {
              ...(prev.noseTagIntensities ?? {}),
              ...result.noseTagIntensities,
            };
          }
          if (result.tasteTagIntensities && Object.keys(result.tasteTagIntensities).length > 0) {
            nextSpirit.tasteTagIntensities = {
              ...(prev.tasteTagIntensities ?? {}),
              ...result.tasteTagIntensities,
            };
          }
          if (result.noseProfile) {
            nextSpirit.noseProfile = {
              ...prev.noseProfile,
              ...result.noseProfile,
            };
          }
          if (result.tasteProfile) {
            nextSpirit.tasteProfile = {
              ...prev.tasteProfile,
              ...result.tasteProfile,
            };
          }
          if (!prev.finishCurves || Object.keys(prev.finishCurves).length === 0) {
            const initialCurves = buildInitialFinishCurves(result);
            if (initialCurves) {
              nextSpirit.finishCurves = initialCurves;
            }
          }
          nextSpirit.flavorTags = deduplicateTags([
            ...(nextSpirit.noseFlavorTags ?? []),
            ...(nextSpirit.tasteFlavorTags ?? []),
          ]);
        }

        triggerSave(nextSpirit);
        return nextSpirit;
      });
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
