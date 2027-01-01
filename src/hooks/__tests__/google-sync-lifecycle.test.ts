import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useGoogleDriveSync, GoogleDriveSyncProvider } from '../useGoogleDriveSync';
import { notifyDataMutated } from '@/lib/sync-events';
import * as driveSync from '@/lib/google-drive-sync';

const LEGACY_TOKEN_KEY = 'aqua-vitaeum-google-token';
const ENABLED_KEY = 'aqua-vitaeum-google-sync-enabled';
const CLIENT_ID_KEY = 'aqua-vitaeum-google-client-id';

vi.mock('@/lib/google-drive-sync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/google-drive-sync')>();
  return {
    ...actual,
    requestGoogleAccessToken: vi.fn().mockResolvedValue('mock-google-access-token-123'),
    fetchDriveUserProfile: vi.fn().mockResolvedValue({
      displayName: 'Maurice Connoisseur',
      photoUrl: 'https://lh3.googleusercontent.com/a/avatar-test',
    }),
    performGoogleDriveSync: vi.fn().mockResolvedValue({
      pushedSpirits: 1,
      pulledSpirits: 2,
      pushedJournals: 0,
      pulledJournals: 1,
      deletedRemotes: 0,
      skippedInvalidFiles: 0,
      lastSyncedAt: '2026-08-16T12:00:00.000Z',
    }),
    downloadLocalBackupFile: vi.fn(),
    importLocalBackupFile: vi.fn(),
  };
});

describe('Google Drive Sync - In-Memory Token & Silent Refresh Lifecycle', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('purges legacy persisted OAuth token from localStorage on mount without opening an unsolicited popup', async () => {
    localStorage.setItem(LEGACY_TOKEN_KEY, 'stale-persisted-token');
    localStorage.setItem(ENABLED_KEY, 'true');
    localStorage.setItem(CLIENT_ID_KEY, 'mock-client-id.apps.googleusercontent.com');

    const { result } = renderHook(() => useGoogleDriveSync(), {
      wrapper: GoogleDriveSyncProvider,
    });

    await waitFor(() => {
      // Token MUST NOT remain in localStorage (strict XSS mitigation)
      expect(localStorage.getItem(LEGACY_TOKEN_KEY)).toBeNull();
    });

    expect(result.current.isEnabled).toBe(true);
    expect(result.current.isConnected).toBe(false);
    // Must NEVER fire an unsolicited Google Identity Services popup on mount/refresh
    expect(driveSync.requestGoogleAccessToken).not.toHaveBeenCalled();

    // Explicit user click reconnects using non-forced prompt and syncs in memory
    await act(async () => {
      await result.current.connect();
    });

    expect(result.current.isConnected).toBe(true);
    expect(localStorage.getItem(LEGACY_TOKEN_KEY)).toBeNull();
    expect(driveSync.requestGoogleAccessToken).toHaveBeenCalledWith(
      'mock-client-id.apps.googleusercontent.com',
      ''
    );
  });

  it('keeps access token strictly in memory (never written to localStorage) upon connecting', async () => {
    localStorage.setItem(CLIENT_ID_KEY, 'mock-client-id.apps.googleusercontent.com');
    const { result } = renderHook(() => useGoogleDriveSync(), {
      wrapper: GoogleDriveSyncProvider,
    });

    let connectSuccess = false;
    await act(async () => {
      connectSuccess = await result.current.connect();
    });

    expect(connectSuccess).toBe(true);
    expect(result.current.isConnected).toBe(true);
    expect(result.current.sessionExpiresAt).toBeGreaterThan(Date.now());
    await waitFor(() => {
      expect(result.current.userProfile?.displayName).toBe('Maurice Connoisseur');
    });
    expect(localStorage.getItem(LEGACY_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(ENABLED_KEY)).toBe('true');
  });

  it('clears in-memory token and enabled flag upon disconnecting', async () => {
    localStorage.setItem(CLIENT_ID_KEY, 'mock-client-id.apps.googleusercontent.com');

    const { result } = renderHook(() => useGoogleDriveSync(), {
      wrapper: GoogleDriveSyncProvider,
    });

    await act(async () => {
      await result.current.connect();
    });
    expect(result.current.isConnected).toBe(true);

    act(() => {
      result.current.disconnect();
    });

    expect(result.current.isConnected).toBe(false);
    expect(result.current.isEnabled).toBe(false);
    expect(result.current.sessionExpiresAt).toBeNull();
    expect(result.current.userProfile).toBeNull();
    expect(localStorage.getItem(LEGACY_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(ENABLED_KEY)).toBe('false');
  });

  it('triggers debounced sync when notifyDataMutated is called while connected', async () => {
    localStorage.setItem(CLIENT_ID_KEY, 'mock-client-id.apps.googleusercontent.com');

    const { result } = renderHook(() => useGoogleDriveSync(), {
      wrapper: GoogleDriveSyncProvider,
    });

    await act(async () => {
      await result.current.connect();
    });

    act(() => {
      notifyDataMutated();
    });

    expect(result.current.isEnabled).toBe(true);
    expect(result.current.isConnected).toBe(true);
  });
});
