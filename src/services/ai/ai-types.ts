import type {
  FlavorProfile,
  SpiritBarRole,
  SpiritCharacteristic,
  SpiritColour,
  SpiritFinishCharacter,
  SpiritFinishDuration,
  SpiritGlance,
  SpiritType,
} from '@/types/spirit.types';
import type { Language } from '@/lib/i18n/translations';

export type AiModelPreference = 'detailed' | 'fast';

export type AiErrorKind =
  | 'auth'
  | 'rate_limit'
  | 'unavailable'
  | 'not_found'
  | 'bad_request'
  | 'network'
  | 'timeout'
  | 'parse'
  | 'unknown';

export class AiError extends Error {
  public readonly kind: AiErrorKind;
  public readonly status?: number;

  constructor(kind: AiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'AiError';
    this.kind = kind;
    this.status = status;
  }
}

export interface SpiritAnalysisResult {
  name: string;
  distillery: string;
  bottler?: string;
  region?: string;
  spiritType: SpiritType;
  abv: number;
  age?: number;
  volumeMl?: number;
  caskNo?: string;
  caskFinish?: string;
  caskTypes?: string[];
  characteristics?: SpiritCharacteristic[];
  colour?: SpiritColour;
  glance?: SpiritGlance[];
  noseNotes?: string;
  tasteNotes?: string;
  finishNotes?: string;
  finish?: string;
  finishDuration?: SpiritFinishDuration;
  finishCharacter?: SpiritFinishCharacter[];
  servingNotes?: string;
  barRole?: SpiritBarRole[];
  suggestedNoseTags?: string[];
  suggestedTasteTags?: string[];
  suggestedNoseTagDimensions?: Record<string, keyof FlavorProfile>;
  suggestedTasteTagDimensions?: Record<string, keyof FlavorProfile>;
  noseTagIntensities?: Record<string, number>;
  tasteTagIntensities?: Record<string, number>;
  noseProfile?: Partial<FlavorProfile>;
  tasteProfile?: Partial<FlavorProfile>;
  confidence?: number;
}

export interface SpiritAnalysisOptions {
  language?: Language;
  includeTastingNotes?: boolean;
  customKey?: string;
  modelPreference?: AiModelPreference;
}

export interface AiGenerateJsonRequest {
  prompt: string;
  image?: { mimeType: string; base64Data: string };
  temperature?: number;
}

/**
 * Strategy interface decoupling Aqua Vitaeum's tasting analyzer from any specific AI vendor.
 */
export interface AiVisionProvider {
  readonly name: string;
  generateJson(
    apiKey: string,
    request: AiGenerateJsonRequest,
    options: { language: Language; modelPreference?: AiModelPreference }
  ): Promise<string>;
}
