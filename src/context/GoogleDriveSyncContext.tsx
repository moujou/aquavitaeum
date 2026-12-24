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
  downloadLocalBackupFile,
  importLocalBackupFile,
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

  // OAuth Access Token is stored STRICTLY IN-MEMORY ONLY (never persisted to localStorage)
  const accessTokenRef = useRef<string | null>(null);
  const tokenExpiresAtRef = useRef<number>(0);
  const [isConnected, setIsConnected] = useState<boolean>(false);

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
  }, []);

  const ensureValidToken = useCallback(async (): Promise<string | null> => {
    const now = Date.now();
    if (
      accessTokenRef.current &&
      tokenExpiresAtRef.current - now > TOKEN_REFRESH_MARGIN_MS
    ) {
      return accessTokenRef.current;
    }

    // Attempt silent GIS refresh without popup when user previously enabled sync
    const idToUse = clientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!idToUse || isRequestingAuthRef.current) {
      return accessTokenRef.current;
    }

    isRequestingAuthRef.current = true;
    try {
      const freshToken = await requestGoogleAccessToken(idToUse, '');
      accessTokenRef.current = freshToken;
      tokenExpiresAtRef.current = Date.now() + TOKEN_TTL_MS;
      setIsConnected(true);
      return freshToken;
    } catch {
      clearInMemoryToken();
      return null;
    } finally {
      isRequestingAuthRef.current = false;
    }
  }, [clientId, clearInMemoryToken]);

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
      const token = await requestGoogleAccessToken(idToUse, 'consent');
      accessTokenRef.current = token;
      tokenExpiresAtRef.current = Date.now() + TOKEN_TTL_MS;
      setIsConnected(true);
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
  }, [clientId]);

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

  const syncNow = useCallback(async (): Promise<SyncStats | null> => {
    if (!isEnabled) return null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

    const token = await ensureValidToken();
    if (!token) return null;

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
  }, [isEnabled, ensureValidToken, clearInMemoryToken]);

  const syncNowRef = useRef(syncNow);
  useEffect(() => {
    syncNowRef.current = syncNow;
  }, [syncNow]);

  // Attempt silent reconnection on mount if sync was previously enabled
  useEffect(() => {
    if (!isEnabled || isConnected) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const idToUse = clientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!idToUse) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      void ensureValidToken().then((token) => {
        if (!cancelled && token && !isSyncingRef.current) {
          void syncNowRef.current();
        }
      });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isEnabled, isConnected, clientId, ensureValidToken]);

  // Smart Background Auto-Sync Engine (60s foreground poll, 3m background, plus mutation/online/visibility triggers)
  useEffect(() => {
    if (!isEnabled || !isConnected) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const handleDataChange = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!isSyncingRef.current) {
          void syncNowRef.current();
        }
      }, MUTATION_DEBOUNCE_MS);
    };

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible' && !isSyncingRef.current) {
        void syncNowRef.current();
      }
    };

    const foregroundInterval = setInterval(() => {
      if (document.visibilityState === 'visible' && !isSyncingRef.current) {
        void syncNowRef.current();
      }
    }, FOREGROUND_POLL_MS);

    const backgroundInterval = setInterval(() => {
      if (document.visibilityState !== 'visible' && !isSyncingRef.current) {
        void syncNowRef.current();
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
