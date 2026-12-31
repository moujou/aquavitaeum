import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ProfileView } from '../ProfileView';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';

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
});
