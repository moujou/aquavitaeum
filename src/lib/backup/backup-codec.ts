import { Journal, Spirit } from '@/types/spirit.types';
import { normalizeLegacySpirit, parseSpiritData } from '@/lib/schemas/spirit.schema';
import { isValidJournalData, parseJournalData } from '@/lib/schemas/journal.schema';
import { sanitizeAromaCatalogSnapshot } from '@/lib/schemas/aroma-catalog.schema';
import { generateUuid } from '@/lib/spirit-utils';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';
import { AromaCatalogMerger } from '@/lib/aroma-catalog-sync';
import { importJournalsAndSpiritsTransactional } from '@/lib/repositories/spirit-repository';
import { AquaVitaeumFullBackup, readFileText } from '@/lib/backup/backup-io';

/**
 * Imports a local JSON backup file into IndexedDB transactionally with Zod schema validation.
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
 * Parses and validates a single Spirit note from a JSON file using Zod v4.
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
 * Imports a journal export file (or single journal JSON) into IndexedDB transactionally.
 */
export async function importJournalFile(
  file: File
): Promise<{ journalCount: number; spiritCount: number }> {
  const fileText = await readFileText(file);
  const parsed = JSON.parse(fileText) as Record<string, unknown>;

  if (Array.isArray(parsed.journals) && Array.isArray(parsed.spirits)) {
    const validJournals = parsed.journals
      .map(parseJournalData)
      .filter((j): j is Journal => j !== null);
    const validSpirits = parsed.spirits
      .map((s) =>
        parseSpiritData(normalizeLegacySpirit(s, { fillMissingTimestamps: true }).normalized)
      )
      .filter((s): s is Spirit => s !== null);

    const { importedJournals, importedSpirits } = await importJournalsAndSpiritsTransactional(
      validJournals,
      validSpirits
    );
    return { journalCount: importedJournals, spiritCount: importedSpirits };
  }

  if (isValidJournalData(parsed)) {
    const validated = parseJournalData(parsed);
    if (validated) {
      await importJournalsAndSpiritsTransactional([validated], []);
      return { journalCount: 1, spiritCount: 0 };
    }
  }

  if (Array.isArray(parsed.spirits)) {
    const validSpirits = parsed.spirits
      .map((s) =>
        parseSpiritData(normalizeLegacySpirit(s, { fillMissingTimestamps: true }).normalized)
      )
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
