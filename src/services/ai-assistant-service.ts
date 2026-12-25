/**
 * AI Assistant Service Orchestrator for Aqua Vitaeum (Strict 100% BYOK).
 *
 * Delegates vendor transport to the injectable `AiVisionProvider` Strategy (`GeminiVisionProvider`),
 * key management to `@/services/ai/key-store`, prompting to `@/services/ai/system-prompt`,
 * and response sanitization to `@/services/ai/sanitize-analysis`.
 */

import type { Language } from '@/lib/i18n/translations';
import {
  AiError,
  type AiErrorKind,
  type AiGenerateJsonRequest,
  type AiModelPreference,
  type AiVisionProvider,
  type SpiritAnalysisOptions,
  type SpiritAnalysisResult,
} from '@/services/ai/ai-types';
import {
  AI_KEY_CHANGED_EVENT,
  AI_PREFERENCE_CHANGED_EVENT,
  GEMINI_DETAILED_MODELS,
  GEMINI_FAST_MODELS,
  GEMINI_MODEL_PREFERENCE_KEY,
  GEMINI_STORAGE_KEY,
  getActiveAiApiKey,
  getMaskedAiApiKey,
  getModelCandidates,
  getStoredAiApiKey,
  getStoredAiModelPreference,
  hasConfiguredAiApiKey,
  removeStoredAiApiKey,
  setStoredAiApiKey,
  setStoredAiModelPreference,
} from '@/services/ai/key-store';
import { formatLocalizedAiError } from '@/services/ai/ai-error-formatter';
import {
  AI_REQUEST_TIMEOUT_MS,
  GEMINI_BASE_URL,
  GeminiVisionProvider,
  defaultAiProvider,
} from '@/services/ai/gemini-provider';
import { buildSystemPrompt } from '@/services/ai/system-prompt';
import { parseJsonFromAiResponse, sanitizeAnalysisResult } from '@/services/ai/sanitize-analysis';

export {
  AI_KEY_CHANGED_EVENT,
  AI_PREFERENCE_CHANGED_EVENT,
  AI_REQUEST_TIMEOUT_MS,
  AiError,
  GEMINI_BASE_URL,
  GEMINI_DETAILED_MODELS,
  GEMINI_FAST_MODELS,
  GEMINI_MODEL_PREFERENCE_KEY,
  GEMINI_STORAGE_KEY,
  GeminiVisionProvider,
  defaultAiProvider,
  formatLocalizedAiError,
  getActiveAiApiKey,
  getMaskedAiApiKey,
  getModelCandidates,
  getStoredAiApiKey,
  getStoredAiModelPreference,
  hasConfiguredAiApiKey,
  removeStoredAiApiKey,
  setStoredAiApiKey,
  setStoredAiModelPreference,
};
export type {
  AiErrorKind,
  AiGenerateJsonRequest,
  AiModelPreference,
  AiVisionProvider,
  SpiritAnalysisOptions,
  SpiritAnalysisResult,
};

export async function testAiAssistantConnection(
  customKey?: string,
  lang: Language = 'DE',
  provider: AiVisionProvider = defaultAiProvider
): Promise<{ success: boolean; message: string }> {
  const apiKey = getActiveAiApiKey(customKey);
  if (!apiKey) {
    return {
      success: false,
      message:
        lang === 'DE'
          ? 'Kein API-Schlüssel hinterlegt. Bitte erstelle einen kostenlosen Key bei Google AI Studio.'
          : 'No API key configured. Please create a free key in Google AI Studio.',
    };
  }

  try {
    const rawText = await provider.generateJson(
      apiKey,
      {
        prompt: 'Respond with the word "OK" in JSON: {"status": "OK"}',
        temperature: 0.1,
      },
      { language: lang }
    );

    if (rawText) {
      return {
        success: true,
        message:
          lang === 'DE'
            ? 'Verbindung zu Google Gemini erfolgreich hergestellt!'
            : 'Successfully connected to Google Gemini!',
      };
    }

    return {
      success: false,
      message:
        lang === 'DE'
          ? 'Keine Antwortdaten von der KI erhalten.'
          : 'No response received from the AI service.',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: msg };
  }
}

async function runSpiritAnalysisPipeline(
  request: AiGenerateJsonRequest,
  options: SpiritAnalysisOptions,
  notFoundMessage: (lang: Language) => string,
  emptyResponseMessage: (lang: Language) => string,
  provider: AiVisionProvider = defaultAiProvider
): Promise<SpiritAnalysisResult> {
  const language: Language = options.language || 'DE';
  const apiKey = getActiveAiApiKey(options.customKey);

  if (!apiKey) {
    throw new AiError(
      'auth',
      language === 'DE'
        ? 'Kein KI-Schlüssel hinterlegt. Bitte trage deinen Google Gemini API-Key im Profil unter „Cask & Spirit Assistent“ ein.'
        : 'No AI key configured. Please enter your Google Gemini API key in Profile under "Cask & Spirit Assistant".'
    );
  }

  const rawText = await provider.generateJson(apiKey, request, {
    language,
    modelPreference: options.modelPreference,
  });

  if (!rawText) {
    throw new AiError('parse', emptyResponseMessage(language));
  }

  try {
    const parsedJson = parseJsonFromAiResponse(rawText);
    return sanitizeAnalysisResult(parsedJson);
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      throw new AiError('not_found', notFoundMessage(language));
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new AiError(
      'parse',
      language === 'DE'
        ? `Antwort der KI konnte nicht verarbeitet werden: ${msg}`
        : `Could not parse AI response: ${msg}`
    );
  }
}

export async function analyzeSpiritFromText(
  query: string,
  options: SpiritAnalysisOptions = {},
  provider: AiVisionProvider = defaultAiProvider
): Promise<SpiritAnalysisResult> {
  const language: Language = options.language || 'DE';
  const includeNotes = options.includeTastingNotes !== false;
  const systemPrompt = buildSystemPrompt(language, includeNotes);
  const userPrompt = `Identify and analyze this spirit from the following query/barcode: "${query}". Return the structured JSON.`;
  const isDigitsOnly = /^[0-9]+$/.test(query.trim());

  return runSpiritAnalysisPipeline(
    { prompt: `${systemPrompt}\n\n${userPrompt}`, temperature: 0.3 },
    options,
    (lang) =>
      lang === 'DE'
        ? isDigitsOnly
          ? `Barcode "${query}" konnte keiner eindeutigen Abfüllung zugeordnet werden. Bitte gib den Namen ein (z. B. "Miltonduff 14") oder lade ein Foto des Etiketts hoch.`
          : `Keine passende Abfüllung zu "${query}" gefunden. Bitte prüfe die Schreibweise oder lade ein Foto des Etiketts hoch.`
        : isDigitsOnly
          ? `Barcode "${query}" could not be matched to an exact bottling. Please enter the name or upload a photo of the label.`
          : `No matching spirit found for "${query}". Please check spelling or upload a photo of the label.`,
    (lang) =>
      lang === 'DE'
        ? 'Keine Daten von der KI empfangen. Bitte versuche es erneut.'
        : 'No data received from AI. Please try again.',
    provider
  );
}

export async function analyzeSpiritFromImage(
  imageBase64: string,
  options: SpiritAnalysisOptions = {},
  provider: AiVisionProvider = defaultAiProvider
): Promise<SpiritAnalysisResult> {
  const language: Language = options.language || 'DE';
  const includeNotes = options.includeTastingNotes !== false;
  const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
  const mimeType = imageBase64.startsWith('data:image/png')
    ? 'image/png'
    : imageBase64.startsWith('data:image/webp')
      ? 'image/webp'
      : 'image/jpeg';

  const systemPrompt = buildSystemPrompt(language, includeNotes);
  const userPrompt =
    'Carefully examine this bottle/label image. Read all text, branding, ABV, age, and cask specifications. Extract and return the structured spirit JSON.';

  return runSpiritAnalysisPipeline(
    {
      prompt: `${systemPrompt}\n\n${userPrompt}`,
      image: { mimeType, base64Data },
      temperature: 0.3,
    },
    options,
    (lang) =>
      lang === 'DE'
        ? 'Etikett konnte nicht eindeutig identifiziert werden. Bitte lade ein schärferes Foto hoch.'
        : 'Label could not be identified. Please upload a clearer photo.',
    (lang) =>
      lang === 'DE'
        ? 'Etikett konnte nicht erkannt werden. Bitte lade ein schärferes Foto hoch.'
        : 'Label could not be identified. Please upload a clearer photo.',
    provider
  );
}
