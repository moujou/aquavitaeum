import { STORAGE_KEYS } from '@/lib/storage-keys';
import type { AiModelPreference } from '@/services/ai/ai-types';

export const GEMINI_STORAGE_KEY = STORAGE_KEYS.geminiApiKey;
export const GEMINI_MODEL_PREFERENCE_KEY = STORAGE_KEYS.geminiModelPreference;
export const AI_KEY_CHANGED_EVENT = 'aqua_ai_key_changed';
export const AI_PREFERENCE_CHANGED_EVENT = 'aqua_ai_preference_changed';

export const GEMINI_DETAILED_MODELS = [
  'gemini-3.8-flash',
  'gemini-3-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
] as const;

export const GEMINI_FAST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-3-flash',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
] as const;

export function getStoredAiModelPreference(): AiModelPreference {
  if (typeof window === 'undefined') return 'detailed';
  try {
    const raw = localStorage.getItem(GEMINI_MODEL_PREFERENCE_KEY);
    return raw === 'fast' ? 'fast' : 'detailed';
  } catch {
    return 'detailed';
  }
}

export function setStoredAiModelPreference(preference: AiModelPreference): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GEMINI_MODEL_PREFERENCE_KEY, preference);
    window.dispatchEvent(new Event(AI_PREFERENCE_CHANGED_EVENT));
  } catch {
    // Ignore storage write errors in private browsing mode
  }
}

export function getModelCandidates(preference?: AiModelPreference): string[] {
  const activePref = preference ?? getStoredAiModelPreference();
  const baseList = activePref === 'fast' ? GEMINI_FAST_MODELS : GEMINI_DETAILED_MODELS;
  const envModel = process.env.NEXT_PUBLIC_GEMINI_MODEL;
  const combined = [
    ...(typeof envModel === 'string' && envModel.trim().length > 0 ? [envModel.trim()] : []),
    ...baseList,
  ];
  return Array.from(new Set(combined));
}

export function getStoredAiApiKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = localStorage.getItem(GEMINI_STORAGE_KEY);
    return key && key.trim().length > 0 ? key.trim() : null;
  } catch {
    return null;
  }
}

export function setStoredAiApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(GEMINI_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(AI_KEY_CHANGED_EVENT));
  } catch {
    // Ignore storage write errors in private browsing mode
  }
}

export function removeStoredAiApiKey(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GEMINI_STORAGE_KEY);
    window.dispatchEvent(new Event(AI_KEY_CHANGED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function getMaskedAiApiKey(key?: string): string {
  const targetKey = key || getActiveAiApiKey() || '';
  if (!targetKey) return '';
  if (targetKey.length <= 8) return '••••••••';
  return `••••••••••••••••${targetKey.slice(-4)}`;
}

export function hasConfiguredAiApiKey(): boolean {
  return Boolean(getActiveAiApiKey());
}

/**
 * Strict 100% BYOK resolution: NEVER falls back to build-time `NEXT_PUBLIC_GEMINI_API_KEY`.
 */
export function getActiveAiApiKey(customOverride?: string): string | undefined {
  if (customOverride && customOverride.trim().length > 0) {
    return customOverride.trim();
  }
  return getStoredAiApiKey() ?? undefined;
}
