import { z } from 'zod';
import { parseSafeTimestamp } from '@/lib/schemas/spirit.schema';
import type { TombstoneType } from '@/lib/sync-tombstones';

const tombstoneTypeSchema = z.enum([
  'spirit',
  'journal',
  'aroma',
  'aroma_category',
  'aroma_subcategory',
]);

const tombstoneEntrySchema = z.object({
  type: tombstoneTypeSchema.optional(),
  deletedAt: z.string().refine((s) => parseSafeTimestamp(s) > 0, 'Invalid deletedAt timestamp.'),
});

/**
 * Sanitizes an untrusted `_deletions.json` manifest from Google Drive using Zod v4,
 * stripping malformed entries instead of letting rogue data poison local tombstones.
 */
export function parseDeletionsManifest(
  raw: unknown
): Record<string, { type?: TombstoneType; deletedAt: string }> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.deletions || typeof obj.deletions !== 'object' || Array.isArray(obj.deletions)) {
    return null;
  }

  const sanitized: Record<string, { type?: TombstoneType; deletedAt: string }> = {};
  for (const [id, entry] of Object.entries(obj.deletions as Record<string, unknown>)) {
    const cleanId = id.trim();
    if (!cleanId || cleanId.length > 150) continue;
    const parsed = tombstoneEntrySchema.safeParse(entry);
    if (parsed.success) {
      sanitized[cleanId] = parsed.data;
    }
  }
  return sanitized;
}
