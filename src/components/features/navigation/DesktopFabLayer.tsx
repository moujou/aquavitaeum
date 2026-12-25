'use client';

import { Plus, BookOpen, Book, AlignJustify, LayoutGrid } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { AppView } from '@/types/navigation.types';
import type { JournalShelfLayout, OverviewLayout } from '@/hooks/useLayoutPreference';

interface DesktopFabLayerProps {
  activeView: AppView;
  layout: OverviewLayout;
  journalLayout: JournalShelfLayout;
  onBackToLanding: () => void;
  onGoToOverview: () => void;
  onPrimaryCreate: () => void;
}

export function DesktopFabLayer({
  activeView,
  layout,
  journalLayout,
  onBackToLanding,
  onGoToOverview,
  onPrimaryCreate,
}: DesktopFabLayerProps) {
  const { t, language } = useLanguage();

  if (activeView === 'profile' || activeView === 'loading' || activeView === 'welcome') {
    return null;
  }

  const LayoutFabIcon = layout === 'grid' ? LayoutGrid : AlignJustify;
  const JournalFabIcon = journalLayout === 'bookshelf' ? Book : BookOpen;

  const backLabel =
    activeView === 'journal-detail'
      ? language === 'DE'
        ? 'Zurück zur Notiz-Übersicht'
        : 'Back to Journal Overview'
      : language === 'DE'
        ? 'Zurück zur Journal-Übersicht'
        : 'Back to Journals';

  const createLabel =
    activeView === 'aroma-catalog'
      ? t('addAromaBtn')
      : activeView === 'overview'
        ? t('createJournalBtn')
        : language === 'DE'
          ? 'Neue Notiz'
          : 'New Note';

  return (
    <div className="hidden lg:block absolute inset-0 pointer-events-none z-30">
      <div className="w-full max-w-6xl mx-auto h-full relative px-4 sm:px-6">
        {(activeView === 'journal-landing' || activeView === 'journal-detail') && (
          <button
            key="desktop-fab-back"
            type="button"
            onClick={activeView === 'journal-detail' ? onBackToLanding : onGoToOverview}
            className="pointer-events-auto absolute bottom-10 left-4 xl:-left-10 2xl:-left-16 w-16 h-16 rounded-full bg-[var(--fab-bg)] text-[var(--fab-text)] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.38),0_4px_12px_-2px_rgba(24,94,55,0.28)] flex items-center justify-center cursor-pointer hover:scale-108 active:scale-95 transition-[transform,background-color,box-shadow] duration-200 hover:bg-[var(--fab-bg-hover)]"
            title={backLabel}
            aria-label={backLabel}
          >
            {activeView === 'journal-detail' ? (
              <LayoutFabIcon size={26} strokeWidth={2} />
            ) : (
              <JournalFabIcon size={26} strokeWidth={2} />
            )}
          </button>
        )}

        <button
          key="desktop-fab-plus"
          type="button"
          onClick={onPrimaryCreate}
          className="pointer-events-auto absolute bottom-10 right-4 xl:-right-10 2xl:-right-16 w-16 h-16 rounded-full bg-[var(--fab-bg)] text-[var(--fab-text)] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.38),0_4px_12px_-2px_rgba(24,94,55,0.28)] flex items-center justify-center cursor-pointer hover:scale-108 active:scale-95 transition-[transform,background-color,box-shadow] duration-200 hover:bg-[var(--fab-bg-hover)]"
          title={createLabel}
          aria-label={createLabel}
        >
          <Plus size={28} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
