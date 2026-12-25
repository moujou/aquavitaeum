import { db } from '@/lib/db';
import { AromaCatalogSnapshot, Journal, Spirit } from '@/types/spirit.types';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';

export interface AquaVitaeumFullBackup {
  version: number;
  exportedAt: string;
  journals: Journal[];
  spirits: Spirit[];
  aromaCatalog?: AromaCatalogSnapshot;
}

export function sanitizeBackupFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Untitled';
}

export function triggerJsonDownload(payload: unknown, fileName: string): void {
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

export async function readFileText(file: File): Promise<string> {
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
 * Exports all IndexedDB data + Aroma Catalog customizations into a single downloadable JSON backup file.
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
 * Exports a single Spirit note as a standalone downloadable JSON file.
 */
export function exportSingleSpiritFile(spirit: Spirit): void {
  const fileName = `${sanitizeBackupFileName(spirit.distillery || 'Spirit')} - ${sanitizeBackupFileName(spirit.name || 'Tasting Note')}.json`;
  triggerJsonDownload(spirit, fileName);
}

/**
 * Exports one or more journals and all their associated tasting notes to a JSON file.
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
      ? `Journal - ${sanitizeBackupFileName(journals[0].name)}.json`
      : `aqua-vitaeum-journals-${journals.length}-${new Date().toISOString().split('T')[0]}.json`;

  triggerJsonDownload(exportPayload, fileName);
}

/**
 * Exports one or more selected spirit notes to a JSON file.
 */
export async function exportSpiritsToFile(
  spiritIds: string[],
  journalName?: string
): Promise<void> {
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

  const prefix = journalName
    ? `Notes - ${sanitizeBackupFileName(journalName)}`
    : 'aqua-vitaeum-notes';
  const fileName = `${prefix}-${spirits.length}-${new Date().toISOString().split('T')[0]}.json`;

  triggerJsonDownload(exportPayload, fileName);
}
