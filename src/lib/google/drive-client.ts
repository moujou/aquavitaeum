export const DRIVE_REQUEST_TIMEOUT_MS = 20_000;
export const DRIVE_LIST_PAGE_SIZE = 1000;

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

export interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  appProperties?: Record<string, string>;
}

export interface DriveClientInterface {
  findOrCreateFolder(folderName: string, parentId?: string): Promise<string>;
  listSubfolders(parentId: string): Promise<GoogleDriveFile[]>;
  listFiles(parentId: string): Promise<GoogleDriveFile[]>;
  deleteFile(fileId: string): Promise<boolean>;
  renameFile(fileId: string, newName: string): Promise<void>;
  readJson<T>(fileId: string): Promise<T | null>;
  writeJson(
    parentId: string,
    fileName: string,
    data: unknown,
    existingFileId?: string,
    appProperties?: Record<string, string>
  ): Promise<string>;
}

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

/**
 * Encapsulates Google Drive REST API v3 HTTP transport with pagination,
 * AbortController timeouts, retry/backoff for 429/5xx, and typed `DriveApiError`s.
 */
export class DriveClient implements DriveClientInterface {
  private readonly token: string;
  private readonly maxRetries: number;

  constructor(token: string, maxRetries = 2) {
    this.token = token;
    this.maxRetries = maxRetries;
  }

  private async apiFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
    const url = endpoint.startsWith('https://')
      ? endpoint
      : `https://www.googleapis.com/drive/v3/${endpoint}`;

    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${this.token}`);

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

        if (res.ok) return res;

        if (isRetryableStatus(res.status) && attempt < this.maxRetries) {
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
        if (err instanceof DriveApiError) throw err;
        if (err instanceof Error && err.name === 'AbortError') {
          throw new DriveApiError('timeout', 'Google Drive request timed out.');
        }
        if (attempt < this.maxRetries) {
          attempt++;
          await sleep(150 * Math.pow(2, attempt - 1));
          continue;
        }
        const message = err instanceof Error ? err.message : String(err);
        throw new DriveApiError('network', message);
      } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
      }
    }
  }

  private async listAllPages(query: string, fields: string): Promise<GoogleDriveFile[]> {
    const results: GoogleDriveFile[] = [];
    let pageToken: string | undefined;

    do {
      const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const endpoint = `files?q=${encodeURIComponent(query)}&pageSize=${DRIVE_LIST_PAGE_SIZE}&fields=${encodeURIComponent(`nextPageToken,files(${fields})`)}${tokenParam}`;
      const res = await this.apiFetch(endpoint);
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

  public async findOrCreateFolder(folderName: string, parentId?: string): Promise<string> {
    let query = `mimeType='application/vnd.google-apps.folder' and name='${folderName.replace(/'/g, "\\'")}' and trashed=false`;
    if (parentId) {
      query += ` and '${parentId}' in parents`;
    }

    const listRes = await this.apiFetch(`files?q=${encodeURIComponent(query)}&fields=files(id,name)`);
    const data = await listRes.json();

    if (data.files && data.files.length > 0) {
      return data.files[0].id;
    }

    const createRes = await this.apiFetch('files', {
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

  public async listSubfolders(parentId: string): Promise<GoogleDriveFile[]> {
    const query = `mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`;
    return this.listAllPages(query, 'id,name,modifiedTime');
  }

  public async listFiles(parentId: string): Promise<GoogleDriveFile[]> {
    const query = `'${parentId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`;
    return this.listAllPages(query, 'id,name,mimeType,modifiedTime,appProperties');
  }

  public async deleteFile(fileId: string): Promise<boolean> {
    try {
      await this.apiFetch(`files/${fileId}`, { method: 'DELETE' });
      return true;
    } catch (err) {
      if (err instanceof DriveApiError && err.kind === 'not_found') {
        return false;
      }
      console.warn(`[Aqua Vitaeum Sync] Failed to delete file ${fileId} in Drive:`, err);
      return false;
    }
  }

  public async renameFile(fileId: string, newName: string): Promise<void> {
    await this.apiFetch(`files/${fileId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName }),
    });
  }

  public async readJson<T>(fileId: string): Promise<T | null> {
    const res = await this.apiFetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`
    );
    try {
      return (await res.json()) as T;
    } catch (err) {
      console.warn(`[Aqua Vitaeum Sync] Failed to parse JSON in Drive file ${fileId}:`, err);
      return null;
    }
  }

  public async writeJson(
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
        const multipartBody =
          delimiter +
          'Content-Type: application/json\r\n\r\n' +
          JSON.stringify({ appProperties }) +
          delimiter +
          'Content-Type: application/json\r\n\r\n' +
          fileContent +
          closeDelimiter;

        const res = await this.apiFetch(
          `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
            body: multipartBody,
          }
        );
        const updated = await res.json();
        return updated.id;
      }

      const res = await this.apiFetch(
        `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: fileContent,
        }
      );
      const updated = await res.json();
      return updated.id;
    }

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

    const res = await this.apiFetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body: multipartRequestBody,
      }
    );

    const created = await res.json();
    return created.id;
  }
}

export interface DriveUserProfile {
  displayName: string;
  photoUrl?: string;
}

const TRUSTED_GOOGLE_AVATAR_HOST = /^([a-z0-9-]+\.)?(googleusercontent\.com|google\.com)$/i;

function sanitizeGooglePhotoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return undefined;
    if (!TRUSTED_GOOGLE_AVATAR_HOST.test(parsed.hostname)) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * Fetches only the signed-in user's display name and avatar photo URL from Drive's `about`
 * endpoint using the existing `drive.file` access token (no email requested, no extra scope).
 * Returns `null` silently on any error so sync is never impacted.
 */
export async function fetchDriveUserProfile(token: string): Promise<DriveUserProfile | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,photoLink)',
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      user?: { displayName?: unknown; photoLink?: unknown };
    };
    const displayName =
      typeof data.user?.displayName === 'string' ? data.user.displayName.trim() : '';
    if (!displayName) return null;
    const photoUrl = sanitizeGooglePhotoUrl(data.user?.photoLink);
    return { displayName, ...(photoUrl ? { photoUrl } : {}) };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
