import { db } from '@/lib/db';
import { AromaCatalogSnapshot, Journal, Spirit } from '@/types/spirit.types';
import {
  isValidSpiritData,
  normalizeLegacySpirit,
  parseSafeTimestamp,
} from '@/lib/schemas/spirit.schema';
import { isValidJournalData } from '@/lib/schemas/journal.schema';
import { sanitizeAromaCatalogSnapshot } from '@/lib/schemas/aroma-catalog.schema';
import { notifyRemoteSyncCompleted } from '@/lib/sync-events';
import { generateUuid } from '@/lib/spirit-utils';
import {
  getTombstones,
  isTombstoned,
  removeTombstone,
  mergeRemoteTombstones,
  type TombstoneType,
} from '@/lib/sync-tombstones';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';
import {
  AROMA_CATALOG_FILE,
  AromaCatalogDriveSync,
  AromaCatalogMerger,
} from '@/lib/aroma-catalog-sync';

// ─── Constants & Types ────────────────────────────────────────────────────────

export const GOOGLE_DRIVE_ROOT_FOLDER = 'Aqua Vitaeum';
export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const JOURNAL_METADATA_FILE = '_journal.json';
export const DELETIONS_MANIFEST_FILE = '_deletions.json';
export { AROMA_CATALOG_FILE };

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

export interface AquaVitaeumFullBackup {
  version: number;
  exportedAt: string;
  journals: Journal[];
  spirits: Spirit[];
  aromaCatalog?: AromaCatalogSnapshot;
}

interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
}

// ─── 1. Google Identity Services (GIS) Token Client ───────────────────────────

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: string }) => void;
            error_callback?: (err: unknown) => void;
          }) => {
            requestAccessToken: () => void;
          };
        };
      };
    };
  }
}

/**
 * Dynamically loads the official Google Identity Services client script
 */
export async function loadGoogleGsiScript(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (window.google?.accounts?.oauth2) return;

  return new Promise((resolve, reject) => {
    const existingScript = document.getElementById('google-gsi-client');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve());
      existingScript.addEventListener('error', (err) => reject(err));
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.body.appendChild(script);
  });
}

/**
 * Requests an OAuth 2.0 access token with drive.file scope using Google Identity Services.
 * Supports silent token refresh via prompt: '' or explicit consent via prompt: 'consent'.
 */
export async function requestGoogleAccessToken(
  clientId: string,
  prompt: '' | 'consent' | 'select_account' = ''
): Promise<string> {
  await loadGoogleGsiScript();

  const google = typeof window !== 'undefined' ? window.google : undefined;
  if (!google?.accounts?.oauth2) {
    throw new Error('Google Identity Services SDK could not be loaded.');
  }

  return new Promise((resolve, reject) => {
    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: GOOGLE_DRIVE_SCOPE,
        callback: (resp) => {
          if (resp.error) {
            reject(new Error(resp.error));
          } else if (resp.access_token) {
            resolve(resp.access_token);
          } else {
            reject(new Error('No access token returned from Google.'));
          }
        },
        error_callback: (err) => {
          reject(new Error(`OAuth initialization error: ${String(err)}`));
        },
      });

      (client as unknown as { requestAccessToken: (config?: { prompt?: string }) => void }).requestAccessToken(
        prompt ? { prompt } : { prompt: '' }
      );
    } catch (err) {
      reject(err);
    }
  });
}

// ─── 2. Google Drive REST API v3 Helpers ──────────────────────────────────────

async function driveApiFetch(
  endpoint: string,
  token: string,
  options: RequestInit = {}
): Promise<Response> {
  const url = endpoint.startsWith('https://')
    ? endpoint
    : `https://www.googleapis.com/drive/v3/${endpoint}`;

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(`Google Drive API error (${res.status}): ${errorText || res.statusText}`);
  }
  return res;
}

/**
 * Finds or creates a folder in Google Drive
 */
export async function findOrCreateDriveFolder(
  token: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  let query = `mimeType='application/vnd.google-apps.folder' and name='${folderName.replace(/'/g, "\\'")}' and trashed=false`;
  if (parentId) {
    query += ` and '${parentId}' in parents`;
  }

  const listRes = await driveApiFetch(`files?q=${encodeURIComponent(query)}&fields=files(id,name)`, token);
  const data = await listRes.json();

  if (data.files && data.files.length > 0) {
    return data.files[0].id;
  }

  // Create folder
  const createRes = await driveApiFetch('files', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: parentId ? [parentId] : undefined,
    }),
  });

  const createdData = await createRes.json();
  return createdData.id;
}

/**
 * Lists all subfolders inside a parent folder in Google Drive
 */
export async function listDriveSubfolders(
  token: string,
  parentId: string
): Promise<GoogleDriveFile[]> {
  const query = `mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`;
  const res = await driveApiFetch(`files?q=${encodeURIComponent(query)}&fields=files(id,name,modifiedTime)`, token);
  const data = await res.json();
  return data.files || [];
}

/**
 * Lists all files inside a parent folder in Google Drive
 */
export async function listDriveFiles(
  token: string,
  parentId: string
): Promise<GoogleDriveFile[]> {
  const query = `'${parentId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`;
  const res = await driveApiFetch(`files?q=${encodeURIComponent(query)}&fields=files(id,name,mimeType,modifiedTime)`, token);
  const data = await res.json();
  return data.files || [];
}

/**
 * Deletes a file or folder from Google Drive
 */
export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  try {
    await driveApiFetch(`files/${fileId}`, token, { method: 'DELETE' });
  } catch (err) {
    console.warn(`[Aqua Vitaeum Sync] Failed to delete file ${fileId} in Drive:`, err);
  }
}

/**
 * Renames an existing file or folder in Google Drive via PATCH
 */
export async function renameDriveFile(token: string, fileId: string, newName: string): Promise<void> {
  await driveApiFetch(`files/${fileId}`, token, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: newName }),
  });
}

/**
 * Reads and parses a JSON file from Google Drive
 */
export async function readDriveJsonFile<T>(
  token: string,
  fileId: string
): Promise<T | null> {
  try {
    const res = await driveApiFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, token);
    return (await res.json()) as T;
  } catch (err) {
    console.warn(`Failed to parse Drive file ${fileId}:`, err);
    return null;
  }
}

/**
 * Writes or updates a JSON file inside a parent folder in Google Drive
 */
export async function writeDriveJsonFile(
  token: string,
  parentId: string,
  fileName: string,
  data: unknown,
  existingFileId?: string
): Promise<string> {
  const fileContent = JSON.stringify(data, null, 2);

  if (existingFileId) {
    // Update existing file content
    const res = await driveApiFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`,
      token,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: fileContent,
      }
    );
    const updated = await res.json();
    return updated.id;
  }

  // Create new file via multipart upload
  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const metadata = {
    name: fileName,
    parents: [parentId],
    mimeType: 'application/json',
  };

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    fileContent +
    closeDelimiter;

  const res = await driveApiFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    token,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartRequestBody,
    }
  );

  const created = await res.json();
  return created.id;
}

// ─── 3. Domain Sync Engine (Aqua Vitaeum Folder Hierarchy) ───────────────────

/**
 * Sanitizes a string for safe filesystem and Google Drive filenames
 */
export function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Untitled';
}

/**
 * Returns the canonical Google Drive filename for a spirit tasting note
 */
export function getDriveSpiritFileName(spiritId: string): string {
  return `spirit_${spiritId}.json`;
}

export { isValidSpiritData } from '@/lib/schemas/spirit.schema';

/**
 * Executes a full bidirectional sync with Google Drive using transparent folder hierarchy:
 * Aqua Vitaeum/
 * └── [Journal Name]/
 *      ├── _journal.json
 *      └── spirit_[UUID].json
 */
export async function performGoogleDriveSync(token: string): Promise<SyncStats> {
  let pushedSpirits = 0;
  let pulledSpirits = 0;
  let pushedJournals = 0;
  let pulledJournals = 0;
  let deletedRemotes = 0;
  let skippedInvalidFiles = 0;

  // 1. Ensure Root "Aqua Vitaeum" folder exists in Drive
  const rootFolderId = await findOrCreateDriveFolder(token, GOOGLE_DRIVE_ROOT_FOLDER);
  const rootFiles = await listDriveFiles(token, rootFolderId);

  // 2. Sync Deletions Manifest (_deletions.json in Root folder)
  const remoteDeletionsFile = rootFiles.find((f) => f.name === DELETIONS_MANIFEST_FILE);
  if (remoteDeletionsFile) {
    const remoteDeletions = await readDriveJsonFile<{
      deletions?: Record<string, { type?: TombstoneType; deletedAt: string }>;
    }>(token, remoteDeletionsFile.id);
    if (remoteDeletions?.deletions) {
      mergeRemoteTombstones(remoteDeletions.deletions);
    }
  }

  // 2b. Sync Custom Aroma Catalog (_aroma_catalog.json in Root folder) via OOP AromaCatalogDriveSync
  const aromaSync = new AromaCatalogDriveSync(
    {
      readJson: <T>(fileId: string) => readDriveJsonFile<T>(token, fileId),
      writeJson: (parentId: string, fileName: string, data: unknown, existingFileId?: string) =>
        writeDriveJsonFile(token, parentId, fileName, data, existingFileId),
    },
    aromaCatalogStore,
    new AromaCatalogMerger(isTombstoned)
  );
  const aromaSyncResult = await aromaSync.sync(rootFolderId, rootFiles);
  if (aromaSyncResult.skippedInvalidRemote) {
    skippedInvalidFiles++;
  }

  // 3. Purge any locally stored spirits/journals that are tombstoned
  let deletedLocals = 0;
  const localSpiritsBefore = await db.spirits.toArray();
  for (const s of localSpiritsBefore) {
    if (isTombstoned(s.id, s.updatedAt || s.dateTasted)) {
      await db.spirits.delete(s.id);
      deletedLocals++;
    }
  }
  const localJournalsBefore = await db.journals.toArray();
  for (const j of localJournalsBefore) {
    if (isTombstoned(j.id, j.updatedAt || j.createdAt)) {
      await db.journals.delete(j.id);
      await db.spirits.where('journalId').equals(j.id).delete();
      deletedLocals++;
    }
  }

  // 4. Load all active local records from Dexie IndexedDB
  const localJournals = await db.journals.toArray();
  const localSpirits = await db.spirits.toArray();
  const localSpiritMap = new Map<string, Spirit>(localSpirits.map((s) => [s.id, s]));

  // 5. Scan remote Google Drive folder structure
  const remoteJournalFolders = await listDriveSubfolders(token, rootFolderId);
  const seenRemoteJournalIds = new Set<string>();
  const remoteFolderByJournalId = new Map<
    string,
    { folderId: string; folderName: string; metaFileId?: string; metaModifiedTime?: string }
  >();

  // 6. Process Remote Journals & Tasting Cards -> Pull into local IndexedDB with Delta optimization
  for (const folder of remoteJournalFolders) {
    // Check if this folder is tombstoned
    if (isTombstoned(folder.id) || isTombstoned(folder.name)) {
      await deleteDriveFile(token, folder.id);
      deletedRemotes++;
      continue;
    }

    const folderFiles = await listDriveFiles(token, folder.id);
    const journalMetaFile = folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);

    let journalId = folder.id; // fallback
    let journalName = folder.name;
    let journalDescription: string | undefined = undefined;
    let journalCreatedAt = new Date().toISOString();
    let journalUpdatedAt = new Date().toISOString();
    let journalCoverImage: string | undefined = undefined;

    if (journalMetaFile) {
      const meta = await readDriveJsonFile<Partial<Journal>>(token, journalMetaFile.id);
      if (meta && meta.name) {
        journalId = meta.id || journalId;
        journalName = meta.name;
        journalDescription = meta.description;
        journalCreatedAt = meta.createdAt || journalCreatedAt;
        journalUpdatedAt = meta.updatedAt || journalUpdatedAt;
        journalCoverImage = meta.coverImage;
      }
    }

    // Check if the parsed journal ID is tombstoned
    if (isTombstoned(journalId, journalUpdatedAt)) {
      await deleteDriveFile(token, folder.id);
      deletedRemotes++;
      continue;
    }

    // Check for duplicate folders on Drive for the same remote journal ID (e.g. from past rename anomalies)
    if (seenRemoteJournalIds.has(journalId)) {
      await deleteDriveFile(token, folder.id);
      deletedRemotes++;
      continue;
    }
    seenRemoteJournalIds.add(journalId);

    // Check if local journal exists by ID or by Name
    const existingLocalJournal = localJournals.find(
      (j) => j.id === journalId || j.name.toLowerCase() === journalName.toLowerCase()
    );

    if (!existingLocalJournal) {
      await db.journals.put({
        id: journalId,
        name: journalName,
        description: journalDescription,
        createdAt: journalCreatedAt,
        updatedAt: journalUpdatedAt,
        coverImage: journalCoverImage,
      });
      pulledJournals++;
    } else {
      journalId = existingLocalJournal.id;
      const localDate = parseSafeTimestamp(existingLocalJournal.updatedAt || existingLocalJournal.createdAt);
      const remoteDate = parseSafeTimestamp(journalUpdatedAt || journalCreatedAt);
      const shouldAdoptCover = !existingLocalJournal.coverImage && !!journalCoverImage;

      if (remoteDate > localDate || shouldAdoptCover) {
        await db.journals.update(existingLocalJournal.id, {
          name: journalName,
          description: journalDescription || existingLocalJournal.description,
          updatedAt: journalUpdatedAt,
          coverImage: journalCoverImage || existingLocalJournal.coverImage,
        });
        pulledJournals++;
      }
    }

    // Index remote folder by the resolved local journalId so Step 8 matches in-place even after name-matching
    remoteFolderByJournalId.set(journalId, {
      folderId: folder.id,
      folderName: folder.name,
      metaFileId: journalMetaFile?.id,
      metaModifiedTime: journalMetaFile?.modifiedTime,
    });

    // ─── 6a. Canonical spirit files (spirit_<UUID>.json) ─────────────────────
    const canonicalSpiritFiles = folderFiles.filter(
      (f) => f.name.startsWith('spirit_') && f.name.endsWith('.json')
    );

    for (const file of canonicalSpiritFiles) {
      const extractedId = file.name.slice('spirit_'.length, -'.json'.length);

      // Fast check: Is this UUID tombstoned?
      if (isTombstoned(extractedId)) {
        await deleteDriveFile(token, file.id);
        deletedRemotes++;
        continue;
      }

      const localSpirit = localSpiritMap.get(extractedId);
      const remoteFileTime = parseSafeTimestamp(file.modifiedTime);
      const localTime = localSpirit
        ? parseSafeTimestamp(localSpirit.updatedAt || localSpirit.dateTasted)
        : 0;

      // Only download if missing locally OR remote is newer
      if (!localSpirit || remoteFileTime > localTime) {
        const parsedData = await readDriveJsonFile<unknown>(token, file.id);
        const originalRemoteTimestamp =
          parsedData && typeof parsedData === 'object'
            ? ((parsedData as Partial<Spirit>).updatedAt || (parsedData as Partial<Spirit>).dateTasted)
            : undefined;

        const { normalized, repaired } = normalizeLegacySpirit(parsedData, {
          fallbackId: extractedId,
          fallbackJournalId: journalId,
          fillMissingTimestamps: true,
        });

        if (!isValidSpiritData(normalized)) {
          console.warn(`[Aqua Vitaeum Sync] Skipping invalid file in Drive: ${file.name}`);
          skippedInvalidFiles++;
          continue;
        }

        const remoteSpirit = normalized as Spirit;
        remoteSpirit.journalId = journalId;

        if (isTombstoned(remoteSpirit.id, originalRemoteTimestamp)) {
          await deleteDriveFile(token, file.id);
          deletedRemotes++;
          continue;
        }

        // If a structural legacy issue was repaired on pull, bump updatedAt so Step 8 heals Drive too
        if (repaired) {
          remoteSpirit.updatedAt = new Date().toISOString();
        }

        if (!localSpirit) {
          await db.spirits.put(remoteSpirit);
          localSpiritMap.set(remoteSpirit.id, remoteSpirit);
          pulledSpirits++;
        } else {
          const mergedSpirit: Spirit = {
            ...remoteSpirit,
            thumbnailImage: remoteSpirit.thumbnailImage || localSpirit.thumbnailImage,
            images:
              remoteSpirit.images && remoteSpirit.images.length > 0
                ? remoteSpirit.images
                : localSpirit.images,
          };
          await db.spirits.put(mergedSpirit);
          localSpiritMap.set(remoteSpirit.id, mergedSpirit);
          pulledSpirits++;
        }
      }
    }

    // ─── 6b. Automatic Legacy Migration Sweep (Non-Destructive on Invalid Files) ─
    // Migrates valid legacy files ([Distillery] - [Name].json) to canonical spirit_<id>.json
    const legacyFiles = folderFiles.filter(
      (f) =>
        f.name !== JOURNAL_METADATA_FILE &&
        f.name.endsWith('.json') &&
        !f.name.startsWith('spirit_')
    );

    for (const file of legacyFiles) {
      const parsedData = await readDriveJsonFile<unknown>(token, file.id);
      const originalRemoteTimestamp =
        parsedData && typeof parsedData === 'object'
          ? ((parsedData as Partial<Spirit>).updatedAt || (parsedData as Partial<Spirit>).dateTasted)
          : undefined;

      const { normalized, repaired } = normalizeLegacySpirit(parsedData, {
        fallbackJournalId: journalId,
        fillMissingTimestamps: true,
      });

      if (isValidSpiritData(normalized)) {
        const legacySpirit = normalized as Spirit;
        legacySpirit.journalId = journalId;

        if (isTombstoned(legacySpirit.id, originalRemoteTimestamp)) {
          // It's a deleted spirit -> remove legacy file
          await deleteDriveFile(token, file.id);
          deletedRemotes++;
        } else {
          if (repaired) {
            legacySpirit.updatedAt = new Date().toISOString();
          }
          // Active spirit: Ensure stored locally, upload canonical spirit_<id>.json, and delete legacy duplicate
          const localSpirit = localSpiritMap.get(legacySpirit.id);
          if (!localSpirit) {
            await db.spirits.put(legacySpirit);
            localSpiritMap.set(legacySpirit.id, legacySpirit);
            pulledSpirits++;
          }
          // Upload as canonical spirit_<id>.json
          const canonicalName = getDriveSpiritFileName(legacySpirit.id);
          const canonicalAlreadyExists = canonicalSpiritFiles.some((f) => f.name === canonicalName);
          if (!canonicalAlreadyExists) {
            await writeDriveJsonFile(token, folder.id, canonicalName, localSpirit || legacySpirit);
            pushedSpirits++;
          }
          // Delete old legacy duplicate from Drive
          await deleteDriveFile(token, file.id);
          deletedRemotes++;
        }
      } else {
        // Non-destructive: skip unrecognized/invalid legacy files without deleting user data
        console.warn(`[Aqua Vitaeum Sync] Skipping unrecognized or invalid legacy file in Drive: ${file.name}`);
        skippedInvalidFiles++;
      }
    }
  }

  // 7. Reload local state after pull
  const refreshedLocalJournals = await db.journals.toArray();
  const refreshedLocalSpirits = await db.spirits.toArray();

  // Safety net: re-home any local spirits whose journalId is missing or orphaned so they are never skipped on push
  const validLocalJournalIds = new Set(refreshedLocalJournals.map((j) => j.id));
  const fallbackPushJournalId =
    refreshedLocalJournals.find((j) => j.id === 'default-compendium')?.id ??
    refreshedLocalJournals[0]?.id;

  if (fallbackPushJournalId) {
    for (const spirit of refreshedLocalSpirits) {
      if (!spirit.journalId || !validLocalJournalIds.has(spirit.journalId)) {
        spirit.journalId = fallbackPushJournalId;
        spirit.updatedAt = new Date().toISOString();
        await db.spirits.put(spirit);
      }
    }
  }

  // 8. Push Local Journals & Spirits to Google Drive (In-Place Folder Rename + UUID filenames)
  for (const journal of refreshedLocalJournals) {
    if (isTombstoned(journal.id)) continue;

    const targetFolderName = sanitizeFileName(journal.name);
    let journalFolderId: string;
    let existingMetaFileId: string | undefined;
    let remoteMetaTime = 0;

    const existingRemoteFolder = remoteFolderByJournalId.get(journal.id);

    if (existingRemoteFolder) {
      journalFolderId = existingRemoteFolder.folderId;
      existingMetaFileId = existingRemoteFolder.metaFileId;
      remoteMetaTime = parseSafeTimestamp(existingRemoteFolder.metaModifiedTime);

      // In-place rename if the human-readable folder name on Drive doesn't match the updated journal name
      if (existingRemoteFolder.folderName !== targetFolderName) {
        try {
          await renameDriveFile(token, journalFolderId, targetFolderName);
          existingRemoteFolder.folderName = targetFolderName;
        } catch (renameErr) {
          console.warn(
            `[Aqua Vitaeum Sync] Failed to rename folder ${journalFolderId} to ${targetFolderName}:`,
            renameErr
          );
        }
      }
    } else {
      journalFolderId = await findOrCreateDriveFolder(token, targetFolderName, rootFolderId);
      const folderFiles = await listDriveFiles(token, journalFolderId);
      const existingMetaFile = folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);
      existingMetaFileId = existingMetaFile?.id;
      remoteMetaTime = parseSafeTimestamp(existingMetaFile?.modifiedTime);
    }

    const folderFiles = await listDriveFiles(token, journalFolderId);
    const existingMetaFile = existingMetaFileId
      ? folderFiles.find((f) => f.id === existingMetaFileId)
      : folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);

    // Delta check for journal metadata
    const localJournalTime = parseSafeTimestamp(journal.updatedAt || journal.createdAt);

    if (!existingMetaFile || localJournalTime > remoteMetaTime) {
      await writeDriveJsonFile(
        token,
        journalFolderId,
        JOURNAL_METADATA_FILE,
        {
          id: journal.id,
          name: journal.name,
          description: journal.description,
          createdAt: journal.createdAt,
          updatedAt: journal.updatedAt || new Date().toISOString(),
          coverImage: journal.coverImage,
        },
        existingMetaFile?.id
      );
      pushedJournals++;
    }

    // Push all spirits belonging to this journal as spirit_<id>.json
    const journalSpirits = refreshedLocalSpirits.filter((s) => s.journalId === journal.id);

    for (const spirit of journalSpirits) {
      if (isTombstoned(spirit.id)) continue;

      const canonicalFileName = getDriveSpiritFileName(spirit.id);
      const existingSpiritFile = folderFiles.find((f) => f.name === canonicalFileName);

      const localSpiritTime = parseSafeTimestamp(spirit.updatedAt || spirit.dateTasted);
      const remoteFileTime = parseSafeTimestamp(existingSpiritFile?.modifiedTime);

      // DELTA OPTIMIZATION: Only upload if spirit is new in Drive OR has been edited locally after remote file
      if (!existingSpiritFile || localSpiritTime > remoteFileTime) {
        await writeDriveJsonFile(
          token,
          journalFolderId,
          canonicalFileName,
          spirit,
          existingSpiritFile?.id
        );
        pushedSpirits++;
      }
    }
  }

  // 9. Upload updated _deletions.json manifest to Google Drive Root Folder with 60-day TTL
  const tombstones = getTombstones();
  if (Object.keys(tombstones).length > 0) {
    const existingDeletionsFile = rootFiles.find((f) => f.name === DELETIONS_MANIFEST_FILE);
    await writeDriveJsonFile(
      token,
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

  const nowIso = new Date().toISOString();
  if (typeof window !== 'undefined') {
    localStorage.setItem('aqua-vitaeum-last-sync-time', nowIso);
  }

  if (
    pulledSpirits > 0 ||
    pulledJournals > 0 ||
    deletedRemotes > 0 ||
    deletedLocals > 0 ||
    aromaSyncResult.localChanged
  ) {
    notifyRemoteSyncCompleted();
  }

  return {
    pushedSpirits,
    pulledSpirits,
    pushedJournals,
    pulledJournals,
    pushedAromas: aromaSyncResult.pushedItems,
    pulledAromas: aromaSyncResult.pulledItems,
    deletedRemotes,
    skippedInvalidFiles,
    lastSyncedAt: nowIso,
  };
}

// ─── 4. Local File Export & Import (.json) ───────────────────────────────────

/**
 * Exports all IndexedDB data + Aroma Catalog customizations into a single downloadable JSON backup file
 */
export async function downloadLocalBackupFile(): Promise<void> {
  const journals = await db.journals.toArray();
  const spirits = await db.spirits.toArray();
  const aromaCatalog = aromaCatalogStore.exportSnapshot();

  const backup: AquaVitaeumFullBackup = {
    version: 4,
    exportedAt: new Date().toISOString(),
    journals,
    spirits,
    aromaCatalog,
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];
  a.href = url;
  a.download = `aqua-vitaeum-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Imports a local JSON backup file into IndexedDB with schema validation
 */
export async function importLocalBackupFile(file: File): Promise<{ importedSpirits: number; importedJournals: number }> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as Partial<AquaVitaeumFullBackup>;

  if (!parsed.journals || !Array.isArray(parsed.journals) || !parsed.spirits || !Array.isArray(parsed.spirits)) {
    throw new Error('Invalid backup file structure.');
  }

  let importedJournals = 0;
  let importedSpirits = 0;

  for (const j of parsed.journals) {
    if (isValidJournalData(j)) {
      await db.journals.put(j);
      importedJournals++;
    }
  }

  for (const s of parsed.spirits) {
    const { normalized } = normalizeLegacySpirit(s, { fillMissingTimestamps: true });
    if (isValidSpiritData(normalized)) {
      await db.spirits.put(normalized);
      importedSpirits++;
    }
  }

  if (parsed.aromaCatalog) {
    const sanitizedCatalog = sanitizeAromaCatalogSnapshot(parsed.aromaCatalog);
    if (sanitizedCatalog) {
      const merger = new AromaCatalogMerger(() => false);
      const merged = merger.merge(aromaCatalogStore.exportSnapshot(), sanitizedCatalog);
      if (merged.localChanged) {
        aromaCatalogStore.applySnapshot(merged.merged);
      }
    }
  }

  return { importedJournals, importedSpirits };
}

/**
 * Exports a single Spirit note as a standalone downloadable JSON file
 */
export function exportSingleSpiritFile(spirit: Spirit): void {
  const fileName = `${sanitizeFileName(spirit.distillery || 'Spirit')} - ${sanitizeFileName(spirit.name || 'Tasting Note')}.json`;
  const blob = new Blob([JSON.stringify(spirit, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

/**
 * Parses and validates a single Spirit note from a JSON file
 */
export async function parseSingleSpiritFile(file: File): Promise<Spirit> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as unknown;
  const { normalized } = normalizeLegacySpirit(parsed, { fillMissingTimestamps: true });

  if (!isValidSpiritData(normalized)) {
    throw new Error('Invalid or corrupt tasting note JSON structure.');
  }

  return normalized;
}

/**
 * Exports one or more journals and all their associated tasting notes to a JSON file
 */
export async function exportJournalsToFile(journalIds: string[]): Promise<void> {
  if (journalIds.length === 0) return;

  const journals = await db.journals.where('id').anyOf(journalIds).toArray();
  const spirits = await db.spirits.where('journalId').anyOf(journalIds).toArray();

  const exportPayload = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    type: 'journal-export',
    journals,
    spirits,
  };

  const fileName =
    journals.length === 1
      ? `Journal - ${sanitizeFileName(journals[0].name)}.json`
      : `aqua-vitaeum-journals-${journals.length}-${new Date().toISOString().split('T')[0]}.json`;

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports one or more selected spirit notes to a JSON file
 */
export async function exportSpiritsToFile(spiritIds: string[], journalName?: string): Promise<void> {
  if (spiritIds.length === 0) return;

  const spirits = await db.spirits.where('id').anyOf(spiritIds).toArray();
  if (spirits.length === 0) return;

  if (spirits.length === 1) {
    exportSingleSpiritFile(spirits[0]);
    return;
  }

  const exportPayload = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    type: 'spirits-export',
    journalName: journalName || 'Compendium',
    spirits,
  };

  const prefix = journalName ? `Notes - ${sanitizeFileName(journalName)}` : 'aqua-vitaeum-notes';
  const fileName = `${prefix}-${spirits.length}-${new Date().toISOString().split('T')[0]}.json`;

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Imports a journal export file (or single journal JSON) into IndexedDB
 */
export async function importJournalFile(file: File): Promise<{ journalCount: number; spiritCount: number }> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as Record<string, unknown>;

  let journalCount = 0;
  let spiritCount = 0;

  // Case 1: Standard export payload with journals and spirits arrays
  if (Array.isArray(parsed.journals) && Array.isArray(parsed.spirits)) {
    for (const j of parsed.journals) {
      if (isValidJournalData(j)) {
        await db.journals.put(j);
        journalCount++;
      }
    }
    for (const s of parsed.spirits) {
      const { normalized } = normalizeLegacySpirit(s, { fillMissingTimestamps: true });
      if (isValidSpiritData(normalized)) {
        await db.spirits.put(normalized);
        spiritCount++;
      }
    }
    return { journalCount, spiritCount };
  }

  // Case 2: Direct single journal object
  if (isValidJournalData(parsed)) {
    await db.journals.put(parsed);
    journalCount++;
    return { journalCount, spiritCount: 0 };
  }

  // Case 3: Direct spirits export payload (spirits array)
  if (Array.isArray(parsed.spirits)) {
    for (const s of parsed.spirits) {
      const { normalized } = normalizeLegacySpirit(s, { fillMissingTimestamps: true });
      if (isValidSpiritData(normalized)) {
        await db.spirits.put(normalized);
        spiritCount++;
      }
    }
    return { journalCount: 0, spiritCount };
  }

  throw new Error('Invalid or corrupt journal JSON file.');
}

/**
 * Imports single or multiple spirit notes from a JSON file directly into a specific journal,
 * generating fresh UUIDs and updating timestamps so the notes exist as independent records.
 */
export async function importSpiritsIntoJournal(
  file: File,
  targetJournalId: string
): Promise<{ importedCount: number }> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as Record<string, unknown>;

  const spiritsToImport: Spirit[] = [];

  // Case 1: Standard export payload with spirits array
  if (Array.isArray(parsed.spirits)) {
    for (const s of parsed.spirits) {
      const { normalized } = normalizeLegacySpirit(s, { fallbackJournalId: targetJournalId });
      if (isValidSpiritData(normalized)) {
        spiritsToImport.push(normalized);
      }
    }
  } else {
    const { normalized: normalizedSingle } = normalizeLegacySpirit(parsed, {
      fallbackJournalId: targetJournalId,
    });
    if (isValidSpiritData(normalizedSingle)) {
      // Case 2: Direct single Spirit note JSON
      spiritsToImport.push(normalizedSingle);
    } else if (Array.isArray(parsed)) {
      // Case 3: Raw array of spirits
      for (const s of parsed) {
        const { normalized } = normalizeLegacySpirit(s, { fallbackJournalId: targetJournalId });
        if (isValidSpiritData(normalized)) {
          spiritsToImport.push(normalized);
        }
      }
    } else {
      throw new Error('Invalid or corrupt tasting note JSON file.');
    }
  }

  if (spiritsToImport.length === 0) {
    throw new Error('No valid tasting notes found in this file.');
  }

  let importedCount = 0;
  const nowIso = new Date().toISOString();

  for (const s of spiritsToImport) {
    const freshSpirit: Spirit = {
      ...s,
      id: generateUuid(),
      journalId: targetJournalId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await db.spirits.put(freshSpirit);
    removeTombstone(freshSpirit.id);
    importedCount++;
  }

  return { importedCount };
}

/**
 * Formats any Google Drive Sync, OAuth, or JSON File Import error into a clean,
 * app-styled localized message in German (DE) or English (EN).
 */
export function formatSyncOrImportError(err: unknown, language: 'DE' | 'EN' = 'DE'): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const msg = raw.trim();

  // 1. JSON Syntax / Parse Error (corrupt or non-JSON file selected)
  if (err instanceof SyntaxError || /unexpected token|json at position|is not valid json/i.test(msg)) {
    return language === 'DE'
      ? 'Die ausgewählte Datei ist keine gültige JSON-Datei oder ist beschädigt.'
      : 'The selected file is not a valid JSON file or is corrupted.';
  }

  // 2. Specific Import Schema Errors
  if (/invalid backup file structure/i.test(msg)) {
    return language === 'DE'
      ? 'Ungültiges Backup-Format. Bitte wähle eine gültige Aqua-Vitaeum-Backup-Datei (.json) aus.'
      : 'Invalid backup format. Please select a valid Aqua Vitaeum backup file (.json).';
  }
  if (/invalid or corrupt journal json/i.test(msg)) {
    return language === 'DE'
      ? 'Ungültige Journal-Datei. Bitte wähle eine gültige Journal-Exportdatei (.json) aus.'
      : 'Invalid journal file. Please select a valid exported journal file (.json).';
  }
  if (/invalid or corrupt tasting note json/i.test(msg)) {
    return language === 'DE'
      ? 'Ungültige Tasting-Notiz-Datei. Die JSON-Struktur konnte nicht gelesen werden.'
      : 'Invalid tasting note file. The JSON structure could not be validated.';
  }
  if (/no valid tasting notes found/i.test(msg)) {
    return language === 'DE'
      ? 'In dieser Datei wurden keine gültigen Tasting-Notizen gefunden.'
      : 'No valid tasting notes were found in this file.';
  }

  // 3. Google OAuth & GIS Errors
  if (/popup_closed_by_user/i.test(msg)) {
    return language === 'DE'
      ? 'Anmeldung abgebrochen (Google-Fenster wurde geschlossen).'
      : 'Sign-in cancelled (Google popup was closed).';
  }
  if (/access_denied/i.test(msg)) {
    return language === 'DE'
      ? 'Zugriff auf Google Drive wurde nicht erlaubt.'
      : 'Access to Google Drive was denied.';
  }
  if (/popup_blocked|failed to open popup/i.test(msg)) {
    return language === 'DE'
      ? 'Das Google-Anmeldefenster wurde vom Browser blockiert. Bitte erlaube Popups für diese Seite.'
      : 'The Google sign-in popup was blocked by your browser. Please allow popups for this site.';
  }
  if (/client-id ist nicht hinterlegt/i.test(msg)) {
    return language === 'DE'
      ? 'Google Drive Client-ID ist nicht konfiguriert.'
      : 'Google Drive Client ID is not configured.';
  }
  if (/google identity services sdk could not be loaded/i.test(msg)) {
    return language === 'DE'
      ? 'Google-Anmeldedienst konnte nicht geladen werden. Bitte prüfe deine Internetverbindung oder Werbeblocker.'
      : 'Google Identity Services could not be loaded. Please check your internet connection or ad blocker.';
  }

  // 4. Google Drive REST API Status Errors
  if (/\(401\)|unauthorized|invalid credentials/i.test(msg)) {
    return language === 'DE'
      ? 'Google-Drive-Sitzung abgelaufen. Bitte verbinde dein Konto erneut.'
      : 'Google Drive session expired. Please reconnect your account.';
  }
  if (/\(403\)|insufficient permission|rate limit|quota/i.test(msg)) {
    return language === 'DE'
      ? 'Google-Drive-Zugriff vorübergehend eingeschränkt oder Berechtigung fehlt.'
      : 'Google Drive access temporarily restricted or missing permission.';
  }
  if (/\(50[0234]\)|backend error|service unavailable/i.test(msg)) {
    return language === 'DE'
      ? 'Google Drive ist momentan vorübergehend nicht erreichbar. Bitte versuche es gleich erneut.'
      : 'Google Drive is temporarily unavailable. Please try again shortly.';
  }
  if (/failed to fetch|networkerror|network offline|load failed/i.test(msg)) {
    return language === 'DE'
      ? 'Keine Internetverbindung zu Google Drive möglich.'
      : 'Could not connect to Google Drive. Please check your internet connection.';
  }

  return msg || (language === 'DE' ? 'Ein unbekannter Fehler ist aufgetreten.' : 'An unknown error occurred.');
}
