import { useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import type { AppView, ReturnableAppView } from '@/types/navigation.types';
import { useHistoryNavigation } from '@/hooks/useHistoryNavigation';
import { STORAGE_KEYS } from '@/lib/storage-keys';

const RESTORABLE_VIEWS: readonly AppView[] = [
  'overview',
  'journal-landing',
  'journal-detail',
  'aroma-catalog',
  'profile',
];

const emptySubscribe = () => () => {};

function useIsClientHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function isReturnableView(view: AppView): view is ReturnableAppView {
  return (
    view === 'overview' ||
    view === 'journal-landing' ||
    view === 'journal-detail' ||
    view === 'aroma-catalog'
  );
}

function readInitialView(): Exclude<AppView, 'loading'> {
  if (typeof window === 'undefined') return 'welcome';
  const welcomeCompleted = localStorage.getItem(STORAGE_KEYS.welcomeCompleted);
  if (welcomeCompleted !== 'true') return 'welcome';

  const savedView = sessionStorage.getItem(STORAGE_KEYS.activeView) as AppView | null;
  if (savedView && savedView !== 'loading' && RESTORABLE_VIEWS.includes(savedView)) {
    return savedView;
  }
  return 'overview';
}

function readInitialJournalId(): string | null {
  if (typeof window === 'undefined') return null;
  if (localStorage.getItem(STORAGE_KEYS.welcomeCompleted) !== 'true') return null;
  return sessionStorage.getItem(STORAGE_KEYS.activeJournalId);
}

interface UseAppNavigationParams {
  selectSpirit: (id: string) => void;
  createJournal: (name: string, description?: string) => Promise<unknown>;
  onCloseTransientUi: () => void;
  onClearGlobalSearch: () => void;
  onSetGlobalSearch: (q: string) => void;
}

/**
 * Encapsulates Aqua Vitaeum's view-state router, native OS back-gesture history stack,
 * onboarding persistence, and sessionStorage restoration across page reloads.
 */
export function useAppNavigation({
  selectSpirit,
  createJournal,
  onCloseTransientUi,
  onClearGlobalSearch,
  onSetGlobalSearch,
}: UseAppNavigationParams) {
  const isHydrated = useIsClientHydrated();
  const [clientView, setClientView] = useState<AppView>(readInitialView);
  const [activeJournalId, setActiveJournalId] = useState<string | null>(readInitialJournalId);
  const [viewBeforeProfile, setViewBeforeProfile] = useState<ReturnableAppView>('overview');

  const activeView: AppView = isHydrated ? clientView : 'loading';
  const setActiveView = setClientView;

  const { pushView, replaceView, navigateBack, initRootHistory } = useHistoryNavigation({
    onPopState: useCallback(
      (state) => {
        onCloseTransientUi();

        if (state.view === 'profile') {
          setActiveView('profile');
        } else if (state.view === 'aroma-catalog') {
          setActiveView('aroma-catalog');
        } else if (state.view === 'journal-detail') {
          if (state.journalId) setActiveJournalId(state.journalId);
          if (state.spiritId) selectSpirit(state.spiritId);
          setActiveView('journal-detail');
        } else if (state.view === 'journal-landing') {
          if (state.journalId) setActiveJournalId(state.journalId);
          setActiveView('journal-landing');
        } else if (state.view === 'overview') {
          setActiveJournalId(null);
          setActiveView('overview');
        } else if (state.view === 'welcome') {
          const isCompleted =
            typeof window !== 'undefined' &&
            (localStorage.getItem(STORAGE_KEYS.welcomeCompleted) === 'true' ||
              sessionStorage.getItem(STORAGE_KEYS.sessionStarted) === 'true');
          if (!isCompleted) {
            setActiveView('welcome');
          } else {
            setActiveJournalId(null);
            setActiveView('overview');
          }
        }
      },
      [selectSpirit, onCloseTransientUi, setActiveView]
    ),
    fallbackBack: useCallback(() => {
      if (activeView === 'journal-detail') {
        setActiveView('journal-landing');
      } else if (activeView === 'journal-landing' || activeView === 'aroma-catalog') {
        setActiveJournalId(null);
        setActiveView('overview');
      } else if (activeView === 'profile') {
        setActiveView(viewBeforeProfile);
      }
    }, [activeView, viewBeforeProfile, setActiveView]),
  });

  // Initialize root history entry once on client mount (pure external system sync, zero setState)
  useEffect(() => {
    const initialView = readInitialView();
    const initialJournalId = readInitialJournalId();
    initRootHistory(initialView, initialJournalId);
  }, [initRootHistory]);

  // Persist active view to sessionStorage across page reloads
  useEffect(() => {
    if (typeof window !== 'undefined' && activeView !== 'loading' && activeView !== 'welcome') {
      sessionStorage.setItem(STORAGE_KEYS.activeView, activeView);
    }
  }, [activeView]);

  // Persist active journal ID to sessionStorage across page reloads
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (activeJournalId) {
        sessionStorage.setItem(STORAGE_KEYS.activeJournalId, activeJournalId);
      } else {
        sessionStorage.removeItem(STORAGE_KEYS.activeJournalId);
      }
    }
  }, [activeJournalId]);

  const handleEnterProfile = useCallback(() => {
    if (activeView !== 'profile') {
      if (activeView === 'aroma-catalog') {
        onClearGlobalSearch();
      }
      const fromView: ReturnableAppView = isReturnableView(activeView) ? activeView : 'overview';
      setViewBeforeProfile(fromView);
      setActiveView('profile');
      pushView('profile', { fromView, journalId: activeJournalId });
    }
  }, [activeView, activeJournalId, pushView, onClearGlobalSearch, setActiveView]);

  const handleLeaveProfile = useCallback(() => {
    setActiveView(viewBeforeProfile);
    navigateBack();
  }, [viewBeforeProfile, navigateBack, setActiveView]);

  const handleEnterAromaCatalog = useCallback(() => {
    if (activeView !== 'aroma-catalog') {
      const fromView: ReturnableAppView = isReturnableView(activeView) ? activeView : 'overview';
      setActiveView('aroma-catalog');
      pushView('aroma-catalog', { fromView, journalId: activeJournalId });
    }
  }, [activeView, activeJournalId, pushView, setActiveView]);

  const handleNavigateToAroma = useCallback(
    (aromaName: string) => {
      onSetGlobalSearch(aromaName);
      if (activeView !== 'aroma-catalog') {
        const fromView: ReturnableAppView = isReturnableView(activeView) ? activeView : 'overview';
        setActiveView('aroma-catalog');
        pushView('aroma-catalog', { fromView, journalId: activeJournalId });
      }
    },
    [activeView, activeJournalId, pushView, onSetGlobalSearch, setActiveView]
  );

  const handleGoToOverview = useCallback(() => {
    if (activeView === 'aroma-catalog') {
      onClearGlobalSearch();
    }
    setActiveJournalId(null);
    setActiveView('overview');
    pushView('overview', { journalId: null });
  }, [activeView, pushView, onClearGlobalSearch, setActiveView]);

  const handleSelectJournal = useCallback(
    (id: string) => {
      setActiveJournalId(id);
      setActiveView('journal-landing');
      pushView('journal-landing', { journalId: id });
    },
    [pushView, setActiveView]
  );

  const handleBackToLanding = useCallback(() => {
    if (activeJournalId) {
      setActiveView('journal-landing');
      pushView('journal-landing', { journalId: activeJournalId });
    } else {
      handleGoToOverview();
    }
  }, [activeJournalId, handleGoToOverview, pushView, setActiveView]);

  const handleReplaceWithLanding = useCallback(() => {
    if (activeJournalId) {
      setActiveView('journal-landing');
      replaceView('journal-landing', { journalId: activeJournalId });
    } else {
      setActiveJournalId(null);
      setActiveView('overview');
      replaceView('overview', { journalId: null });
    }
  }, [activeJournalId, replaceView, setActiveView]);

  const handleSelectSpirit = useCallback(
    (spiritId: string) => {
      selectSpirit(spiritId);
      setActiveView('journal-detail');
      pushView('journal-detail', { journalId: activeJournalId, spiritId });
    },
    [selectSpirit, activeJournalId, pushView, setActiveView]
  );

  const handleNavigateToSpirit = useCallback(
    (spiritId: string, journalId: string) => {
      setActiveJournalId(journalId);
      selectSpirit(spiritId);
      setActiveView('journal-detail');
      onClearGlobalSearch();
      pushView('journal-detail', { journalId, spiritId });
    },
    [selectSpirit, pushView, onClearGlobalSearch, setActiveView]
  );

  const handleOpenNewNoteDetail = useCallback(
    (spiritId?: string) => {
      setActiveView('journal-detail');
      pushView('journal-detail', { journalId: activeJournalId, spiritId });
    },
    [activeJournalId, pushView, setActiveView]
  );

  const handleWelcomeComplete = useCallback(
    async (firstJournalName: string, description?: string) => {
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEYS.welcomeCompleted, 'true');
          sessionStorage.setItem(STORAGE_KEYS.sessionStarted, 'true');
        }
        const created = await createJournal(firstJournalName, description);
        if (created && typeof created === 'object' && 'id' in created) {
          const createdId = (created as { id: string }).id;
          setActiveJournalId(createdId);
          setActiveView('journal-landing');
          replaceView('journal-landing', { journalId: createdId });
        } else {
          setActiveView('overview');
          replaceView('overview');
        }
      } catch (err) {
        console.error('Failed to create onboarding journal, falling back to overview.', err);
        setActiveView('overview');
        replaceView('overview');
      }
    },
    [createJournal, replaceView, setActiveView]
  );

  const handleEnterFromWelcome = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.welcomeCompleted, 'true');
      sessionStorage.setItem(STORAGE_KEYS.sessionStarted, 'true');
    }
    setActiveView('overview');
    replaceView('overview');
  }, [replaceView, setActiveView]);

  return {
    activeView,
    setActiveView,
    activeJournalId,
    setActiveJournalId,
    handleEnterProfile,
    handleLeaveProfile,
    handleEnterAromaCatalog,
    handleNavigateToAroma,
    handleGoToOverview,
    handleSelectJournal,
    handleBackToLanding,
    handleReplaceWithLanding,
    handleSelectSpirit,
    handleNavigateToSpirit,
    handleOpenNewNoteDetail,
    handleWelcomeComplete,
    handleEnterFromWelcome,
  };
}
