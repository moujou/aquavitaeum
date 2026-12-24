/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from 'vitest';
import { runLegacySpiritMigration } from '@/lib/db';

describe('Database Migration', () => {
  it('correctly creates a default journal if none exist and assigns it to all spirits', async () => {
    // Mock the journals table
    const mockJournals: any[] = [];
    const journalsCountMock = vi.fn().mockResolvedValue(0);
    const journalsAddMock = vi.fn().mockImplementation((j) => {
      mockJournals.push(j);
      return Promise.resolve();
    });

    // Mock the spirits table and collection
    const mockSpirits = [
      { id: '1', name: 'Ardbeg', journalId: undefined },
      { id: '2', name: 'Lagavulin', journalId: 'other-journal' },
    ];
    const modifyMock = vi.fn().mockImplementation((callback) => {
      mockSpirits.forEach(callback);
      return Promise.resolve();
    });
    const toCollectionMock = vi.fn().mockReturnValue({
      modify: modifyMock,
    });

    // Mock Dexie Transaction
    const mockTx = {
      table: vi.fn().mockImplementation((tableName) => {
        if (tableName === 'journals') {
          return {
            count: journalsCountMock,
            add: journalsAddMock,
          };
        }
        if (tableName === 'spirits') {
          return {
            toCollection: toCollectionMock,
          };
        }
        return null;
      }),
    } as any;

    // Define the migration logic (extracted from db.ts v2)
    const runMigration = async (tx: any) => {
      const defaultId = 'default-compendium';
      const count = await tx.table('journals').count();
      if (count === 0) {
        await tx.table('journals').add({
          id: defaultId,
          name: 'My Journal',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      
      await tx.table('spirits').toCollection().modify((spirit: any) => {
        if (!spirit.journalId) {
          spirit.journalId = defaultId;
        }
      });
    };

    await runMigration(mockTx);

    // Assert default journal creation
    expect(journalsCountMock).toHaveBeenCalled();
    expect(journalsAddMock).toHaveBeenCalledWith(expect.objectContaining({
      id: 'default-compendium',
      name: 'My Journal',
    }));
    expect(mockJournals.length).toBe(1);

    // Assert mapping of unassigned spirits
    expect(toCollectionMock).toHaveBeenCalled();
    expect(modifyMock).toHaveBeenCalled();
    expect(mockSpirits[0].journalId).toBe('default-compendium');
    expect(mockSpirits[1].journalId).toBe('other-journal'); // kept original
  });

  it('v4 runLegacySpiritMigration repairs legacy alpha spirits while preserving existing IDs and clean records', async () => {
    const mockJournals: any[] = [
      {
        id: 'default-compendium',
        name: 'My Journal',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const mockSpirits: any[] = [
      {
        id: 'new-1734567890123',
        journalId: 'ghost-journal',
        spiritType: 'Single Malt Scotch',
        name: 'Legacy Ardbeg 10',
        glance: 'Smooth',
        dateTasted: '2026-01-05',
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
        journalId: 'default-compendium',
        spiritType: 'Bourbon',
        name: 'Modern Blantons',
        glance: ['Oily'],
        createdAt: '2026-06-01T10:00:00.000Z',
        updatedAt: '2026-06-02T10:00:00.000Z',
      },
      {
        id: '',
        journalId: 'default-compendium',
        spiritType: 'Irish Whiskey',
        name: 'Missing ID Spirit',
      },
    ];

    const putSpy = vi.fn().mockImplementation(async (record: any) => {
      const idx = mockSpirits.findIndex((s) => s.id === record.id);
      if (idx !== -1) mockSpirits[idx] = record;
      else mockSpirits.push(record);
    });
    const deleteSpy = vi.fn().mockResolvedValue(undefined);

    const mockTx = {
      table: vi.fn().mockImplementation((tableName: string) => {
        if (tableName === 'journals') {
          return {
            toArray: vi.fn().mockResolvedValue(mockJournals),
            add: vi.fn().mockImplementation(async (j: any) => mockJournals.push(j)),
          };
        }
        if (tableName === 'spirits') {
          return {
            toArray: vi.fn().mockResolvedValue([...mockSpirits]),
            put: putSpy,
            delete: deleteSpy,
          };
        }
        return null;
      }),
    } as any;

    await runLegacySpiritMigration(mockTx);

    // Only the 2 legacy/broken records should have been written back, leaving the modern record untouched
    expect(putSpy).toHaveBeenCalledTimes(2);

    const repairedAlpha = mockSpirits.find((s) => s.id === 'new-1734567890123');
    expect(repairedAlpha).toBeDefined();
    expect(repairedAlpha.id).toBe('new-1734567890123');
    expect(repairedAlpha.glance).toEqual(['Smooth']);
    expect(repairedAlpha.journalId).toBe('default-compendium');
    expect(repairedAlpha.updatedAt).toBeDefined();
    expect(repairedAlpha.createdAt).toBe('2026-01-05T00:00:00.000Z');

    const modernSpirit = mockSpirits.find((s) => s.id === '550e8400-e29b-41d4-a716-446655440000');
    expect(modernSpirit.updatedAt).toBe('2026-06-02T10:00:00.000Z');

    const generatedIdCall = putSpy.mock.calls.find((call) => call[0].name === 'Missing ID Spirit');
    expect(generatedIdCall).toBeDefined();
    expect(generatedIdCall![0].id).toMatch(/^[0-9a-f-]{36}$/i);
  });
});
