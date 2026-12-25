import { describe, it, expect, vi } from 'vitest';
import { render, screen, renderHook, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DriveApiError } from '@/lib/google/drive-client';
import { formatSyncOrImportError } from '@/lib/google/sync-error-formatter';
import { useAromaPinState } from '@/hooks/useAromaPinState';
import { tn } from '@/lib/i18n/translations';
import { CustomFlavorModal } from '@/components/features/flavor-tags/CustomFlavorModal';
import { LanguageProvider } from '@/context/LanguageContext';
import { createTestDb } from '@/test/db';
import {
  generateAromaSearchCandidates,
  inferCategoryIdFromTagName,
  inferEmojiFromTagName,
} from '@/lib/taxonomy/aroma-inference';

describe('Phase 4: Error Formatters, Pin Reducer, Plural i18n, Aroma Inference & user-event Flows', () => {
  describe('formatSyncOrImportError (DE & EN)', () => {
    it('maps typed DriveApiError kinds cleanly in both German and English', () => {
      expect(formatSyncOrImportError(new DriveApiError('auth', '401', 401), 'DE')).toContain(
        'Sitzung abgelaufen'
      );
      expect(formatSyncOrImportError(new DriveApiError('auth', '401', 401), 'EN')).toContain(
        'session expired'
      );
      expect(formatSyncOrImportError(new DriveApiError('rate_limit', '429', 429), 'EN')).toContain(
        'temporarily restricted'
      );
      expect(formatSyncOrImportError(new DriveApiError('server', '503', 503), 'DE')).toContain(
        'nicht erreichbar'
      );
      expect(formatSyncOrImportError(new DriveApiError('timeout', 'timeout'), 'EN')).toContain(
        'internet connection'
      );
    });

    it('maps JSON syntax, import schema, and OAuth errors cleanly', () => {
      expect(formatSyncOrImportError(new SyntaxError('Unexpected token'), 'EN')).toContain(
        'not a valid JSON'
      );
      expect(
        formatSyncOrImportError(new Error('Invalid backup file structure.'), 'DE')
      ).toContain('Ungültiges Backup-Format');
      expect(
        formatSyncOrImportError(new Error('Invalid or corrupt journal JSON file.'), 'EN')
      ).toContain('Invalid journal file');
      expect(
        formatSyncOrImportError(new Error('Invalid or corrupt tasting note JSON structure.'), 'DE')
      ).toContain('Ungültige Tasting-Notiz-Datei');
      expect(
        formatSyncOrImportError(new Error('No valid tasting notes found in this file.'), 'EN')
      ).toContain('No valid tasting notes');
      expect(formatSyncOrImportError(new Error('popup_closed_by_user'), 'DE')).toContain(
        'Anmeldung abgebrochen'
      );
      expect(formatSyncOrImportError(new Error('access_denied'), 'EN')).toContain('denied');
      expect(formatSyncOrImportError(new Error('popup_blocked'), 'DE')).toContain('blockiert');
      expect(formatSyncOrImportError(new Error('CLIENT_ID_MISSING'), 'EN')).toContain(
        'Client ID is not configured'
      );
      expect(
        formatSyncOrImportError(new Error('Google Identity Services SDK could not be loaded.'), 'DE')
      ).toContain('Anmeldedienst');
      expect(formatSyncOrImportError(new Error('Failed to fetch'), 'EN')).toContain(
        'internet connection'
      );
      expect(formatSyncOrImportError(new Error('HTTP (503) service unavailable'), 'EN')).toContain(
        'temporarily unavailable'
      );
      expect(formatSyncOrImportError(new Error(''), 'EN')).toBe('An unknown error occurred.');
    });
  });

  describe('useAromaPinState pure reducer', () => {
    it('toggles pinned state cleanly and steps back from descriptor to category without side effects', () => {
      const { result } = renderHook(() => useAromaPinState());
      const categoryNode = {
        type: 'category' as const,
        categoryId: 'torf',
        categoryName: 'Peat & Smoke',
        categoryEmoji: '🔥',
        color: '#E65100',
        score: 9,
      };
      const descriptorNode = {
        type: 'descriptor' as const,
        categoryId: 'torf',
        categoryName: 'Peat & Smoke',
        categoryEmoji: '🔥',
        tagName: 'Peat',
        color: '#E65100',
        score: 9,
      };

      act(() => result.current.setHoveredNode(categoryNode));
      expect(result.current.activeNode?.categoryId).toBe('torf');

      act(() => result.current.togglePin(descriptorNode));
      expect(result.current.pinnedNode?.type).toBe('descriptor');
      expect(result.current.pinnedNode?.tagName).toBe('Peat');

      // Clicking the same descriptor steps back to category level and clears hover
      act(() => result.current.togglePin(descriptorNode));
      expect(result.current.pinnedNode?.type).toBe('category');
      expect(result.current.hoveredNode).toBeNull();

      // Clicking the active category toggles pin off completely
      act(() => result.current.togglePin(categoryNode));
      expect(result.current.pinnedNode).toBeNull();
      expect(result.current.activeNode).toBeNull();
    });
  });

  describe('Pluralization helper tn()', () => {
    it('selects singular for 1 and plural for 0 or >1 in DE and EN', () => {
      expect(tn('noteSingular', 'notePlural', 1, 'EN')).toBe('Note');
      expect(tn('noteSingular', 'notePlural', 0, 'EN')).toBe('Notes');
      expect(tn('noteSingular', 'notePlural', 5, 'EN')).toBe('Notes');
      expect(tn('noteSingular', 'notePlural', 1, 'DE')).toBe('Notiz');
      expect(tn('noteSingular', 'notePlural', 3, 'DE')).toBe('Notizen');
    });
  });

  describe('Pure aroma inference helpers & isolated test DB harness', () => {
    it('infers categories, emojis, and normalized plural/adjective search candidates purely', () => {
      expect(inferCategoryIdFromTagName('Islay Torfrauch')).toBe('torf');
      expect(inferCategoryIdFromTagName('Oloroso Sherry')).toBe('weinartig');
      expect(inferCategoryIdFromTagName('Sea Salt Brine')).toBe('maritim');
      expect(inferEmojiFromTagName('Dark Chocolate')).toBe('🍫');
      expect(inferEmojiFromTagName('Unknown Note', '🥃')).toBe('🥃');

      const candidates = generateAromaSearchCandidates('Dunkle Rosinen');
      expect(candidates).toContain('dunkle rosinen');
      expect(candidates).toContain('rosinen');
      expect(candidates).toContain('rosine');
    });

    it('provisions and tears down an isolated fake-indexeddb Dexie v5 instance via createTestDb', async () => {
      const { db: testDb, cleanup } = await createTestDb();
      try {
        expect(testDb.verno).toBe(5);
        await testDb.tombstones.put({ id: 'deleted-id', type: 'spirit', deletedAt: '2026-01-01T00:00:00.000Z' });
        const stored = await testDb.tombstones.get('deleted-id');
        expect(stored?.deletedAt).toBe('2026-01-01T00:00:00.000Z');
      } finally {
        await cleanup();
      }
    });
  });

  describe('Realistic user-event keyboard interaction in CustomFlavorModal', () => {
    it('allows typing an aroma name with userEvent and closing via Escape key', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <LanguageProvider>
          <CustomFlavorModal isOpen={true} onClose={onClose} onSave={vi.fn()} />
        </LanguageProvider>
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();

      const input = screen.getByRole('textbox', { name: /Name/i });
      await user.type(input, 'Smoked Fig');
      expect(input).toHaveValue('Smoked Fig');

      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
