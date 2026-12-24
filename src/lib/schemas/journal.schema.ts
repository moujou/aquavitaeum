import { z } from 'zod';
import { Journal } from '@/types/spirit.types';
import { safeImageSchema } from '@/lib/schemas/spirit.schema';

export interface JournalValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export const journalSchema = z.object({
  id: z.string().refine((s) => s.trim().length > 0 && s.length <= 150, 'Journal ID is required.'),
  name: z
    .string()
    .refine((s) => s.trim().length > 0 && s.length <= 150, 'Journal name is required.'),
  description: z
    .string()
    .max(1000, 'Journal description cannot exceed 1000 characters.')
    .nullable()
    .optional(),
  coverImage: safeImageSchema.nullable().optional(),
  color: z.string().max(50).nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

/**
 * Validates a Journal object against Zod v4 domain business rules.
 */
export function validateJournal(raw: unknown): JournalValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: { _global: 'Journal must be an object.' } };
  }

  const result = journalSchema.safeParse(raw);
  if (result.success) {
    return { valid: true, errors: {} };
  }

  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? '_global');
    if (!errors[field]) {
      errors[field] = issue.message;
    }
  }
  return { valid: false, errors };
}

/**
 * Parses and strips unknown keys from an untrusted Journal payload.
 * Guarantees non-empty `createdAt` and `updatedAt` timestamps.
 */
export function parseJournalData(raw: unknown): Journal | null {
  const result = journalSchema.safeParse(raw);
  if (!result.success) return null;

  const nowIso = new Date().toISOString();
  const data = result.data;
  return {
    id: data.id.trim(),
    name: data.name.trim(),
    description: data.description ?? undefined,
    coverImage: data.coverImage ?? undefined,
    color: data.color ?? undefined,
    createdAt: data.createdAt || nowIso,
    updatedAt: data.updatedAt || data.createdAt || nowIso,
  };
}

/**
 * Type-guard verifying that raw data is a valid Journal record via Zod v4.
 */
export function isValidJournalData(raw: unknown): raw is Journal {
  return journalSchema.safeParse(raw).success;
}
