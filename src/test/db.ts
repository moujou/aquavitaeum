import { AquaVitaeumDatabase } from '@/lib/db';

let testDbCounter = 0;

/**
 * Creates an isolated real Dexie database backed by fake-indexeddb.
 * Always call `await cleanup()` in `afterEach` to close and delete the DB.
 */
export async function createTestDb(name?: string): Promise<{
  db: AquaVitaeumDatabase;
  cleanup: () => Promise<void>;
}> {
  const dbName = name ?? `AquaVitaeumTestDB_${Date.now()}_${++testDbCounter}`;
  const db = new AquaVitaeumDatabase(dbName);
  await db.open();
  return {
    db,
    cleanup: async () => {
      db.close();
      await db.delete();
    },
  };
}
