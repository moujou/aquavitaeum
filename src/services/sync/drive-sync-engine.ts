import { db } from '@/lib/db';
import { Journal, Spirit } from '@/types/spirit.types';
import {
  normalizeLegacySpirit,
  parseSafeTimestamp,
  parseSpiritData,
} from '@/lib/schemas/spirit.schema';
import { parseJournalData } from '@/lib/schemas/journal.schema';
import { parseDeletionsManifest } from '@/lib/schemas/deletions.schema';
import { notifyRemoteSyncCompleted } from '@/lib/sync-events';
import { DEFAULT_JOURNAL_ID } from '@/data/radar-dimensions';
import { getTombstones, isTombstoned, mergeRemoteTombstones } from '@/lib/sync-tombstones';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';
import { AromaCatalogDriveSync, AromaCatalogMerger } from '@/lib/aroma-catalog-sync';
import {
  purgeTombstonedLocals,
  rehomeOrphanedSpirits,
  upsertSpiritIfNewer,
} from '@/lib/repositories/spirit-repository';
import { STORAGE_KEYS } from '@/lib/storage-keys';
import type { DriveClientInterface, GoogleDriveFile } from '@/lib/google/drive-client';

export const GOOGLE_DRIVE_ROOT_FOLDER = 'Aqua Vitaeum';
export const JOURNAL_METADATA_FILE = '_journal.json';
export const DELETIONS_MANIFEST_FILE = '_deletions.json';

export interface SyncStats {
  pushedSpirits: number;
  pulledSpirits: number;
  pushedJournals: number;
  pulledJournals: number;
  pushedAromas?: number;
  pulledAromas?: number;
  deletedRemotes: number;
  skippedInvalidFiles: number;
  lastSyncedAt: string;
}

interface RemoteFolderEntry {
  folderId: string;
  folderName: string;
  metaFileId?: string;
  metaRecordUpdatedAt?: string;
  metaModifiedTime?: string;
  files: GoogleDriveFile[];
}

interface SyncCounters {
  pushedSpirits: number;
  pulledSpirits: number;
  pushedJournals: number;
  pulledJournals: number;
  deletedRemotes: number;
  skippedInvalidFiles: number;
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Untitled';
}

export function getDriveSpiritFileName(spiritId: string): string {
  return `spirit_${spiritId}.json`;
}

/**
 * Bidirectional Google Drive Delta-Sync Engine with Dependency Injection.
 * Coordinates tombstones, Aroma Catalog sync, safe duplicate-folder merging,
 * clock-skew-free record LWW via `appProperties.recordUpdatedAt`, and transactional upserts.
 */
export class DriveSyncEngine {
  private readonly client: DriveClientInterface;

  constructor(client: DriveClientInterface) {
    this.client = client;
  }

  public async run(): Promise<SyncStats> {
    const counters: SyncCounters = {
      pushedSpirits: 0,
      pulledSpirits: 0,
      pushedJournals: 0,
      pulledJournals: 0,
      deletedRemotes: 0,
      skippedInvalidFiles: 0,
    };

    const rootFolderId = await this.client.findOrCreateFolder(GOOGLE_DRIVE_ROOT_FOLDER);
    const rootFiles = await this.client.listFiles(rootFolderId);

    await this.pullDeletionsManifest(rootFiles);
    const aromaSyncResult = await this.syncAromaCatalog(rootFolderId, rootFiles, counters);
    const deletedLocals = await purgeTombstonedLocals(isTombstoned);

    const localJournals = await db.journals.toArray();
    const localSpirits = await db.spirits.toArray();
    const localSpiritMap = new Map<string, Spirit>(localSpirits.map((s) => [s.id, s]));

    const remoteFolderByJournalId = await this.pullRemoteFolders(
      rootFolderId,
      localJournals,
      localSpiritMap,
      counters
    );

    const refreshedLocalJournals = await db.journals.toArray();
    const validLocalJournalIds = new Set(refreshedLocalJournals.map((j) => j.id));
    const fallbackPushJournalId =
      refreshedLocalJournals.find((j) => j.id === DEFAULT_JOURNAL_ID)?.id ??
      refreshedLocalJournals[0]?.id;

    if (fallbackPushJournalId) {
      await rehomeOrphanedSpirits(fallbackPushJournalId, validLocalJournalIds);
    }

    const refreshedLocalSpirits = await db.spirits.toArray();
    await this.pushLocalFolders(
      rootFolderId,
      refreshedLocalJournals,
      refreshedLocalSpirits,
      remoteFolderByJournalId,
      counters
    );

    await this.uploadDeletionsManifest(rootFolderId, rootFiles);

    const nowIso = new Date().toISOString();
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.lastSyncTime, nowIso);
    }

    if (
      counters.pulledSpirits > 0 ||
      counters.pulledJournals > 0 ||
      counters.deletedRemotes > 0 ||
      deletedLocals > 0 ||
      aromaSyncResult.localChanged
    ) {
      notifyRemoteSyncCompleted();
    }

    return {
      ...counters,
      pushedAromas: aromaSyncResult.pushedItems,
      pulledAromas: aromaSyncResult.pulledItems,
      lastSyncedAt: nowIso,
    };
  }

  private async pullDeletionsManifest(rootFiles: GoogleDriveFile[]): Promise<void> {
    const remoteDeletionsFile = rootFiles.find((f) => f.name === DELETIONS_MANIFEST_FILE);
    if (!remoteDeletionsFile) return;
    const rawDeletions = await this.client.readJson<unknown>(remoteDeletionsFile.id);
    const validated = parseDeletionsManifest(rawDeletions);
    if (validated) {
      mergeRemoteTombstones(validated);
    }
  }

  private async syncAromaCatalog(
    rootFolderId: string,
    rootFiles: GoogleDriveFile[],
    counters: SyncCounters
  ) {
    const aromaSync = new AromaCatalogDriveSync(
      {
        readJson: <T>(fileId: string) => this.client.readJson<T>(fileId),
        writeJson: (parentId: string, fileName: string, data: unknown, existingFileId?: string) =>
          this.client.writeJson(parentId, fileName, data, existingFileId),
      },
      aromaCatalogStore,
      new AromaCatalogMerger(isTombstoned)
    );
    const result = await aromaSync.sync(rootFolderId, rootFiles);
    if (result.skippedInvalidRemote) {
      counters.skippedInvalidFiles++;
    }
    return result;
  }

  private async pullRemoteFolders(
    rootFolderId: string,
    localJournals: Journal[],
    localSpiritMap: Map<string, Spirit>,
    counters: SyncCounters
  ): Promise<Map<string, RemoteFolderEntry>> {
    const remoteFolders = await this.client.listSubfolders(rootFolderId);
    const seenJournalIds = new Set<string>();
    const remoteFolderByJournalId = new Map<string, RemoteFolderEntry>();

    for (const folder of remoteFolders) {
      if (isTombstoned(folder.id) || isTombstoned(folder.name)) {
        if (await this.client.deleteFile(folder.id)) counters.deletedRemotes++;
        continue;
      }

      const folderFiles = await this.client.listFiles(folder.id);
      const journalMetaFile = folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);
      const resolvedMeta = await this.resolveRemoteJournalMeta(folder, journalMetaFile);

      if (isTombstoned(resolvedMeta.id, resolvedMeta.updatedAt)) {
        if (await this.client.deleteFile(folder.id)) counters.deletedRemotes++;
        continue;
      }

      const existingLocal = localJournals.find(
        (j) =>
          j.id === resolvedMeta.id || j.name.toLowerCase() === resolvedMeta.name.toLowerCase()
      );
      const resolvedJournalId = existingLocal ? existingLocal.id : resolvedMeta.id;

      // Safe duplicate folder handling: merge all spirits BEFORE deleting the duplicate folder
      if (seenJournalIds.has(resolvedJournalId)) {
        const primary = remoteFolderByJournalId.get(resolvedJournalId);
        await this.processFolderSpiritFiles(
          folder.id,
          primary ? primary.folderId : folder.id,
          folderFiles,
          resolvedJournalId,
          localSpiritMap,
          counters
        );
        if (await this.client.deleteFile(folder.id)) counters.deletedRemotes++;
        continue;
      }
      seenJournalIds.add(resolvedJournalId);

      if (!existingLocal) {
        await db.journals.put({ ...resolvedMeta, id: resolvedJournalId });
        counters.pulledJournals++;
      } else {
        const localDate = parseSafeTimestamp(existingLocal.updatedAt || existingLocal.createdAt);
        const remoteDate = parseSafeTimestamp(resolvedMeta.updatedAt || resolvedMeta.createdAt);
        const shouldAdoptCover = !existingLocal.coverImage && !!resolvedMeta.coverImage;
        if (remoteDate > localDate || shouldAdoptCover) {
          await db.journals.update(existingLocal.id, {
            name: resolvedMeta.name,
            description: resolvedMeta.description || existingLocal.description,
            updatedAt: resolvedMeta.updatedAt,
            coverImage: resolvedMeta.coverImage || existingLocal.coverImage,
            ...(resolvedMeta.color ? { color: resolvedMeta.color } : {}),
          });
          counters.pulledJournals++;
        }
      }

      remoteFolderByJournalId.set(resolvedJournalId, {
        folderId: folder.id,
        folderName: folder.name,
        metaFileId: journalMetaFile?.id,
        metaRecordUpdatedAt:
          journalMetaFile?.appProperties?.recordUpdatedAt || resolvedMeta.updatedAt,
        metaModifiedTime: journalMetaFile?.modifiedTime,
        files: folderFiles,
      });

      await this.processFolderSpiritFiles(
        folder.id,
        folder.id,
        folderFiles,
        resolvedJournalId,
        localSpiritMap,
        counters
      );
    }

    return remoteFolderByJournalId;
  }

  private async resolveRemoteJournalMeta(
    folder: GoogleDriveFile,
    metaFile?: GoogleDriveFile
  ): Promise<Journal> {
    const nowIso = new Date().toISOString();
    const fallback: Journal = {
      id: folder.id,
      name: folder.name,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    if (!metaFile) return fallback;

    const rawMeta = await this.client.readJson<unknown>(metaFile.id);
    const parsed = parseJournalData(rawMeta);
    if (parsed) return parsed;

    if (rawMeta && typeof rawMeta === 'object' && typeof (rawMeta as Partial<Journal>).name === 'string') {
      const partial = rawMeta as Partial<Journal>;
      const withId = parseJournalData({ ...partial, id: partial.id || folder.id });
      if (withId) return withId;
    }
    return fallback;
  }

  private async processFolderSpiritFiles(
    folderId: string,
    targetFolderId: string,
    folderFiles: GoogleDriveFile[],
    journalId: string,
    localSpiritMap: Map<string, Spirit>,
    counters: SyncCounters
  ): Promise<void> {
    const canonicalFiles = folderFiles.filter(
      (f) => f.name.startsWith('spirit_') && f.name.endsWith('.json')
    );

    for (const file of canonicalFiles) {
      const extractedId = file.name.slice('spirit_'.length, -'.json'.length);
      if (isTombstoned(extractedId)) {
        if (await this.client.deleteFile(file.id)) counters.deletedRemotes++;
        continue;
      }

      const localSpirit = localSpiritMap.get(extractedId);
      const localTime = localSpirit
        ? parseSafeTimestamp(localSpirit.updatedAt || localSpirit.dateTasted)
        : 0;

      const stampedRemoteTime = parseSafeTimestamp(file.appProperties?.recordUpdatedAt);
      if (localSpirit && stampedRemoteTime > 0 && stampedRemoteTime <= localTime) continue;

      const remoteModTime = parseSafeTimestamp(file.modifiedTime);
      if (localSpirit && stampedRemoteTime === 0 && remoteModTime > 0 && remoteModTime <= localTime) {
        continue;
      }

      const parsedData = await this.client.readJson<unknown>(file.id);
      const originalRemoteTs =
        parsedData && typeof parsedData === 'object'
          ? ((parsedData as Partial<Spirit>).updatedAt || (parsedData as Partial<Spirit>).dateTasted)
          : undefined;

      const { normalized, repaired } = normalizeLegacySpirit(parsedData, {
        fallbackId: extractedId,
        fallbackJournalId: journalId,
        fillMissingTimestamps: true,
      });

      const validated = parseSpiritData(normalized);
      if (!validated) {
        console.warn(`[Aqua Vitaeum Sync] Skipping invalid file in Drive: ${file.name}`);
        counters.skippedInvalidFiles++;
        continue;
      }

      validated.journalId = journalId;
      if (isTombstoned(validated.id, originalRemoteTs)) {
        if (await this.client.deleteFile(file.id)) counters.deletedRemotes++;
        continue;
      }

      if (repaired) validated.updatedAt = new Date().toISOString();

      const remoteRecordTime = parseSafeTimestamp(validated.updatedAt || validated.dateTasted);
      if (!localSpirit || repaired || remoteRecordTime > localTime) {
        const res = await upsertSpiritIfNewer(validated, { forceOverwrite: repaired });
        if (res.written) {
          localSpiritMap.set(res.spirit.id, res.spirit);
          counters.pulledSpirits++;
        }
      }
    }

    const legacyFiles = folderFiles.filter(
      (f) => f.name !== JOURNAL_METADATA_FILE && f.name.endsWith('.json') && !f.name.startsWith('spirit_')
    );

    for (const file of legacyFiles) {
      const parsedData = await this.client.readJson<unknown>(file.id);
      const originalRemoteTs =
        parsedData && typeof parsedData === 'object'
          ? ((parsedData as Partial<Spirit>).updatedAt || (parsedData as Partial<Spirit>).dateTasted)
          : undefined;

      const { normalized, repaired } = normalizeLegacySpirit(parsedData, {
        fallbackJournalId: journalId,
        fillMissingTimestamps: true,
      });

      const validated = parseSpiritData(normalized);
      if (!validated) {
        console.warn(
          `[Aqua Vitaeum Sync] Skipping unrecognized or invalid legacy file in Drive: ${file.name}`
        );
        counters.skippedInvalidFiles++;
        continue;
      }

      validated.journalId = journalId;
      if (isTombstoned(validated.id, originalRemoteTs)) {
        if (await this.client.deleteFile(file.id)) counters.deletedRemotes++;
        continue;
      }

      if (repaired) validated.updatedAt = new Date().toISOString();

      if (!localSpiritMap.has(validated.id)) {
        const res = await upsertSpiritIfNewer(validated);
        if (res.written) {
          localSpiritMap.set(res.spirit.id, res.spirit);
          counters.pulledSpirits++;
        }
      }

      const canonicalName = getDriveSpiritFileName(validated.id);
      const existsInTarget =
        folderId === targetFolderId && canonicalFiles.some((f) => f.name === canonicalName);
      if (!existsInTarget) {
        const spiritToUpload = localSpiritMap.get(validated.id) || validated;
        await this.client.writeJson(targetFolderId, canonicalName, spiritToUpload, undefined, {
          recordUpdatedAt: spiritToUpload.updatedAt || spiritToUpload.dateTasted || '',
        });
        counters.pushedSpirits++;
      }

      if (await this.client.deleteFile(file.id)) counters.deletedRemotes++;
    }
  }

  private async pushLocalFolders(
    rootFolderId: string,
    localJournals: Journal[],
    localSpirits: Spirit[],
    remoteFolderByJournalId: Map<string, RemoteFolderEntry>,
    counters: SyncCounters
  ): Promise<void> {
    for (const journal of localJournals) {
      if (isTombstoned(journal.id)) continue;

      const targetFolderName = sanitizeFileName(journal.name);
      const existingRemote = remoteFolderByJournalId.get(journal.id);

      let journalFolderId: string;
      let existingMetaFileId: string | undefined;
      let remoteMetaTime = 0;
      let folderFiles: GoogleDriveFile[];

      if (existingRemote) {
        journalFolderId = existingRemote.folderId;
        existingMetaFileId = existingRemote.metaFileId;
        remoteMetaTime =
          parseSafeTimestamp(existingRemote.metaRecordUpdatedAt) ||
          parseSafeTimestamp(existingRemote.metaModifiedTime);
        folderFiles = existingRemote.files;

        if (existingRemote.folderName !== targetFolderName) {
          try {
            await this.client.renameFile(journalFolderId, targetFolderName);
            existingRemote.folderName = targetFolderName;
          } catch (renameErr) {
            console.warn(
              `[Aqua Vitaeum Sync] Failed to rename folder ${journalFolderId} to ${targetFolderName}:`,
              renameErr
            );
          }
        }
      } else {
        journalFolderId = await this.client.findOrCreateFolder(targetFolderName, rootFolderId);
        folderFiles = await this.client.listFiles(journalFolderId);
        const existingMeta = folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);
        existingMetaFileId = existingMeta?.id;
        remoteMetaTime =
          parseSafeTimestamp(existingMeta?.appProperties?.recordUpdatedAt) ||
          parseSafeTimestamp(existingMeta?.modifiedTime);
      }

      const existingMetaFile = existingMetaFileId
        ? folderFiles.find((f) => f.id === existingMetaFileId)
        : folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);

      const localJournalUpdatedAt =
        journal.updatedAt || journal.createdAt || new Date().toISOString();
      if (!existingMetaFile || parseSafeTimestamp(localJournalUpdatedAt) > remoteMetaTime) {
        await this.client.writeJson(
          journalFolderId,
          JOURNAL_METADATA_FILE,
          {
            id: journal.id,
            name: journal.name,
            description: journal.description,
            createdAt: journal.createdAt,
            updatedAt: localJournalUpdatedAt,
            coverImage: journal.coverImage,
            color: journal.color,
          },
          existingMetaFile?.id,
          { recordUpdatedAt: localJournalUpdatedAt }
        );
        counters.pushedJournals++;
      }

      const journalSpirits = localSpirits.filter((s) => s.journalId === journal.id);
      for (const spirit of journalSpirits) {
        if (isTombstoned(spirit.id)) continue;

        const canonicalFileName = getDriveSpiritFileName(spirit.id);
        const existingSpiritFile = folderFiles.find((f) => f.name === canonicalFileName);
        const localSpiritUpdatedAt =
          spirit.updatedAt || spirit.dateTasted || new Date().toISOString();
        const remoteRecordTime =
          parseSafeTimestamp(existingSpiritFile?.appProperties?.recordUpdatedAt) ||
          parseSafeTimestamp(existingSpiritFile?.modifiedTime);

        if (
          !existingSpiritFile ||
          parseSafeTimestamp(localSpiritUpdatedAt) > remoteRecordTime
        ) {
          await this.client.writeJson(
            journalFolderId,
            canonicalFileName,
            spirit,
            existingSpiritFile?.id,
            { recordUpdatedAt: localSpiritUpdatedAt }
          );
          counters.pushedSpirits++;
        }
      }
    }
  }

  private async uploadDeletionsManifest(
    rootFolderId: string,
    rootFiles: GoogleDriveFile[]
  ): Promise<void> {
    const tombstones = getTombstones();
    if (Object.keys(tombstones).length === 0) return;

    const existingDeletionsFile = rootFiles.find((f) => f.name === DELETIONS_MANIFEST_FILE);
    await this.client.writeJson(
      rootFolderId,
      DELETIONS_MANIFEST_FILE,
      {
        version: 1,
        updatedAt: new Date().toISOString(),
        deletions: tombstones,
      },
      existingDeletionsFile?.id
    );
  }
}
