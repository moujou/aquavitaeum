import type { Language } from '@/lib/i18n/translations';
import type { AiErrorKind } from '@/services/ai/ai-types';

export function classifyHttpErrorKind(status: number, errMsg: string): AiErrorKind {
  if (
    status === 401 ||
    status === 403 ||
    /api_key_invalid|api key not valid|invalid api key|permission_denied|unauthenticated/i.test(
      errMsg
    )
  ) {
    return 'auth';
  }
  if (status === 429) return 'rate_limit';
  if (status === 400) return 'bad_request';
  if (status === 404 || /not found|no longer available|is not supported/i.test(errMsg)) {
    return 'not_found';
  }
  if (
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /high demand|overloaded|unavailable/i.test(errMsg)
  ) {
    return 'unavailable';
  }
  return 'unknown';
}

export function formatLocalizedAiError(
  rawMsg: string,
  status: number | undefined,
  language: Language = 'DE'
): string {
  const msg = (rawMsg || '').trim();

  if (
    status === 503 ||
    status === 502 ||
    status === 504 ||
    /high demand|overloaded|unavailable|service unavailable|spikes in demand|try again later/i.test(
      msg
    )
  ) {
    return language === 'DE'
      ? 'Der KI-Dienst ist momentan stark ausgelastet. Bitte versuche es in wenigen Sekunden erneut.'
      : 'The AI service is currently experiencing high demand. Please try again in a few seconds.';
  }

  if (
    status === 429 ||
    /quota|rate limit|resource_exhausted|too many requests|kontingent/i.test(msg)
  ) {
    return language === 'DE'
      ? 'API-Kontingent erreicht (Rate Limit). Bitte warte kurz oder versuche es später erneut.'
      : 'API rate limit reached. Please wait a moment or try again later.';
  }

  if (
    status === 401 ||
    status === 403 ||
    /api_key_invalid|api key not valid|invalid api key|permission_denied|unauthenticated/i.test(msg)
  ) {
    return language === 'DE'
      ? 'Ungültiger Google Gemini API-Key. Bitte prüfe deinen Schlüssel in den Profil-Einstellungen.'
      : 'Invalid Google Gemini API Key. Please check your key in the Profile settings.';
  }

  if (status === 400) {
    return language === 'DE'
      ? 'Anfrage konnte vom KI-Dienst nicht verarbeitet werden (z. B. Bild zu groß oder ungültiges Format).'
      : 'The AI service could not process this request (e.g., image too large or invalid format).';
  }

  if (/aborted|timeout/i.test(msg)) {
    return language === 'DE'
      ? 'Zeitüberschreitung bei der KI-Anfrage. Bitte versuche es erneut.'
      : 'The AI request timed out. Please try again.';
  }

  if (
    /failed to fetch|networkerror|network offline|load failed|fetch failed|err_internet_disconnected/i.test(
      msg
    )
  ) {
    return language === 'DE'
      ? 'Keine Verbindung zum KI-Dienst möglich. Bitte prüfe deine Internetverbindung und versuche es erneut.'
      : 'Could not connect to the AI service (Network offline). Please check your internet connection and try again.';
  }

  if (status === 404 || /not found|no longer available|is not supported/i.test(msg)) {
    return language === 'DE'
      ? 'Das KI-Modell ist vorübergehend nicht erreichbar. Bitte versuche es in Kürze erneut.'
      : 'The AI model is temporarily unavailable. Please try again shortly.';
  }

  const cleanMsg = msg
    .replace(
      /^(Analyse fehlgeschlagen:\s*|KI-Analyse fehlgeschlagen:\s*|Analysis failed:\s*|AI analysis failed:\s*)+/i,
      ''
    )
    .trim();

  return language === 'DE'
    ? `Die KI-Analyse konnte momentan nicht abgeschlossen werden${cleanMsg ? ` (${cleanMsg})` : '.'}`
    : `The AI analysis could not be completed at this moment${cleanMsg ? ` (${cleanMsg})` : '.'}`;
}
