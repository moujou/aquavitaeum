'use client';

import React, { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Sparkles } from 'lucide-react';
import { Spirit } from '@/types/spirit.types';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SpiritPhotoCarousel } from '@/components/features/photos/SpiritPhotoCarousel';
import { useTastingCardForm } from '@/hooks/useTastingCardForm';
import { useLanguage } from '@/context/LanguageContext';
import { useToastActions } from '@/context/ToastContext';
import { useAiAssistantConfig } from '@/hooks/useAiAssistantConfig';
import { exportSingleSpiritFile } from '@/lib/backup/backup-io';
import { cn } from '@/lib/utils';
import { TastingCardToolbar } from './sections/TastingCardToolbar';
import { TastingHeaderSection } from './sections/TastingHeaderSection';
import { TastingMetadataSection } from './sections/TastingMetadataSection';
import { TastingFlavorSection } from './sections/TastingFlavorSection';
import { TastingFinishSection } from './sections/TastingFinishSection';
import { TastingRatingSection } from './sections/TastingRatingSection';

const SpiritScanModal = dynamic(
  () => import('@/components/features/scanner/SpiritScanModal').then((m) => m.SpiritScanModal),
  { ssr: false }
);

interface TastingCardProps {
  initialSpirit?: Spirit;
  onSave?: (spirit: Spirit) => void;
  onDelete?: (id: string) => void;
  className?: string;
}

function TastingCardComponent({
  initialSpirit,
  onSave,
  onDelete,
  className,
}: TastingCardProps) {
  const { language, t } = useLanguage();
  const { showToast } = useToastActions();
  const {
    spirit,
    saved,
    showDeleteModal,
    setShowDeleteModal,
    displayName,
    subtitleLocation,
    update,
    applyScanResult,
    confirmDelete,
  } = useTastingCardForm(initialSpirit, onSave, onDelete);

  const { hasAiKey } = useAiAssistantConfig();
  const [isHeaderScanModalOpen, setIsHeaderScanModalOpen] = useState(false);
  const hasModifiedInSessionRef = useRef(false);
  const wasDeletedRef = useRef(false);
  const showToastRef = useRef(showToast);
  const languageRef = useRef(language);

  useEffect(() => {
    showToastRef.current = showToast;
    languageRef.current = language;
  }, [showToast, language]);

  // Track if the user modified anything during this tasting card session
  useEffect(() => {
    if (!saved) {
      hasModifiedInSessionRef.current = true;
    }
  }, [saved]);

  // Show a single reassuring "Notiz gespeichert" toast when navigating away after edits (zero toast spam while editing)
  useEffect(() => {
    return () => {
      if (hasModifiedInSessionRef.current && !wasDeletedRef.current) {
        showToastRef.current(
          languageRef.current === 'DE' ? 'Notiz gespeichert' : 'Note saved',
          'success',
          2000
        );
      }
    };
  }, []);

  return (
    <div className="flex flex-col w-full">
      <TastingCardToolbar
        onExport={() => exportSingleSpiritFile(spirit)}
        onRequestDelete={onDelete ? () => setShowDeleteModal(true) : undefined}
        language={language}
        t={t}
      />

      <div className={cn('parchment rounded-xl overflow-hidden animate-fade-in shadow-md', className)}>
        {/* Banner Header with Subtle Auto-Save Status */}
        <TastingHeaderSection
          spirit={spirit}
          saved={saved}
          displayName={displayName}
          subtitleLocation={subtitleLocation}
          t={t}
        />

      <div className="p-4 sm:p-6 flex flex-col gap-6 sm:gap-8">

        {/* Section 1: Spirit Photos Carousel (Unified Desktop & Mobile) */}
        <div className="flex flex-col gap-2 border-b border-[var(--parchment-border)]/60 pb-5 sm:pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--parchment-border)]/50 pb-2">
            <SectionHeader>{t('spiritPhotos')}</SectionHeader>
            {hasAiKey && (
              <button
                type="button"
                onClick={() => setIsHeaderScanModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[var(--wood-selection)] text-white hover:bg-[var(--wood-dark)] border border-[var(--wood-selection)] shadow-xs text-xs font-display font-bold tracking-wide transition-all flex items-center gap-1.5 cursor-pointer h-[34px] active:scale-95"
                title={t('aiAssistantTitle')}
                aria-label={t('aiAssistantTitle')}
              >
                <Sparkles size={14} className="text-white" />
                <span>{t('aiAssistantTitle')}</span>
              </button>
            )}
          </div>
          <SpiritPhotoCarousel
            images={spirit.images}
            thumbnailImage={spirit.thumbnailImage}
            onChange={(imgs) => update('images', imgs)}
            onSetThumbnail={(url) => update('thumbnailImage', url as string | undefined)}
          />
        </div>

        {/* Section 2: Specifications & Metadata Section */}
        <div className="border-b border-[var(--parchment-border)]/60 pb-6 sm:pb-7">
          <TastingMetadataSection
            spirit={spirit}
            update={update}
            language={language}
            t={t}
          />
        </div>

        {/* Section 3: Dedicated Full-Width Sensory Suite (Tags | Visualizer | Sliders) */}
        <div className="border-b border-[var(--parchment-border)]/60 pb-6 sm:pb-7">
          <TastingFlavorSection
            spirit={spirit}
            update={update}
            onAnalyzeSpirit={applyScanResult}
            t={t}
          />
        </div>

        {/* Full-Width Section 4: Interactive Finish & Notes */}
        <TastingFinishSection
          spirit={spirit}
          update={update}
          t={t}
        />

        {/* Full-Width Section 5: Score & Star Ratings */}
        <TastingRatingSection
          spirit={spirit}
          update={update}
          t={t}
        />

      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteModal}
        title={t('deleteModalTitle')}
        subtitle={t('deleteModalSubtitle')}
        message={
          <>
            {t('deleteModalMessage')}{' '}
            <strong className="font-semibold text-[var(--foreground)]">{displayName}</strong>?
          </>
        }
        confirmLabel={t('yesDeleteNote')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        onConfirm={() => {
          wasDeletedRef.current = true;
          confirmDelete();
          showToast(
            language === 'DE' ? 'Notiz gelöscht' : 'Note deleted',
            'info'
          );
        }}
        onCancel={() => setShowDeleteModal(false)}
      />

      {/* Header-Triggered Spirit Scan Modal (chunk loaded lazily only when opened) */}
      {isHeaderScanModalOpen && (
        <SpiritScanModal
          isOpen={isHeaderScanModalOpen}
          onClose={() => setIsHeaderScanModalOpen(false)}
          onApply={(result, uploadedImage, mode) => {
            hasModifiedInSessionRef.current = true;
            applyScanResult(result, uploadedImage, mode);
            showToast(
              language === 'DE' ? 'Analyse übernommen' : 'Analysis applied',
              'success'
            );
          }}
        />
      )}
      </div>
    </div>
  );
}

export const TastingCard = React.memo(TastingCardComponent);
