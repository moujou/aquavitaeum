'use client';

import React, { useState, useRef } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useGoogleDriveSync } from '@/hooks/useGoogleDriveSync';
import { formatSyncOrImportError } from '@/lib/google-drive-sync';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  Download,
  Upload,
  HardDrive,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function GoogleDriveSyncSection() {
  const { t, language } = useLanguage();
  const {
    isEnabled,
    isConnected,
    isSyncing,
    lastSyncTime,
    syncError,
    syncStats,
    connect,
    disconnect,
    syncNow,
    exportLocalBackup,
    importLocalBackup,
  } = useGoogleDriveSync();

  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setImportStatus(null);
      const result = await importLocalBackup(file);
      setImportStatus({
        type: 'success',
        message:
          language === 'DE'
            ? `${result.importedSpirits} Tasting-Notiz(en) & ${result.importedJournals} Journal(e) erfolgreich importiert!`
            : `Successfully imported ${result.importedSpirits} tasting note(s) & ${result.importedJournals} journal(s)!`,
      });
      setTimeout(() => {
        setImportStatus(null);
        window.location.reload();
      }, 1500);
    } catch (err: unknown) {
      setImportStatus({
        type: 'error',
        message: formatSyncOrImportError(err, language),
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const formattedLastSync = lastSyncTime
    ? new Date(lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <>
      {/* ── Main Settings Row 3: Google Drive Sync (Unified Single-Row) ── */}
      <div className="flex items-center justify-between p-4 sm:p-5 hover:bg-black/[0.02] transition-colors">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 pr-2">
          {/* Official Google G Logo Badge */}
          <div
            className={cn(
              'w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors',
              isEnabled && isConnected
                ? 'bg-[var(--forest-green)]/15 border-[var(--forest-green)]/40 text-[var(--forest-green)]'
                : 'bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 text-[var(--forest-green)]'
            )}
          >
            <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm sm:text-base font-semibold text-[var(--foreground)] truncate">
              {t('googleSyncTitle')}
            </p>
            <p className="font-body text-xs text-[var(--sepia-muted)] mt-0.5 truncate">
              {syncError ? (
                <span className="text-red-600 dark:text-red-400 font-medium inline-flex items-center gap-1">
                  <AlertCircle size={11} className="shrink-0" />
                  <span className="truncate">{formatSyncOrImportError(syncError, language)}</span>
                </span>
              ) : isSyncing ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--forest-green)] font-medium">
                  <RefreshCw size={11} className="animate-spin shrink-0" />
                  <span>{t('googleSyncing')}</span>
                </span>
              ) : isEnabled && isConnected ? (
                <span
                  title={
                    language === 'DE'
                      ? `${
                          syncStats
                            ? `${syncStats.pushedSpirits} hochgeladen, ${syncStats.pulledSpirits} geladen${syncStats.deletedRemotes ? `, ${syncStats.deletedRemotes} gelöscht` : ''} · `
                            : ''
                        }Aus Datenschutzgründen bleibt deine Google-Sitzung nur ~60 Min. im Arbeitsspeicher aktiv. Danach einfach erneut verbinden.`
                      : `${
                          syncStats
                            ? `${syncStats.pushedSpirits} uploaded, ${syncStats.pulledSpirits} downloaded${syncStats.deletedRemotes ? `, ${syncStats.deletedRemotes} deleted` : ''} · `
                            : ''
                        }For privacy, your Google session stays in memory only (~60 min). Simply reconnect afterwards.`
                  }
                  className="cursor-help text-[var(--forest-green)] font-medium inline-flex items-center gap-1"
                >
                  <CheckCircle2 size={11} className="shrink-0" />
                  <span className="truncate">
                    {formattedLastSync
                      ? language === 'DE'
                        ? `Synchronisiert (${formattedLastSync})`
                        : `Synced (${formattedLastSync})`
                      : language === 'DE'
                        ? 'Automatisch synchronisiert'
                        : 'Automatically synced'}
                  </span>
                </span>
              ) : isEnabled ? (
                <span>
                  {formattedLastSync
                    ? language === 'DE'
                      ? `Zuletzt synchronisiert (${formattedLastSync}) · Zum Verbinden tippen`
                      : `Last synced (${formattedLastSync}) · Tap to reconnect`
                    : language === 'DE'
                      ? 'Zum Synchronisieren verbinden'
                      : 'Tap to reconnect sync'}
                </span>
              ) : (
                t('googleSyncOffline')
              )}
            </p>
          </div>
        </div>

        {/* Action Buttons Group (Sync Now & Connect/Disconnect) */}
        <div className="flex items-center gap-1.5 shrink-0 select-none">
          {isEnabled && isConnected ? (
            <>
              {/* Instant Manual Sync Trigger Button */}
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => syncNow()}
                className="w-10 h-10 rounded-lg bg-[var(--pub-bg-alt)] border border-[var(--parchment-border)] text-[var(--sepia-text)] hover:text-[var(--forest-green)] hover:bg-black/5 shadow-xs flex items-center justify-center transition-all cursor-pointer active:scale-95 disabled:opacity-50 min-h-[40px]"
                title={t('googleSyncNow')}
                aria-label={t('googleSyncNow')}
              >
                <RefreshCw size={16} className={cn(isSyncing && 'animate-spin text-[var(--forest-green)]')} />
              </button>

              {/* Connected Cloud Button (Click to disconnect) */}
              <button
                type="button"
                onClick={disconnect}
                className="w-10 h-10 rounded-lg bg-[var(--wood-selection)] text-[var(--fab-text)] shadow-xs flex items-center justify-center transition-all cursor-pointer hover:bg-[var(--wood-dark)] active:scale-95 min-h-[40px]"
                title={`${t('googleSyncConnected')} · ${t('googleSyncDisconnect')}`}
                aria-label={t('googleSyncConnected')}
              >
                <Cloud size={18} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => connect()}
              className="w-10 h-10 rounded-lg bg-[var(--pub-bg-alt)] border border-[var(--parchment-border)] text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-black/5 shadow-xs flex items-center justify-center transition-all cursor-pointer active:scale-95 min-h-[40px]"
              title={t('googleSyncConnect')}
              aria-label={t('googleSyncConnect')}
            >
              <CloudOff size={18} />
            </button>
          )}
        </div>
      </div>

      {/* ── Main Settings Row 4: Offline JSON Backup ─────────────────────── */}
      <div className="flex items-center justify-between p-4 sm:p-5 hover:bg-black/[0.02] transition-colors">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 pr-2">
          <div className="w-9 h-9 rounded-lg bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shrink-0">
            <HardDrive size={18} />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm sm:text-base font-semibold text-[var(--foreground)] truncate">
              {t('exportLocalJson')}
            </p>
            <p className="font-body text-xs text-[var(--sepia-muted)] mt-0.5 truncate">
              .json Import & Export
            </p>
          </div>
        </div>

        {/* Distinct 2-Button Icon Group with Fat-Finger Spacing */}
        <div className="flex items-center gap-2 shrink-0 select-none">
          <button
            type="button"
            onClick={() => exportLocalBackup()}
            className="w-10 h-10 rounded-lg bg-[var(--pub-bg-alt)] border border-[var(--parchment-border)] text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-black/5 flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-xs min-h-[40px]"
            title={t('exportLocalJson')}
            aria-label={t('exportLocalJson')}
          >
            <Download size={18} />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-10 h-10 rounded-lg bg-[var(--pub-bg-alt)] border border-[var(--parchment-border)] text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-black/5 flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-xs min-h-[40px]"
            title={t('importLocalJson')}
            aria-label={t('importLocalJson')}
          >
            <Upload size={18} />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json,application/json"
            className="hidden"
          />
        </div>
      </div>

      {importStatus && (
        <div
          className={cn(
            'mx-4 mb-3 text-xs px-3 py-2 rounded-md border font-medium animate-fade-in flex items-center gap-2',
            importStatus.type === 'success'
              ? 'text-[var(--forest-green)] bg-[var(--forest-green)]/10 border-[var(--forest-green)]/30'
              : 'text-red-700 dark:text-red-300 bg-red-950/20 border-red-500/40'
          )}
        >
          {importStatus.type === 'success' ? <CheckCircle2 size={14} className="shrink-0" /> : <AlertCircle size={14} className="shrink-0" />}
          <span>{importStatus.message}</span>
        </div>
      )}
    </>
  );
}
