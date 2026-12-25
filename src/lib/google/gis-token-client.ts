export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: {
              access_token?: string;
              error?: string;
              expires_in?: number;
            }) => void;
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
 * Dynamically loads the official Google Identity Services client script.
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
 * Requests an OAuth 2.0 access token with least-privilege `drive.file` scope using GIS.
 * Supports silent token refresh via `prompt: ''` or explicit consent via `prompt: 'consent'`.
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
