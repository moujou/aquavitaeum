/**
 * Facade module preserving backward-compatible Google Drive sync & backup exports.
 * Core implementation lives in modular OOP layers:
 * - `@/lib/google/gis-token-client`
 * - `@/lib/google/drive-client`
 * - `@/lib/google/sync-error-formatter`
 * - `@/services/sync/drive-sync-engine`
 * - `@/lib/backup/backup-io` & `@/lib/backup/backup-codec`
 */

import { DriveClient } from '@/lib/google/drive-client';
import { DriveSyncEngine, type SyncStats } from '@/services/sync/drive-sync-engine';

export { GOOGLE_DRIVE_SCOPE, loadGoogleGsiScript, requestGoogleAccessToken } from '@/lib/google/gis-token-client';
export {
  DRIVE_REQUEST_TIMEOUT_MS,
  DRIVE_LIST_PAGE_SIZE,
  DriveApiError,
  DriveClient,
  fetchDriveUserProfile,
  type DriveErrorKind,
  type DriveClientInterface,
  type DriveUserProfile,
  type GoogleDriveFile,
} from '@/lib/google/drive-client';
export { formatSyncOrImportError } from '@/lib/google/sync-error-formatter';
export {
  GOOGLE_DRIVE_ROOT_FOLDER,
  JOURNAL_METADATA_FILE,
  DELETIONS_MANIFEST_FILE,
  DriveSyncEngine,
  sanitizeFileName,
  getDriveSpiritFileName,
  type SyncStats,
} from '@/services/sync/drive-sync-engine';
export { AROMA_CATALOG_FILE } from '@/lib/aroma-catalog-sync';
export { isValidSpiritData } from '@/lib/schemas/spirit.schema';
export type { AquaVitaeumFullBackup } from '@/lib/backup/backup-io';
export {
  downloadLocalBackupFile,
  exportSingleSpiritFile,
  exportJournalsToFile,
  exportSpiritsToFile,
} from '@/lib/backup/backup-io';
export {
  importLocalBackupFile,
  parseSingleSpiritFile,
  importJournalFile,
  importSpiritsIntoJournal,
} from '@/lib/backup/backup-codec';

// Convenience functional adapters delegating to `DriveClient` & `DriveSyncEngine`

export function findOrCreateDriveFolder(token: string, folderName: string, parentId?: string) {
  return new DriveClient(token).findOrCreateFolder(folderName, parentId);
}

export function listDriveSubfolders(token: string, parentId: string) {
  return new DriveClient(token).listSubfolders(parentId);
}

export function listDriveFiles(token: string, parentId: string) {
  return new DriveClient(token).listFiles(parentId);
}

export function deleteDriveFile(token: string, fileId: string) {
  return new DriveClient(token).deleteFile(fileId);
}

export function renameDriveFile(token: string, fileId: string, newName: string) {
  return new DriveClient(token).renameFile(fileId, newName);
}

export function readDriveJsonFile<T>(token: string, fileId: string) {
  return new DriveClient(token).readJson<T>(fileId);
}

export function writeDriveJsonFile(
  token: string,
  parentId: string,
  fileName: string,
  data: unknown,
  existingFileId?: string,
  appProperties?: Record<string, string>
) {
  return new DriveClient(token).writeJson(parentId, fileName, data, existingFileId, appProperties);
}

export function performGoogleDriveSync(token: string): Promise<SyncStats> {
  return new DriveSyncEngine(new DriveClient(token)).run();
}
