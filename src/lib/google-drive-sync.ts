import { db } from '@/lib/db';
import { AromaCatalogSnapshot, Journal, Spirit } from '@/types/spirit.types';
import {
  normalizeLegacySpirit,
  parseSafeTimestamp,
  parseSpiritData,
} from '@/lib/schemas/spirit.schema';
import { isValidJournalData, parseJournalData } from '@/lib/schemas/journal.schema';
import { sanitizeAromaCatalogSnapshot } from '@/lib/schemas/aroma-catalog.schema';
import { parseDeletionsManifest } from '@/lib/schemas/deletions.schema';
import { notifyRemoteSyncCompleted } from '@/lib/sync-events';
import { generateUuid } from '@/lib/spirit-utils';
import { DEFAULT_JOURNAL_ID } from '@/data/radar-dimensions';
import {
  getTombstones,
  isTombstoned,
  mergeRemoteTombstones,
} from '@/lib/sync-tombstones';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';
import {
  AROMA_CATALOG_FILE,
  AromaCatalogDriveSync,
  AromaCatalogMerger,
} from '@/lib/aroma-catalog-sync';
import {
  importJournalsAndSpiritsTransactional,
  purgeTombstonedLocals,
  rehomeOrphanedSpirits,
  upsertSpiritIfNewer,
} from '@/lib/repositories/spirit-repository';

// ─── Constants & Types ────────────────────────────────────────────────────────

export const GOOGLE_DRIVE_ROOT_FOLDER = 'Aqua Vitaeum';
export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const JOURNAL_METADATA_FILE = '_journal.json';
export const DELETIONS_MANIFEST_FILE = '_deletions.json';
export const DRIVE_REQUEST_TIMEOUT_MS = 20_000;
export const DRIVE_LIST_PAGE_SIZE = 1000;
export { AROMA_CATALOG_FILE };

export type DriveErrorKind =
  | 'auth'
  | 'forbidden'
  | 'not_found'
  | 'rate_limit'
  | 'server'
  | 'network'
  | 'timeout'
  | 'unknown';

export class DriveApiError extends Error {
  public readonly kind: DriveErrorKind;
  public readonly status?: number;

  constructor(kind: DriveErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'DriveApiError';
    this.kind = kind;
    this.status = status;
  }
}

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

export interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  appProperties?: Record<string, string>;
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
            callback: (response: { access_token?: string; error?: string; expires_in?: number }) => void;
            error_callback?: (err: unknown) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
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

      client.requestAccessToken(prompt ? { prompt } : { prompt: '' });
    } catch (err) {
      reject(err);
    }
  });
}

// ─── 2. Google Drive REST API v3 Helpers ──────────────────────────────────────

function classifyDriveStatus(status: number): DriveErrorKind {
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limit';
  if (status >= 500) return 'server';
  return 'unknown';
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function driveApiFetch(
  endpoint: string,
  token: string,
  options: RequestInit = {},
  maxRetries = 2
): Promise<Response> {
  const url = endpoint.startsWith('https://')
    ? endpoint
    : `https://www.googleapis.com/drive/v3/${endpoint}`;

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);

  let attempt = 0;
  while (true) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), DRIVE_REQUEST_TIMEOUT_MS)
      : undefined;

    try {
      const res = await fetch(url, {
        ...options,
        headers,
        ...(controller ? { signal: controller.signal } : {}),
      });

      if (res.ok) {
        return res;
      }

      if (isRetryableStatus(res.status) && attempt < maxRetries) {
        attempt++;
        await sleep(150 * Math.pow(2, attempt - 1));
        continue;
      }

      const errorText = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
      const kind = classifyDriveStatus(res.status);
      throw new DriveApiError(
        kind,
        `Google Drive API error (${res.status}): ${errorText || res.statusText || kind}`,
        res.status
      );
    } catch (err) {
      if (err instanceof DriveApiError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new DriveApiError('timeout', 'Google Drive request timed out.');
      }
      if (attempt < maxRetries) {
        attempt++;
        await sleep(150 * Math.pow(2, attempt - 1));
        continue;
      }
      const message = err instanceof Error ? err.message : String(err);
      throw new DriveApiError('network', message);
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
    }
  }
}

async function listAllDrivePages(
  token: string,
  query: string,
  fields: string
): Promise<GoogleDriveFile[]> {
  const results: GoogleDriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const endpoint = `files?q=${encodeURIComponent(query)}&pageSize=${DRIVE_LIST_PAGE_SIZE}&fields=${encodeURIComponent(`nextPageToken,files(${fields})`)}${tokenParam}`;
    const res = await driveApiFetch(endpoint, token);
    const data = (await res.json()) as {
      files?: GoogleDriveFile[];
      nextPageToken?: string;
    };
    if (Array.isArray(data.files)) {
      results.push(...data.files);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return results;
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
 * Lists all subfolders inside a parent folder in Google Drive (full pagination)
 */
export async function listDriveSubfolders(
  token: string,
  parentId: string
): Promise<GoogleDriveFile[]> {
  const query = `mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`;
  return listAllDrivePages(token, query, 'id,name,modifiedTime');
}

/**
 * Lists all files inside a parent folder in Google Drive (full pagination + appProperties)
 */
export async function listDriveFiles(
  token: string,
  parentId: string
): Promise<GoogleDriveFile[]> {
  const query = `'${parentId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`;
  return listAllDrivePages(token, query, 'id,name,mimeType,modifiedTime,appProperties');
}

/**
 * Deletes a file or folder from Google Drive.
 * Returns `true` if deleted (or already absent with 404); throws `DriveApiError` on network/auth errors.
 */
export async function deleteDriveFile(token: string, fileId: string): Promise<boolean> {
  try {
    await driveApiFetch(`files/${fileId}`, token, { method: 'DELETE' });
    return true;
  } catch (err) {
    if (err instanceof DriveApiError && err.kind === 'not_found') {
      return false;
    }
    console.warn(`[Aqua Vitaeum Sync] Failed to delete file ${fileId} in Drive:`, err);
    return false;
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
 * Reads and parses a JSON file from Google Drive.
 * Propagates `DriveApiError` for network/auth/server failures so transient outages
 * are never miscounted as corrupt user files. Returns `null` only on invalid JSON syntax.
 */
export async function readDriveJsonFile<T>(
  token: string,
  fileId: string
): Promise<T | null> {
  const res = await driveApiFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, token);
  try {
    return (await res.json()) as T;
  } catch (err) {
    console.warn(`[Aqua Vitaeum Sync] Failed to parse JSON in Drive file ${fileId}:`, err);
    return null;
  }
}

/**
 * Writes or updates a JSON file inside a parent folder in Google Drive,
 * optionally stamping custom `appProperties` (such as `recordUpdatedAt` for clock-skew-free delta sync).
 */
export async function writeDriveJsonFile(
  token: string,
  parentId: string,
  fileName: string,
  data: unknown,
  existingFileId?: string,
  appProperties?: Record<string, string>
): Promise<string> {
  const fileContent = JSON.stringify(data, null, 2);
  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  if (existingFileId) {
    if (appProperties && Object.keys(appProperties).length > 0) {
      const metadata = { appProperties };
      const multipartBody =
        delimiter +
        'Content-Type: application/json\r\n\r\n' +
        JSON.stringify(metadata) +
        delimiter +
        'Content-Type: application/json\r\n\r\n' +
        fileContent +
        closeDelimiter;

      const res = await driveApiFetch(
        `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`,
        token,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
        }
      );
      const updated = await res.json();
      return updated.id;
    }

    // Update existing file content only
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
  const metadata: Record<string, unknown> = {
    name: fileName,
    parents: [parentId],
    mimeType: 'application/json',
  };
  if (appProperties && Object.keys(appProperties).length > 0) {
    metadata.appProperties = appProperties;
  }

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

interface RemoteFolderEntry {
  folderId: string;
  folderName: string;
  metaFileId?: string;
  metaRecordUpdatedAt?: string;
  metaModifiedTime?: string;
  files: GoogleDriveFile[];
}

interface SpiritPullCounters {
  pulledSpirits: number;
  pushedSpirits: number;
  deletedRemotes: number;
  skippedInvalidFiles: number;
}

async function processFolderSpiritFiles(
  token: string,
  folderId: string,
  canonicalTargetFolderId: string,
  folderFiles: GoogleDriveFile[],
  journalId: string,
  localSpiritMap: Map<string, Spirit>,
  counters: SpiritPullCounters
): Promise<void> {
  // ─── 6a. Canonical spirit files (spirit_<UUID>.json) ─────────────────────
  const canonicalSpiritFiles = folderFiles.filter(
    (f) => f.name.startsWith('spirit_') && f.name.endsWith('.json')
  );

  for (const file of canonicalSpiritFiles) {
    const extractedId = file.name.slice('spirit_'.length, -'.json'.length);

    // Fast check: Is this UUID tombstoned?
    if (isTombstoned(extractedId)) {
      if (await deleteDriveFile(token, file.id)) {
        counters.deletedRemotes++;
      }
      continue;
    }

    const localSpirit = localSpiritMap.get(extractedId);
    const localTime = localSpirit
      ? parseSafeTimestamp(localSpirit.updatedAt || localSpirit.dateTasted)
      : 0;

    // True record-level delta check via appProperties.recordUpdatedAt (avoids Drive clock skew & idle re-downloads)
    const stampedRemoteTime = parseSafeTimestamp(file.appProperties?.recordUpdatedAt);
    if (localSpirit && stampedRemoteTime > 0 && stampedRemoteTime <= localTime) {
      continue;
    }

    // Legacy file without appProperties: only skip if Drive's modifiedTime is older/equal than localTime
    const remoteModifiedTime = parseSafeTimestamp(file.modifiedTime);
    if (localSpirit && stampedRemoteTime === 0 && remoteModifiedTime > 0 && remoteModifiedTime <= localTime) {
      continue;
    }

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

    const validatedSpirit = parseSpiritData(normalized);
    if (!validatedSpirit) {
      console.warn(`[Aqua Vitaeum Sync] Skipping invalid file in Drive: ${file.name}`);
      counters.skippedInvalidFiles++;
      continue;
    }

    validatedSpirit.journalId = journalId;

    if (isTombstoned(validatedSpirit.id, originalRemoteTimestamp)) {
      if (await deleteDriveFile(token, file.id)) {
        counters.deletedRemotes++;
      }
      continue;
    }

    // If a structural legacy issue was repaired on pull, bump updatedAt so Step 8 heals Drive too
    if (repaired) {
      validatedSpirit.updatedAt = new Date().toISOString();
    }

    // Compare record-level updatedAt (NOT Drive modifiedTime) to prevent redundant overwrites & Lost-Update races
    const remoteRecordTime = parseSafeTimestamp(
      validatedSpirit.updatedAt || validatedSpirit.dateTasted
    );

    if (!localSpirit || repaired || remoteRecordTime > localTime) {
      const result = await upsertSpiritIfNewer(validatedSpirit, { forceOverwrite: repaired });
      if (result.written) {
        localSpiritMap.set(result.spirit.id, result.spirit);
        counters.pulledSpirits++;
      }
    }
  }

  // ─── 6b. Automatic Legacy Migration Sweep (Non-Destructive on Invalid Files) ─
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

    const validatedLegacy = parseSpiritData(normalized);
    if (validatedLegacy) {
      validatedLegacy.journalId = journalId;

      if (isTombstoned(validatedLegacy.id, originalRemoteTimestamp)) {
        if (await deleteDriveFile(token, file.id)) {
          counters.deletedRemotes++;
        }
      } else {
        if (repaired) {
          validatedLegacy.updatedAt = new Date().toISOString();
        }
        const localSpirit = localSpiritMap.get(validatedLegacy.id);
        if (!localSpirit) {
          const result = await upsertSpiritIfNewer(validatedLegacy);
          if (result.written) {
            localSpiritMap.set(result.spirit.id, result.spirit);
            counters.pulledSpirits++;
          }
        }
        // Upload as canonical spirit_<id>.json into the primary folder
        const canonicalName = getDriveSpiritFileName(validatedLegacy.id);
        const canonicalAlreadyExists =
          folderId === canonicalTargetFolderId &&
          canonicalSpiritFiles.some((f) => f.name === canonicalName);
        if (!canonicalAlreadyExists) {
          const spiritToUpload = localSpiritMap.get(validatedLegacy.id) || validatedLegacy;
          await writeDriveJsonFile(
            token,
            canonicalTargetFolderId,
            canonicalName,
            spiritToUpload,
            undefined,
            { recordUpdatedAt: spiritToUpload.updatedAt || spiritToUpload.dateTasted || '' }
          );
          counters.pushedSpirits++;
        }
        // Delete old legacy duplicate from Drive only after canonical copy is safely stored
        if (await deleteDriveFile(token, file.id)) {
          counters.deletedRemotes++;
        }
      }
    } else {
      console.warn(
        `[Aqua Vitaeum Sync] Skipping unrecognized or invalid legacy file in Drive: ${file.name}`
      );
      counters.skippedInvalidFiles++;
    }
  }
}

/**
 * Executes a full bidirectional sync with Google Drive using transparent folder hierarchy:
 * Aqua Vitaeum/
 * └── [Journal Name]/
 *      ├── _journal.json
 *      └── spirit_[UUID].json
 */
export async function performGoogleDriveSync(token: string): Promise<SyncStats> {
  const counters: SpiritPullCounters = {
    pushedSpirits: 0,
    pulledSpirits: 0,
    deletedRemotes: 0,
    skippedInvalidFiles: 0,
  };
  let pushedJournals = 0;
  let pulledJournals = 0;

  // 1. Ensure Root "Aqua Vitaeum" folder exists in Drive
  const rootFolderId = await findOrCreateDriveFolder(token, GOOGLE_DRIVE_ROOT_FOLDER);
  const rootFiles = await listDriveFiles(token, rootFolderId);

  // 2. Sync Deletions Manifest (_deletions.json in Root folder) with Zod validation
  const remoteDeletionsFile = rootFiles.find((f) => f.name === DELETIONS_MANIFEST_FILE);
  if (remoteDeletionsFile) {
    const rawDeletions = await readDriveJsonFile<unknown>(token, remoteDeletionsFile.id);
    const validatedDeletions = parseDeletionsManifest(rawDeletions);
    if (validatedDeletions) {
      mergeRemoteTombstones(validatedDeletions);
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
    counters.skippedInvalidFiles++;
  }

  // 3. Transactionally purge locally stored spirits/journals that are tombstoned
  const deletedLocals = await purgeTombstonedLocals(isTombstoned);

  // 4. Load all active local records from Dexie IndexedDB
  const localJournals = await db.journals.toArray();
  const localSpirits = await db.spirits.toArray();
  const localSpiritMap = new Map<string, Spirit>(localSpirits.map((s) => [s.id, s]));

  // 5. Scan remote Google Drive folder structure (fully paginated)
  const remoteJournalFolders = await listDriveSubfolders(token, rootFolderId);
  const seenRemoteJournalIds = new Set<string>();
  const remoteFolderByJournalId = new Map<string, RemoteFolderEntry>();

  // 6. Process Remote Journals & Tasting Cards -> Pull into local IndexedDB with Record-Level Delta LWW
  for (const folder of remoteJournalFolders) {
    if (isTombstoned(folder.id) || isTombstoned(folder.name)) {
      if (await deleteDriveFile(token, folder.id)) {
        counters.deletedRemotes++;
      }
      continue;
    }

    const folderFiles = await listDriveFiles(token, folder.id);
    const journalMetaFile = folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);

    let journalId = folder.id;
    let journalName = folder.name;
    let journalDescription: string | undefined = undefined;
    let journalCreatedAt = new Date().toISOString();
    let journalUpdatedAt = new Date().toISOString();
    let journalCoverImage: string | undefined = undefined;
    let journalColor: string | undefined = undefined;

    if (journalMetaFile) {
      const rawMeta = await readDriveJsonFile<unknown>(token, journalMetaFile.id);
      const parsedMeta = parseJournalData(rawMeta);
      if (parsedMeta) {
        journalId = parsedMeta.id || journalId;
        journalName = parsedMeta.name;
        journalDescription = parsedMeta.description;
        journalCreatedAt = parsedMeta.createdAt;
        journalUpdatedAt = parsedMeta.updatedAt;
        journalCoverImage = parsedMeta.coverImage;
        journalColor = parsedMeta.color;
      } else if (rawMeta && typeof rawMeta === 'object' && typeof (rawMeta as Partial<Journal>).name === 'string') {
        // Graceful fallback for partial legacy _journal.json missing id
        const partial = rawMeta as Partial<Journal>;
        const withId = parseJournalData({ ...partial, id: partial.id || folder.id });
        if (withId) {
          journalId = withId.id;
          journalName = withId.name;
          journalDescription = withId.description;
          journalCreatedAt = withId.createdAt;
          journalUpdatedAt = withId.updatedAt;
          journalCoverImage = withId.coverImage;
          journalColor = withId.color;
        }
      }
    }

    if (isTombstoned(journalId, journalUpdatedAt)) {
      if (await deleteDriveFile(token, folder.id)) {
        counters.deletedRemotes++;
      }
      continue;
    }

    // Resolve local journal match (by ID or case-insensitive name)
    const existingLocalJournal = localJournals.find(
      (j) => j.id === journalId || j.name.toLowerCase() === journalName.toLowerCase()
    );
    const resolvedJournalId = existingLocalJournal ? existingLocalJournal.id : journalId;

    // Safe Duplicate Folder Handling (C1): merge all spirits from duplicate folder BEFORE deleting it!
    if (seenRemoteJournalIds.has(resolvedJournalId)) {
      const primaryFolder = remoteFolderByJournalId.get(resolvedJournalId);
      const targetFolderId = primaryFolder ? primaryFolder.folderId : folder.id;
      await processFolderSpiritFiles(
        token,
        folder.id,
        targetFolderId,
        folderFiles,
        resolvedJournalId,
        localSpiritMap,
        counters
      );
      if (await deleteDriveFile(token, folder.id)) {
        counters.deletedRemotes++;
      }
      continue;
    }
    seenRemoteJournalIds.add(resolvedJournalId);

    if (!existingLocalJournal) {
      await db.journals.put({
        id: resolvedJournalId,
        name: journalName,
        description: journalDescription,
        createdAt: journalCreatedAt,
        updatedAt: journalUpdatedAt,
        coverImage: journalCoverImage,
        color: journalColor,
      });
      pulledJournals++;
    } else {
      const localDate = parseSafeTimestamp(existingLocalJournal.updatedAt || existingLocalJournal.createdAt);
      const remoteDate = parseSafeTimestamp(journalUpdatedAt || journalCreatedAt);
      const shouldAdoptCover = !existingLocalJournal.coverImage && !!journalCoverImage;

      if (remoteDate > localDate || shouldAdoptCover) {
        await db.journals.update(existingLocalJournal.id, {
          name: journalName,
          description: journalDescription || existingLocalJournal.description,
          updatedAt: journalUpdatedAt,
          coverImage: journalCoverImage || existingLocalJournal.coverImage,
          ...(journalColor ? { color: journalColor } : {}),
        });
        pulledJournals++;
      }
    }

    remoteFolderByJournalId.set(resolvedJournalId, {
      folderId: folder.id,
      folderName: folder.name,
      metaFileId: journalMetaFile?.id,
      metaRecordUpdatedAt: journalMetaFile?.appProperties?.recordUpdatedAt || journalUpdatedAt,
      metaModifiedTime: journalMetaFile?.modifiedTime,
      files: folderFiles,
    });

    await processFolderSpiritFiles(
      token,
      folder.id,
      folder.id,
      folderFiles,
      resolvedJournalId,
      localSpiritMap,
      counters
    );
  }

  // 7. Reload local state after pull & re-home orphaned spirits transactionally
  const refreshedLocalJournals = await db.journals.toArray();
  const validLocalJournalIds = new Set(refreshedLocalJournals.map((j) => j.id));
  const fallbackPushJournalId =
    refreshedLocalJournals.find((j) => j.id === DEFAULT_JOURNAL_ID)?.id ??
    refreshedLocalJournals[0]?.id;

  if (fallbackPushJournalId) {
    await rehomeOrphanedSpirits(fallbackPushJournalId, validLocalJournalIds);
  }

  const refreshedLocalSpirits = await db.spirits.toArray();

  // 8. Push Local Journals & Spirits to Google Drive (In-Place Folder Rename + UUID filenames + appProperties)
  for (const journal of refreshedLocalJournals) {
    if (isTombstoned(journal.id)) continue;

    const targetFolderName = sanitizeFileName(journal.name);
    let journalFolderId: string;
    let existingMetaFileId: string | undefined;
    let remoteMetaTime = 0;
    let folderFiles: GoogleDriveFile[];

    const existingRemoteFolder = remoteFolderByJournalId.get(journal.id);

    if (existingRemoteFolder) {
      journalFolderId = existingRemoteFolder.folderId;
      existingMetaFileId = existingRemoteFolder.metaFileId;
      remoteMetaTime =
        parseSafeTimestamp(existingRemoteFolder.metaRecordUpdatedAt) ||
        parseSafeTimestamp(existingRemoteFolder.metaModifiedTime);
      folderFiles = existingRemoteFolder.files;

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
      folderFiles = await listDriveFiles(token, journalFolderId);
      const existingMetaFile = folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);
      existingMetaFileId = existingMetaFile?.id;
      remoteMetaTime =
        parseSafeTimestamp(existingMetaFile?.appProperties?.recordUpdatedAt) ||
        parseSafeTimestamp(existingMetaFile?.modifiedTime);
    }

    const existingMetaFile = existingMetaFileId
      ? folderFiles.find((f) => f.id === existingMetaFileId)
      : folderFiles.find((f) => f.name === JOURNAL_METADATA_FILE);

    const localJournalUpdatedAt = journal.updatedAt || journal.createdAt || new Date().toISOString();
    const localJournalTime = parseSafeTimestamp(localJournalUpdatedAt);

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
          updatedAt: localJournalUpdatedAt,
          coverImage: journal.coverImage,
          color: journal.color,
        },
        existingMetaFile?.id,
        { recordUpdatedAt: localJournalUpdatedAt }
      );
      pushedJournals++;
    }

    // Push all spirits belonging to this journal as spirit_<id>.json
    const journalSpirits = refreshedLocalSpirits.filter((s) => s.journalId === journal.id);

    for (const spirit of journalSpirits) {
      if (isTombstoned(spirit.id)) continue;

      const canonicalFileName = getDriveSpiritFileName(spirit.id);
      const existingSpiritFile = folderFiles.find((f) => f.name === canonicalFileName);

      const localSpiritUpdatedAt = spirit.updatedAt || spirit.dateTasted || new Date().toISOString();
      const localSpiritTime = parseSafeTimestamp(localSpiritUpdatedAt);
      const remoteRecordTime =
        parseSafeTimestamp(existingSpiritFile?.appProperties?.recordUpdatedAt) ||
        parseSafeTimestamp(existingSpiritFile?.modifiedTime);

      if (!existingSpiritFile || localSpiritTime > remoteRecordTime) {
        await writeDriveJsonFile(
          token,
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
    counters.pulledSpirits > 0 ||
    pulledJournals > 0 ||
    counters.deletedRemotes > 0 ||
    deletedLocals > 0 ||
    aromaSyncResult.localChanged
  ) {
    notifyRemoteSyncCompleted();
  }

  return {
    pushedSpirits: counters.pushedSpirits,
    pulledSpirits: counters.pulledSpirits,
    pushedJournals,
    pulledJournals,
    pushedAromas: aromaSyncResult.pushedItems,
    pulledAromas: aromaSyncResult.pulledItems,
    deletedRemotes: counters.deletedRemotes,
    skippedInvalidFiles: counters.skippedInvalidFiles,
    lastSyncedAt: nowIso,
  };
}

// ─── 4. Local File Export & Import (.json) ───────────────────────────────────

function triggerJsonDownload(payload: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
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

  const dateStr = new Date().toISOString().split('T')[0];
  triggerJsonDownload(backup, `aqua-vitaeum-backup-${dateStr}.json`);
}

/**
 * Imports a local JSON backup file into IndexedDB transactionally with Zod schema validation
 */
export async function importLocalBackupFile(
  file: File
): Promise<{ importedSpirits: number; importedJournals: number }> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as Partial<AquaVitaeumFullBackup>;

  if (
    !parsed.journals ||
    !Array.isArray(parsed.journals) ||
    !parsed.spirits ||
    !Array.isArray(parsed.spirits)
  ) {
    throw new Error('Invalid backup file structure.');
  }

  const validJournals: Journal[] = [];
  for (const j of parsed.journals) {
    const validated = parseJournalData(j);
    if (validated) validJournals.push(validated);
  }

  const validSpirits: Spirit[] = [];
  for (const s of parsed.spirits) {
    const { normalized } = normalizeLegacySpirit(s, { fillMissingTimestamps: true });
    const validated = parseSpiritData(normalized);
    if (validated) validSpirits.push(validated);
  }

  const result = await importJournalsAndSpiritsTransactional(validJournals, validSpirits);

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

  return result;
}

/**
 * Exports a single Spirit note as a standalone downloadable JSON file
 */
export function exportSingleSpiritFile(spirit: Spirit): void {
  const fileName = `${sanitizeFileName(spirit.distillery || 'Spirit')} - ${sanitizeFileName(spirit.name || 'Tasting Note')}.json`;
  triggerJsonDownload(spirit, fileName);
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
 * Parses and validates a single Spirit note from a JSON file using Zod v4
 */
export async function parseSingleSpiritFile(file: File): Promise<Spirit> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as unknown;
  const { normalized } = normalizeLegacySpirit(parsed, { fillMissingTimestamps: true });
  const validated = parseSpiritData(normalized);

  if (!validated) {
    throw new Error('Invalid or corrupt tasting note JSON structure.');
  }

  return validated;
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

  triggerJsonDownload(exportPayload, fileName);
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

  triggerJsonDownload(exportPayload, fileName);
}

/**
 * Imports a journal export file (or single journal JSON) into IndexedDB transactionally
 */
export async function importJournalFile(
  file: File
): Promise<{ journalCount: number; spiritCount: number }> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as Record<string, unknown>;

  // Case 1: Standard export payload with journals and spirits arrays
  if (Array.isArray(parsed.journals) && Array.isArray(parsed.spirits)) {
    const validJournals = parsed.journals
      .map(parseJournalData)
      .filter((j): j is Journal => j !== null);
    const validSpirits = parsed.spirits
      .map((s) => parseSpiritData(normalizeLegacySpirit(s, { fillMissingTimestamps: true }).normalized))
      .filter((s): s is Spirit => s !== null);

    const { importedJournals, importedSpirits } = await importJournalsAndSpiritsTransactional(
      validJournals,
      validSpirits
    );
    return { journalCount: importedJournals, spiritCount: importedSpirits };
  }

  // Case 2: Direct single journal object
  if (isValidJournalData(parsed)) {
    const validated = parseJournalData(parsed);
    if (validated) {
      await importJournalsAndSpiritsTransactional([validated], []);
      return { journalCount: 1, spiritCount: 0 };
    }
  }

  // Case 3: Direct spirits export payload (spirits array)
  if (Array.isArray(parsed.spirits)) {
    const validSpirits = parsed.spirits
      .map((s) => parseSpiritData(normalizeLegacySpirit(s, { fillMissingTimestamps: true }).normalized))
      .filter((s): s is Spirit => s !== null);
    const { importedSpirits } = await importJournalsAndSpiritsTransactional([], validSpirits);
    return { journalCount: 0, spiritCount: importedSpirits };
  }

  throw new Error('Invalid or corrupt journal JSON file.');
}

/**
 * Imports single or multiple spirit notes from a JSON file directly into a specific journal,
 * generating fresh UUIDs and updating timestamps transactionally.
 */
export async function importSpiritsIntoJournal(
  file: File,
  targetJournalId: string
): Promise<{ importedCount: number }> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as Record<string, unknown>;

  const spiritsToImport: Spirit[] = [];

  if (Array.isArray(parsed.spirits)) {
    for (const s of parsed.spirits) {
      const { normalized } = normalizeLegacySpirit(s, { fallbackJournalId: targetJournalId });
      const validated = parseSpiritData(normalized);
      if (validated) spiritsToImport.push(validated);
    }
  } else {
    const { normalized: normalizedSingle } = normalizeLegacySpirit(parsed, {
      fallbackJournalId: targetJournalId,
    });
    const validatedSingle = parseSpiritData(normalizedSingle);
    if (validatedSingle) {
      spiritsToImport.push(validatedSingle);
    } else if (Array.isArray(parsed)) {
      for (const s of parsed) {
        const { normalized } = normalizeLegacySpirit(s, { fallbackJournalId: targetJournalId });
        const validated = parseSpiritData(normalized);
        if (validated) spiritsToImport.push(validated);
      }
    } else {
      throw new Error('Invalid or corrupt tasting note JSON file.');
    }
  }

  if (spiritsToImport.length === 0) {
    throw new Error('No valid tasting notes found in this file.');
  }

  const nowIso = new Date().toISOString();
  const freshSpirits: Spirit[] = spiritsToImport.map((s) => ({
    ...s,
    id: generateUuid(),
    journalId: targetJournalId,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  const { importedSpirits } = await importJournalsAndSpiritsTransactional([], freshSpirits, {
    clearTombstones: true,
  });

  return { importedCount: importedSpirits };
}

/**
 * Formats any Google Drive Sync, OAuth, or JSON File Import error into a clean,
 * app-styled localized message in German (DE) or English (EN).
 */
export function formatSyncOrImportError(err: unknown, language: 'DE' | 'EN' = 'DE'): string {
  // Typed DriveApiError handling first (no fragile regex needed)
  if (err instanceof DriveApiError) {
    switch (err.kind) {
      case 'auth':
        return language === 'DE'
          ? 'Google-Drive-Sitzung abgelaufen. Bitte verbinde dein Konto erneut.'
          : 'Google Drive session expired. Please reconnect your account.';
      case 'forbidden':
      case 'rate_limit':
        return language === 'DE'
          ? 'Google-Drive-Zugriff vorübergehend eingeschränkt oder Berechtigung fehlt.'
          : 'Google Drive access temporarily restricted or missing permission.';
      case 'server':
        return language === 'DE'
          ? 'Google Drive ist momentan vorübergehend nicht erreichbar. Bitte versuche es gleich erneut.'
          : 'Google Drive is temporarily unavailable. Please try again shortly.';
      case 'timeout':
      case 'network':
        return language === 'DE'
          ? 'Keine Internetverbindung zu Google Drive möglich.'
          : 'Could not connect to Google Drive. Please check your internet connection.';
      default:
        break;
    }
  }

  const raw = err instanceof Error ? err.message : String(err || '');
  const msg = raw.trim();

  if (err instanceof SyntaxError || /unexpected token|json at position|is not valid json/i.test(msg)) {
    return language === 'DE'
      ? 'Die ausgewählte Datei ist keine gültige JSON-Datei oder ist beschädigt.'
      : 'The selected file is not a valid JSON file or is corrupted.';
  }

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
  if (/client-id ist nicht hinterlegt|client_id_missing/i.test(msg)) {
    return language === 'DE'
      ? 'Google Drive Client-ID ist nicht konfiguriert.'
      : 'Google Drive Client ID is not configured.';
  }
  if (/google identity services sdk could not be loaded/i.test(msg)) {
    return language === 'DE'
      ? 'Google-Anmeldedienst konnte nicht geladen werden. Bitte prüfe deine Internetverbindung oder Werbeblocker.'
      : 'Google Identity Services could not be loaded. Please check your internet connection or ad blocker.';
  }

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
