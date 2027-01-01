'use client';

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from 'react';
import {
  DriveApiError,
  requestGoogleAccessToken,
  performGoogleDriveSync,
  fetchDriveUserProfile,
  downloadLocalBackupFile,
  importLocalBackupFile,
  type DriveUserProfile,
  SyncStats,
} from '@/lib/google-drive-sync';
import { DATA_MUTATED_EVENT } from '@/lib/sync-events';

const LEGACY_TOKEN_STORAGE_KEY = 'aqua-vitaeum-google-token';
const LEGACY_TOKEN_EXPIRES_KEY = 'aqua-vitaeum-google-token-expires-at';
const CLIENT_ID_STORAGE_KEY = 'aqua-vitaeum-google-client-id';
const ENABLED_STORAGE_KEY = 'aqua-vitaeum-google-sync-enabled';
const LAST_SYNC_KEY = 'aqua-vitaeum-last-sync-time';

const TOKEN_TTL_MS = 3500 * 1000;
const TOKEN_REFRESH_MARGIN_MS = 120 * 1000;
const FOREGROUND_POLL_MS = 60 * 1000;
const BACKGROUND_POLL_MS = 3 * 60 * 1000;
const MUTATION_DEBOUNCE_MS = 1000;

export interface GoogleDriveSyncContextValue {
  isEnabled: boolean;
  isConnected: boolean;
  isSyncing: boolean;
  lastSyncTime: string | null;
  /** Epoch ms when the current in-memory OAuth session expires (`null` when disconnected). */
  sessionExpiresAt: number | null;
  /** Ephemeral in-memory Google Drive display name & avatar photo (`null` when disconnected; no email). */
  userProfile: DriveUserProfile | null;
  syncError: string | null;
  syncStats: SyncStats | null;
  clientId: string;
  saveClientId: (newId: string) => void;
  connect: () => Promise<boolean>;
  disconnect: () => void;
  syncNow: () => Promise<SyncStats | null>;
  exportLocalBackup: () => Promise<void>;
  importLocalBackup: (file: File) => Promise<{ importedSpirits: number; importedJournals: number }>;
}

const GoogleDriveSyncContext = createContext<GoogleDriveSyncContextValue | null>(null);

export function GoogleDriveSyncProvider({ children }: { children: React.ReactNode }) {
  const [isEnabled, setIsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(ENABLED_STORAGE_KEY) === 'true';
  });

  // OAuth Access Token & Google Profile are stored STRICTLY IN-MEMORY ONLY (never persisted to localStorage)
  const accessTokenRef = useRef<string | null>(null);
  const tokenExpiresAtRef = useRef<number>(0);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<number | null>(null);
  const [userProfile, setUserProfile] = useState<DriveUserProfile | null>(null);

  const [clientId, setClientId] = useState<string>(() => {
    const envClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
    if (typeof window === 'undefined') return envClientId;
    return localStorage.getItem(CLIENT_ID_STORAGE_KEY) || envClientId;
  });

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const isSyncingRef = useRef(isSyncing);

  useEffect(() => {
    isSyncingRef.current = isSyncing;
  }, [isSyncing]);

  // Purge any legacy persisted OAuth token left over from earlier versions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_EXPIRES_KEY);
  }, []);

  const [lastSyncTime, setLastSyncTime] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(LAST_SYNC_KEY);
  });
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncStats, setSyncStats] = useState<SyncStats | null>(null);

  const saveClientId = useCallback((newId: string) => {
    setClientId(newId);
    if (typeof window !== 'undefined') {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, newId);
    }
  }, []);

  const isRequestingAuthRef = useRef(false);

  const clearInMemoryToken = useCallback(() => {
    accessTokenRef.current = null;
    tokenExpiresAtRef.current = 0;
    setIsConnected(false);
    setSessionExpiresAt(null);
    setUserProfile(null);
  }, []);

  const activateInMemorySession = useCallback((token: string) => {
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    accessTokenRef.current = token;
    tokenExpiresAtRef.current = expiresAt;
    setIsConnected(true);
    setSessionExpiresAt(expiresAt);

    // Fetch display name & avatar photo non-blockingly (no email requested, kept strictly in memory)
    void fetchDriveUserProfile(token).then((profile) => {
      if (accessTokenRef.current === token && profile) {
        setUserProfile(profile);
      }
    });
  }, []);

  // Automatically clear in-memory session when its 60-min lifetime expires (no unsolicited popup)
  useEffect(() => {
    if (!sessionExpiresAt) return;
    const remainingMs = sessionExpiresAt - Date.now();
    if (remainingMs <= 0) {
      const immediate = setTimeout(clearInMemoryToken, 0);
      return () => clearTimeout(immediate);
    }
    const timer = setTimeout(clearInMemoryToken, remainingMs);
    return () => clearTimeout(timer);
  }, [sessionExpiresAt, clearInMemoryToken]);

  const getValidInMemoryToken = useCallback((): string | null => {
    const now = Date.now();
    if (
      accessTokenRef.current &&
      tokenExpiresAtRef.current - now > TOKEN_REFRESH_MARGIN_MS
    ) {
      return accessTokenRef.current;
    }
    return null;
  }, []);

  const requestInteractiveToken = useCallback(
    async (prompt: '' | 'consent'): Promise<string | null> => {
      const idToUse = clientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
      if (!idToUse || isRequestingAuthRef.current) {
        return getValidInMemoryToken();
      }

      isRequestingAuthRef.current = true;
      try {
        const freshToken = await requestGoogleAccessToken(idToUse, prompt);
        activateInMemorySession(freshToken);
        return freshToken;
      } catch {
        clearInMemoryToken();
        return null;
      } finally {
        isRequestingAuthRef.current = false;
      }
    },
    [clientId, activateInMemorySession, clearInMemoryToken, getValidInMemoryToken]
  );

  const connect = useCallback(async (): Promise<boolean> => {
    const idToUse = clientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!idToUse) {
      setSyncError('CLIENT_ID_MISSING');
      return false;
    }

    if (isRequestingAuthRef.current) {
      return false;
    }

    isRequestingAuthRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      // Use non-forced prompt when reconnecting a previously enabled Drive sync to minimize friction;
      // require explicit 'consent' on first-time setup.
      const token = await requestGoogleAccessToken(idToUse, isEnabled ? '' : 'consent');
      activateInMemorySession(token);
      setIsEnabled(true);

      if (typeof window !== 'undefined') {
        localStorage.setItem(ENABLED_STORAGE_KEY, 'true');
      }

      const stats = await performGoogleDriveSync(token);
      setSyncStats(stats);
      setLastSyncTime(stats.lastSyncedAt);
      setIsSyncing(false);
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[Google Drive Connect Error]', err);
      setSyncError(message);
      setIsSyncing(false);
      return false;
    } finally {
      isRequestingAuthRef.current = false;
    }
  }, [clientId, isEnabled, activateInMemorySession]);

  const disconnect = useCallback(() => {
    clearInMemoryToken();
    setIsEnabled(false);
    setSyncError(null);
    setSyncStats(null);

    if (typeof window !== 'undefined') {
      localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
      localStorage.removeItem(LEGACY_TOKEN_EXPIRES_KEY);
      localStorage.setItem(ENABLED_STORAGE_KEY, 'false');
    }
  }, [clearInMemoryToken]);

  const runSyncWithToken = useCallback(
    async (token: string): Promise<SyncStats | null> => {
      setIsSyncing(true);
      setSyncError(null);

      try {
        const stats = await performGoogleDriveSync(token);
        setSyncStats(stats);
        setLastSyncTime(stats.lastSyncedAt);
        setIsSyncing(false);
        return stats;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[Google Drive Sync Error]', err);

        const isUnauthorized =
          (err instanceof DriveApiError && err.kind === 'auth') ||
          message.includes('401') ||
          message.toLowerCase().includes('unauthorized');

        if (isUnauthorized) {
          clearInMemoryToken();
        }

        setSyncError(message);
        setIsSyncing(false);
        return null;
      }
    },
    [clearInMemoryToken]
  );

  // Explicit user-triggered sync: reuses valid in-memory token or requests a fresh one via user click
  const syncNow = useCallback(async (): Promise<SyncStats | null> => {
    if (!isEnabled) return null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

    const token = getValidInMemoryToken() ?? (await requestInteractiveToken(''));
    if (!token) return null;

    return runSyncWithToken(token);
  }, [isEnabled, getValidInMemoryToken, requestInteractiveToken, runSyncWithToken]);

  // Background auto-sync: strictly uses existing in-memory token and NEVER opens unsolicited OAuth popups
  const runBackgroundSync = useCallback(async (): Promise<SyncStats | null> => {
    if (!isEnabled) return null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

    const token = getValidInMemoryToken();
    if (!token) {
      clearInMemoryToken();
      return null;
    }

    return runSyncWithToken(token);
  }, [isEnabled, getValidInMemoryToken, clearInMemoryToken, runSyncWithToken]);

  const runBackgroundSyncRef = useRef(runBackgroundSync);
  useEffect(() => {
    runBackgroundSyncRef.current = runBackgroundSync;
  }, [runBackgroundSync]);

  // Smart Background Auto-Sync Engine (60s foreground poll, 3m background, plus mutation/online/visibility triggers)
  // Runs ONLY while an active in-memory OAuth session exists; never triggers unsolicited Google popups on boot or expiry.
  useEffect(() => {
    if (!isEnabled || !isConnected) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const handleDataChange = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!isSyncingRef.current) {
          void runBackgroundSyncRef.current();
        }
      }, MUTATION_DEBOUNCE_MS);
    };

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible' && !isSyncingRef.current) {
        void runBackgroundSyncRef.current();
      }
    };

    const foregroundInterval = setInterval(() => {
      if (document.visibilityState === 'visible' && !isSyncingRef.current) {
        void runBackgroundSyncRef.current();
      }
    }, FOREGROUND_POLL_MS);

    const backgroundInterval = setInterval(() => {
      if (document.visibilityState !== 'visible' && !isSyncingRef.current) {
        void runBackgroundSyncRef.current();
      }
    }, BACKGROUND_POLL_MS);

    window.addEventListener(DATA_MUTATED_EVENT, handleDataChange);
    window.addEventListener('online', handleVisibilityOrOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);

    return () => {
      clearInterval(foregroundInterval);
      clearInterval(backgroundInterval);
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener(DATA_MUTATED_EVENT, handleDataChange);
      window.removeEventListener('online', handleVisibilityOrOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
    };
  }, [isEnabled, isConnected]);

  const value = useMemo<GoogleDriveSyncContextValue>(
    () => ({
      isEnabled,
      isConnected,
      isSyncing,
      lastSyncTime,
      sessionExpiresAt,
      userProfile,
      syncError,
      syncStats,
      clientId,
      saveClientId,
      connect,
      disconnect,
      syncNow,
      exportLocalBackup: downloadLocalBackupFile,
      importLocalBackup: importLocalBackupFile,
    }),
    [
      isEnabled,
      isConnected,
      isSyncing,
      lastSyncTime,
      sessionExpiresAt,
      userProfile,
      syncError,
      syncStats,
      clientId,
      saveClientId,
      connect,
      disconnect,
      syncNow,
    ]
  );

  return (
    <GoogleDriveSyncContext.Provider value={value}>
      {children}
    </GoogleDriveSyncContext.Provider>
  );
}

export function useGoogleDriveSync(): GoogleDriveSyncContextValue {
  const ctx = useContext(GoogleDriveSyncContext);
  if (!ctx) {
    return {
      isEnabled: false,
      isConnected: false,
      isSyncing: false,
      lastSyncTime: null,
      sessionExpiresAt: null,
      userProfile: null,
      syncError: null,
      syncStats: null,
      clientId: '',
      saveClientId: () => {},
      connect: async () => false,
      disconnect: () => {},
      syncNow: async () => null,
      exportLocalBackup: async () => {},
      importLocalBackup: async () => ({ importedSpirits: 0, importedJournals: 0 }),
    };
  }
  return ctx;
}
