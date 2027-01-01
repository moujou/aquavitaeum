'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSpiritCollection } from '@/hooks/useSpiritCollection';
import { useJournals } from '@/hooks/useJournals';
import { useLayoutPreference } from '@/hooks/useLayoutPreference';
import { useAppNavigation } from '@/hooks/useAppNavigation';
import { useScrollHideBars } from '@/hooks/useScrollHideBars';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { TastingCard } from '@/components/features/tasting-card/TastingCard';
import { WelcomePage } from '@/components/features/welcome/WelcomePage';
import { JournalsOverview } from '@/components/features/journals/JournalsOverview';
import { JournalLandingPage } from '@/components/features/journals/landing';
import { ProfileView } from '@/components/features/profile/ProfileView';
import { AromaCatalogView } from '@/components/features/aroma-catalog/AromaCatalogView';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { SpiritType } from '@/types/spirit.types';
import AppLoader from '@/components/ui/AppLoader';
import AppHeader from '@/components/features/navigation/AppHeader';
import MobileBottomNav from '@/components/features/navigation/MobileBottomNav';
import { DesktopFabLayer } from '@/components/features/navigation/DesktopFabLayer';

const VIEW_SCROLL_CLASS =
  'flex-1 overflow-y-auto view-scroll-stable bg-[var(--pub-bg)] max-lg:pt-[calc(4.5rem+env(safe-area-inset-top,0px))] lg:pt-0 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-0';

export default function Home() {
  const { t } = useLanguage();
  const basePath = process.env.NODE_ENV === 'production' ? '/aquavitaeum' : '';

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isCreateJournalModalOpen, setIsCreateJournalModalOpen] = useState(false);
  const [isCreateAromaModalOpen, setIsCreateAromaModalOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [globalTypeFilter, setGlobalTypeFilter] = useState<SpiritType | 'All'>('All');
  const [isSelectModeActive, setIsSelectModeActive] = useState(false);
  const { layout, setLayout, journalLayout, setJournalLayout } = useLayoutPreference();

  const {
    journals,
    allSpirits,
    spiritsByJournal,
    isLoading: isLoadingJournals,
    createJournal,
    renameJournal,
    deleteJournal,
  } = useJournals();

  const closeTransientUi = useCallback(() => {
    setIsCreateJournalModalOpen(false);
    setIsCreateAromaModalOpen(false);
    setIsMobileDrawerOpen(false);
    setIsSelectModeActive(false);
  }, []);

  const clearGlobalSearch = useCallback(() => setGlobalSearchQuery(''), []);

  // Navigation hook manages view state, activeJournalId, native OS history stack & onboarding
  const [selectedSpiritTarget, setSelectedSpiritTarget] = useState<string | null>(null);
  const nav = useAppNavigation({
    selectSpirit: setSelectedSpiritTarget,
    createJournal,
    onCloseTransientUi: closeTransientUi,
    onClearGlobalSearch: clearGlobalSearch,
    onSetGlobalSearch: setGlobalSearchQuery,
  });

  const preloadedActiveSpirits = useMemo(
    () => (nav.activeJournalId ? spiritsByJournal?.get(nav.activeJournalId) : undefined),
    [nav.activeJournalId, spiritsByJournal]
  );

  const {
    spirits,
    activeSpirit,
    isLoading: isLoadingSpirits,
    selectSpirit,
    handleNewNote,
    handleNewNoteFromScan,
    handleSave,
    handleDelete,
  } = useSpiritCollection(nav.activeJournalId, preloadedActiveSpirits);

  // Sync deferred spirit selection triggered by popstate / cross-journal search
  useEffect(() => {
    if (selectedSpiritTarget) {
      selectSpirit(selectedSpiritTarget);
      const frame = window.requestAnimationFrame(() => setSelectedSpiritTarget(null));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [selectedSpiritTarget, selectSpirit]);

  const isBottomBarVisible = useScrollHideBars(nav.activeView);

  // Lock body scroll & close mobile drawer on Escape via shared hook
  const closeMobileDrawer = useCallback(() => setIsMobileDrawerOpen(false), []);
  useLockBodyScroll(isMobileDrawerOpen, closeMobileDrawer);

  // Reset select mode cleanly on view transitions
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsSelectModeActive(false));
    return () => window.cancelAnimationFrame(frame);
  }, [nav.activeView]);

  // If activeJournalId was deleted on another device during sync, gracefully return to overview
  const activeJournalMissing =
    Boolean(nav.activeJournalId) &&
    !isLoadingJournals &&
    journals.length > 0 &&
    !journals.some((j) => j.id === nav.activeJournalId);

  useEffect(() => {
    if (!activeJournalMissing) return;
    const frame = window.requestAnimationFrame(() => {
      nav.setActiveJournalId(null);
      if (nav.activeView === 'journal-landing' || nav.activeView === 'journal-detail') {
        nav.setActiveView('overview');
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeJournalMissing, nav]);

  // Keep a single canonical empty state: if journal-detail has no notes left (e.g. after delete or remote sync), return to journal-landing
  const detailJournalEmpty =
    nav.activeView === 'journal-detail' && !isLoadingSpirits && spirits.length === 0;

  useEffect(() => {
    if (!detailJournalEmpty) return;
    const frame = window.requestAnimationFrame(() => {
      nav.handleReplaceWithLanding();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [detailJournalEmpty, nav]);

  const handleDeleteFromDetail = useCallback(
    async (id: string) => {
      await handleDelete(id);
      nav.handleReplaceWithLanding();
    },
    [handleDelete, nav]
  );

  const activeJournal = useMemo(
    () => journals.find((j) => j.id === nav.activeJournalId),
    [journals, nav.activeJournalId]
  );

  const handleCreateAndOpenNote = useCallback(() => {
    void handleNewNote();
    nav.handleOpenNewNoteDetail();
  }, [handleNewNote, nav]);

  const handlePrimaryDesktopCreate = useCallback(() => {
    if (nav.activeView === 'aroma-catalog') {
      setIsCreateAromaModalOpen(true);
    } else if (nav.activeView === 'overview') {
      setIsCreateJournalModalOpen(true);
    } else if (nav.activeView === 'journal-landing') {
      handleCreateAndOpenNote();
    } else if (nav.activeView === 'journal-detail') {
      void handleNewNote();
    }
  }, [nav.activeView, handleCreateAndOpenNote, handleNewNote]);

  if (nav.activeView === 'loading') {
    return <AppLoader />;
  }

  if (nav.activeView === 'welcome') {
    return (
      <>
        <title>Aqua Vitaeum · Welcome</title>
        <WelcomePage
          hasJournals={journals.length > 0}
          onComplete={nav.handleWelcomeComplete}
          onEnter={nav.handleEnterFromWelcome}
        />
      </>
    );
  }

  return (
    <>
      <title>
        {nav.activeView === 'aroma-catalog'
          ? `Aqua Vitaeum · ${t('aromaCatalogTitle')}`
          : activeJournal
            ? `Aqua Vitaeum · ${activeJournal.name}`
            : 'Aqua Vitaeum · Fine Spirits Tasting Notes'}
      </title>

      <main
        id="app-main"
        className={cn(
          'h-screen h-[100dvh] min-h-[100dvh] flex flex-col overflow-hidden',
          'bg-[var(--pub-bg)] text-[var(--foreground)]'
        )}
      >
        <AppHeader
          basePath={basePath}
          journals={journals}
          journalLayout={journalLayout}
          activeView={nav.activeView}
          setActiveView={nav.setActiveView}
          setActiveJournalId={nav.setActiveJournalId}
          selectSpirit={selectSpirit}
          isBottomBarVisible={isBottomBarVisible}
          onEnterProfile={nav.handleEnterProfile}
          onLeaveProfile={nav.handleLeaveProfile}
          onEnterAromaCatalog={nav.handleEnterAromaCatalog}
          onGoToOverview={nav.handleGoToOverview}
          onSelectJournal={nav.handleSelectJournal}
          globalSearchQuery={globalSearchQuery}
          setGlobalSearchQuery={setGlobalSearchQuery}
          globalTypeFilter={globalTypeFilter}
          setGlobalTypeFilter={setGlobalTypeFilter}
          isSelectMode={isSelectModeActive}
          onNavigateToSpirit={nav.handleNavigateToSpirit}
          onNavigateToAroma={nav.handleNavigateToAroma}
        />

        <div className="flex-1 h-full relative overflow-hidden flex flex-col">
          {nav.activeView === 'profile' ? (
            <div className={cn(VIEW_SCROLL_CLASS, 'flex items-center justify-center')}>
              <ProfileView
                layout={layout}
                onLayoutChange={setLayout}
                journalLayout={journalLayout}
                onJournalLayoutChange={setJournalLayout}
              />
            </div>
          ) : nav.activeView === 'aroma-catalog' ? (
            <div id="aroma-catalog-scroll" className={VIEW_SCROLL_CLASS}>
              <AromaCatalogView
                journals={journals}
                preloadedSpirits={allSpirits}
                searchQuery={globalSearchQuery}
                isCreateOpen={isCreateAromaModalOpen}
                onOpenCreate={() => setIsCreateAromaModalOpen(true)}
                onCloseCreate={() => setIsCreateAromaModalOpen(false)}
                onNavigateToSpirit={nav.handleNavigateToSpirit}
                onSelectModeChange={setIsSelectModeActive}
              />
            </div>
          ) : nav.activeView === 'overview' ? (
            <div id="journal-overview-scroll" className={VIEW_SCROLL_CLASS}>
              {isLoadingJournals ? (
                <AppLoader />
              ) : (
                <JournalsOverview
                  journals={journals}
                  journalLayout={journalLayout}
                  onCreateJournal={createJournal}
                  onRenameJournal={renameJournal}
                  onDeleteJournal={deleteJournal}
                  isCreateOpen={isCreateJournalModalOpen}
                  onOpenCreate={() => setIsCreateJournalModalOpen(true)}
                  onCloseCreate={() => setIsCreateJournalModalOpen(false)}
                  onSelectModeChange={setIsSelectModeActive}
                  onSelectJournal={nav.handleSelectJournal}
                />
              )}
            </div>
          ) : nav.activeView === 'journal-landing' ? (
            isLoadingJournals || !activeJournal ? (
              <AppLoader />
            ) : (
              <div id="journal-landing-scroll" className={VIEW_SCROLL_CLASS}>
                <JournalLandingPage
                  journal={activeJournal}
                  spirits={spirits}
                  layout={layout}
                  isLoading={isLoadingSpirits}
                  onSelectModeChange={setIsSelectModeActive}
                  onSelectSpirit={nav.handleSelectSpirit}
                  onNewNote={handleCreateAndOpenNote}
                  onNewNoteFromScan={async (result, uploadedImage, mode) => {
                    const createPromise = handleNewNoteFromScan(result, uploadedImage, mode);
                    nav.handleOpenNewNoteDetail();
                    return createPromise;
                  }}
                  onDeleteSpirit={handleDelete}
                />
              </div>
            )
          ) : (
            <div id="tasting-card-scroll" className={VIEW_SCROLL_CLASS}>
              {isLoadingSpirits || spirits.length === 0 ? (
                <AppLoader />
              ) : (
                <div className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-2 sm:pt-4 pb-8">
                  <ErrorBoundary>
                    <TastingCard
                      key={activeSpirit.id}
                      initialSpirit={activeSpirit}
                      onSave={handleSave}
                      onDelete={handleDeleteFromDetail}
                    />
                  </ErrorBoundary>
                </div>
              )}
            </div>
          )}

          <DesktopFabLayer
            activeView={nav.activeView}
            layout={layout}
            journalLayout={journalLayout}
            onBackToLanding={nav.handleBackToLanding}
            onGoToOverview={nav.handleGoToOverview}
            onPrimaryCreate={handlePrimaryDesktopCreate}
          />
        </div>

        <MobileBottomNav
          activeView={nav.activeView}
          activeJournalId={nav.activeJournalId}
          journalLayout={journalLayout}
          isBottomBarVisible={isBottomBarVisible}
          isMobileDrawerOpen={isMobileDrawerOpen}
          setActiveView={nav.setActiveView}
          setActiveJournalId={nav.setActiveJournalId}
          setIsMobileDrawerOpen={setIsMobileDrawerOpen}
          setIsCreateJournalModalOpen={setIsCreateJournalModalOpen}
          setIsCreateAromaModalOpen={setIsCreateAromaModalOpen}
          handleNewNote={handleNewNote}
          onEnterProfile={nav.handleEnterProfile}
          onLeaveProfile={nav.handleLeaveProfile}
          onEnterAromaCatalog={nav.handleEnterAromaCatalog}
          onGoToOverview={nav.handleGoToOverview}
        />
      </main>
    </>
  );
}
