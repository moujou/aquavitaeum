import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { ProfileView } from '../ProfileView';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import * as syncHook from '@/hooks/useGoogleDriveSync';

vi.mock('@/lib/db', () => ({
  db: {
    journals: {
      toArray: vi.fn().mockResolvedValue([]),
    },
    spirits: {
      toArray: vi.fn().mockResolvedValue([]),
    },
  },
}));

describe('ProfileView Component', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders avatar, settings rows and labels correctly in English', () => {
    render(
      <ThemeProvider>
        <LanguageProvider>
          <ProfileView layout="list" onLayoutChange={() => {}} />
        </LanguageProvider>
      </ThemeProvider>
    );

    // Verify avatar title/header
    expect(screen.getAllByText(/You/i).length).toBeGreaterThan(0);

    // Verify settings rows
    expect(screen.getByText('Language')).toBeInTheDocument();
    expect(screen.getByText('Appearance')).toBeInTheDocument();
    expect(screen.getByText('Google Drive Sync')).toBeInTheDocument();
    expect(screen.getByText('Tasting Notes Layout')).toBeInTheDocument();
    expect(screen.getByText('Journals View Style')).toBeInTheDocument();
    expect(screen.getByText(/Aqua Vitaeum · Beta v0.1.0/i)).toBeInTheDocument();
  });

  it('triggers onJournalLayoutChange when clicking bookshelf layout toggle', () => {
    const onJournalLayoutChange = vi.fn();
    render(
      <ThemeProvider>
        <LanguageProvider>
          <ProfileView
            layout="list"
            onLayoutChange={() => {}}
            journalLayout="manuscript"
            onJournalLayoutChange={onJournalLayoutChange}
          />
        </LanguageProvider>
      </ThemeProvider>
    );

    const bookshelfBtn = screen.getByRole('button', { name: /Hardcover/i });
    bookshelfBtn.click();
    expect(onJournalLayoutChange).toHaveBeenCalledWith('bookshelf');
  });

  it('displays Google Drive display name and avatar photo while connected in memory', () => {
    vi.spyOn(syncHook, 'useGoogleDriveSync').mockReturnValue({
      clientId: 'test-client-id',
      saveClientId: vi.fn(),
      isEnabled: true,
      isConnected: true,
      isSyncing: false,
      lastSyncTime: '2026-08-22T20:00:00.000Z',
      sessionExpiresAt: Date.now() + 50 * 60_000,
      userProfile: {
        displayName: 'Maurice Dram',
        photoUrl: 'https://lh3.googleusercontent.com/a/avatar-photo',
      },
      syncError: null,
      syncStats: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      syncNow: vi.fn(),
      exportLocalBackup: vi.fn(),
      importLocalBackup: vi.fn(),
    });

    render(
      <ThemeProvider>
        <LanguageProvider>
          <ProfileView layout="list" onLayoutChange={() => {}} />
        </LanguageProvider>
      </ThemeProvider>
    );

    expect(screen.getByText('Maurice Dram')).toBeInTheDocument();
    expect(screen.getByText(/~50 min left|noch ~50 Min\./i)).toBeInTheDocument();
    const avatar = screen.getByRole('img', { name: 'Maurice Dram' });
    expect(avatar).toHaveAttribute('src', 'https://lh3.googleusercontent.com/a/avatar-photo');
    expect(avatar).toHaveAttribute('referrerpolicy', 'no-referrer');
  });
});
