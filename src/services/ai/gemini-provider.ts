import type { Language } from '@/lib/i18n/translations';
import {
  AiError,
  type AiErrorKind,
  type AiGenerateJsonRequest,
  type AiModelPreference,
  type AiVisionProvider,
} from '@/services/ai/ai-types';
import { getModelCandidates } from '@/services/ai/key-store';
import { classifyHttpErrorKind, formatLocalizedAiError } from '@/services/ai/ai-error-formatter';

export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
export const AI_REQUEST_TIMEOUT_MS = 30_000;

/**
 * Concrete Strategy implementing `AiVisionProvider` for the Google Gemini REST API
 * using header-based BYOK (`x-goog-api-key`), AbortController timeout, and multi-model fallback.
 */
export class GeminiVisionProvider implements AiVisionProvider {
  public readonly name = 'google-gemini';

  public async generateJson(
    apiKey: string,
    request: AiGenerateJsonRequest,
    options: { language: Language; modelPreference?: AiModelPreference }
  ): Promise<string> {
    const parts: Array<Record<string, unknown>> = [{ text: request.prompt }];
    if (request.image) {
      parts.push({
        inline_data: {
          mime_type: request.image.mimeType,
          data: request.image.base64Data,
        },
      });
    }

    const payload = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        response_mime_type: 'application/json',
        temperature: request.temperature ?? 0.3,
      },
    };

    const candidates = getModelCandidates(options.modelPreference);
    let lastError = '';
    let lastStatus: number | undefined;
    let lastKind: AiErrorKind = 'unknown';
    let hitRateLimit = false;

    for (const model of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
      const timeoutId = controller
        ? setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS)
        : undefined;

      try {
        const url = `${GEMINI_BASE_URL}/${model}:generateContent`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(payload),
          ...(controller ? { signal: controller.signal } : {}),
        });

        if (response.status === 429) {
          hitRateLimit = true;
          lastError = 'Rate Limit';
          lastStatus = 429;
          lastKind = 'rate_limit';
          continue;
        }

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const errMsg = errorData?.error?.message || `HTTP ${response.status}`;
          const kind = classifyHttpErrorKind(response.status, errMsg);
          lastError = errMsg;
          lastStatus = response.status;
          lastKind = kind;

          if (kind === 'not_found' || kind === 'unavailable') {
            continue;
          }

          throw new AiError(
            kind,
            formatLocalizedAiError(errMsg, response.status, options.language),
            response.status
          );
        }

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          return rawText;
        }
      } catch (err: unknown) {
        if (err instanceof AiError) {
          if (err.kind === 'not_found' || err.kind === 'unavailable' || err.kind === 'rate_limit') {
            continue;
          }
          throw err;
        }

        if (err instanceof Error && err.name === 'AbortError') {
          throw new AiError('timeout', formatLocalizedAiError('timeout', undefined, options.language));
        }

        const errMsg = err instanceof Error ? err.message : String(err);
        if (/not found|no longer available|is not supported/i.test(errMsg)) {
          continue;
        }

        throw new AiError(
          'network',
          formatLocalizedAiError(errMsg, lastStatus, options.language),
          lastStatus
        );
      } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
      }
    }

    if (hitRateLimit) {
      throw new AiError(
        'rate_limit',
        formatLocalizedAiError('Rate Limit', 429, options.language),
        429
      );
    }

    throw new AiError(
      lastKind,
      formatLocalizedAiError(
        lastError ||
          (options.language === 'DE'
            ? 'Kein passendes Gemini-Modell erreichbar.'
            : 'No matching Gemini model reachable.'),
        lastStatus,
        options.language
      ),
      lastStatus
    );
  }
}

export const defaultAiProvider: AiVisionProvider = new GeminiVisionProvider();
