/**
 * AI Assistant Service Layer for Aqua Vitaeum
 *
 * Provides spirit identification, metadata extraction (ABV, distillery, casks, age),
 * and official distillery tasting notes using Google Gemini Flash models with typed output.
 *
 * Strict 100% BYOK (Bring Your Own Key):
 * - No server proxy and NO build-time NEXT_PUBLIC_GEMINI_API_KEY bundle injection.
 * - Each user supplies their own Gemini API key stored locally on their device.
 */

import {
  SpiritType,
  SpiritColour,
  SpiritGlance,
  SpiritCharacteristic,
  SpiritFinishDuration,
  SpiritFinishCharacter,
  SpiritBarRole,
  FlavorProfile,
  SPIRIT_TYPES,
  SPIRIT_COLOURS,
  SPIRIT_CHARACTERISTICS,
  SPIRIT_GLANCES,
  SPIRIT_FINISH_DURATIONS,
  SPIRIT_FINISH_CHARACTERS,
  SPIRIT_BAR_ROLES,
} from '@/types/spirit.types';
import {
  inferCategoryFromTagName,
  findFlavorDescriptor,
  getAllFlavorDescriptors,
  getEffectiveFlavorTaxonomy,
  resolveSmartCatalogAroma,
} from '@/lib/taxonomy/flavor-taxonomy-service';

export type AiModelPreference = 'detailed' | 'fast';

export const GEMINI_MODEL_PREFERENCE_KEY = 'aqua_gemini_model_preference';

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
    window.dispatchEvent(new Event('aqua_ai_preference_changed'));
  } catch {
    // Ignore storage write errors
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

export const GEMINI_MODEL_CANDIDATES = getModelCandidates('detailed');

export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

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
  language?: 'DE' | 'EN';
  includeTastingNotes?: boolean;
  customKey?: string;
  modelPreference?: AiModelPreference;
}

// ─── Key Management (BYOK - Bring Your Own Key) ────────────────────────────

export const GEMINI_STORAGE_KEY = 'aqua_gemini_api_key';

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
    window.dispatchEvent(new Event('aqua_ai_key_changed'));
  } catch {
    // Ignore storage write errors
  }
}

export function removeStoredAiApiKey(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GEMINI_STORAGE_KEY);
    window.dispatchEvent(new Event('aqua_ai_key_changed'));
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
  return !!getActiveAiApiKey();
}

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

export const AI_REQUEST_TIMEOUT_MS = 30_000;

export function getActiveAiApiKey(customOverride?: string): string | undefined {
  if (customOverride && customOverride.trim().length > 0) {
    return customOverride.trim();
  }
  const stored = getStoredAiApiKey();
  if (stored) {
    return stored;
  }
  // Strict BYOK: never read or bundle NEXT_PUBLIC_GEMINI_API_KEY
  return undefined;
}

// ─── Connection & Validation Test ────────────────────────────────────────────

export async function testAiAssistantConnection(
  customKey?: string,
  lang: 'DE' | 'EN' = 'DE'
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
    const rawText = await executeGeminiContentRequest(
      apiKey,
      {
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Respond with the word "OK" in JSON: {"status": "OK"}' }],
          },
        ],
        generationConfig: {
          response_mime_type: 'application/json',
          temperature: 0.1,
        },
      },
      lang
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
    return {
      success: false,
      message: msg,
    };
  }
}

// ─── Prompt Engineering ──────────────────────────────────────────────────────

function buildSystemPrompt(language: 'DE' | 'EN' = 'DE', includeTastingNotes = true): string {
  const isGerman = language === 'DE';
  const langInstruction = isGerman
    ? 'WICHTIG ZUR SPRACHE: Gib alle Notizen (Nase, Geschmack, Abgang, Servierempfehlung), Cask-Finish-Beschreibungen und Aroma-Tags (suggestedNoseTags, suggestedTasteTags, noseTagIntensities, tasteTagIntensities) AUSSCHLIESSLICH auf DEUTSCH in eleganter Sommelier-Fachsprache für Spirituosen-Liebhaber an.'
    : 'LANGUAGE DIRECTIVE: Provide all notes (nose, palate, finish, serving notes), cask finish descriptions, and flavor tags (suggestedNoseTags, suggestedTasteTags, noseTagIntensities, tasteTagIntensities) in elegant, sommelier-grade English.';

  const exampleJson = isGerman
    ? `{
  "name": "Ardbeg Uigeadail",
  "distillery": "Ardbeg",
  "bottler": "",
  "region": "Islay, Schottland",
  "spiritType": "Single Malt Scotch",
  "abv": 54.2,
  "age": null,
  "volumeMl": 700,
  "caskNo": "",
  "caskFinish": "Oloroso Sherry Fass-Finish",
  "caskTypes": ["Ex-Bourbon", "Oloroso Sherry Butts"],
  "characteristics": ["Cask Strength", "Non-Chill Filtered", "Peated"],
  "colour": "Deep Gold",
  "glance": ["Oily", "Viscous"],
  "noseNotes": "Kräftiger Torfrauch mit dunklen Rosinen, altem Sattelleder und frisch geröstetem Espresso. Dahinter entfalten sich warme Vanille, gesalzenes Karamell und feine maritime Gischt.",
  "tasteNotes": "Öliger, kraftvoller Antritt mit süßen Oloroso-Sherrynoten, die sich in intensivem Lagerfeuerrauch, winterlichen Gewürzen und dunkler Schokolade ausbreiten. Am Gaumen verbinden sich würzige Eiche, schwarzer Pfeffer und geröstete Walnuss.",
  "finishNotes": "Langanhaltend, tief wärmend und vielschichtig torfig mit anhaltender Zartbitterschokolade, feiner Meersalznote und trockener Eichenwürze im Nachklang.",
  "finishDuration": "Very Long",
  "finishCharacter": ["Warming", "Peated", "Smoky", "Spicy"],
  "servingNotes": "Pur bei Raumtemperatur im Nosing-Glas genießen; wenige Tropfen stilles Quellwasser öffnen die fruchtigen Sherry- und Karamellnoten.",
  "barRole": ["Showcase Bottle", "Buy Again"],
  "suggestedNoseTags": ["Torf", "Rosine", "Leder", "Espresso", "Vanille", "Salz"],
  "suggestedTasteTags": ["Sherry", "Rauch", "Schokolade", "Eiche", "Pfeffer", "Walnuss"],
  "suggestedNoseTagDimensions": {
    "Torf": "peaty",
    "Rosine": "winey",
    "Leder": "feinty",
    "Espresso": "chocolate",
    "Vanille": "cereal",
    "Salz": "sulphury"
  },
  "suggestedTasteTagDimensions": {
    "Sherry": "winey",
    "Rauch": "peaty",
    "Schokolade": "chocolate",
    "Eiche": "woody",
    "Pfeffer": "spicy",
    "Walnuss": "nutty"
  },
  "noseTagIntensities": {
    "Torf": 9,
    "Rosine": 8,
    "Leder": 6,
    "Espresso": 6,
    "Vanille": 5,
    "Salz": 5
  },
  "tasteTagIntensities": {
    "Sherry": 8,
    "Rauch": 9,
    "Schokolade": 7,
    "Eiche": 7,
    "Pfeffer": 6,
    "Walnuss": 5
  },
  "noseProfile": {
    "fruity": 4,
    "floral": 1,
    "spicy": 6,
    "cereal": 2,
    "peaty": 9,
    "sulphury": 0,
    "feinty": 2,
    "nutty": 4,
    "woody": 7,
    "winey": 6,
    "chocolate": 5
  },
  "tasteProfile": {
    "fruity": 5,
    "floral": 1,
    "spicy": 7,
    "cereal": 2,
    "peaty": 10,
    "sulphury": 0,
    "feinty": 2,
    "nutty": 5,
    "woody": 7,
    "winey": 7,
    "chocolate": 6
  },
  "confidence": 0.95
}`
    : `{
  "name": "Ardbeg Uigeadail",
  "distillery": "Ardbeg",
  "bottler": "",
  "region": "Islay, Scotland",
  "spiritType": "Single Malt Scotch",
  "abv": 54.2,
  "age": null,
  "volumeMl": 700,
  "caskNo": "",
  "caskFinish": "Oloroso Sherry Finish",
  "caskTypes": ["Ex-Bourbon", "Oloroso Sherry Butts"],
  "characteristics": ["Cask Strength", "Non-Chill Filtered", "Peated"],
  "colour": "Deep Gold",
  "glance": ["Oily", "Viscous"],
  "noseNotes": "Rich peat smoke with dark raisins, worn saddle leather and freshly roasted espresso. Underneath, warm vanilla, salted caramel and subtle sea spray unfold.",
  "tasteNotes": "Oily, full-bodied entry with sweet Oloroso sherry exploding into campfire smoke, winter baking spices and dark chocolate. Toasted oak, cracked black pepper and roasted walnut build across the mid-palate.",
  "finishNotes": "Very long, deeply warming and complex with lingering dark chocolate, maritime brine and dry oak spice.",
  "finishDuration": "Very Long",
  "finishCharacter": ["Warming", "Peated", "Smoky", "Spicy"],
  "servingNotes": "Enjoy neat at room temperature in a nosing glass; add a few drops of spring water to open the sherry and caramel layers.",
  "barRole": ["Showcase Bottle", "Buy Again"],
  "suggestedNoseTags": ["Peat", "Raisin", "Leather", "Espresso", "Vanilla", "Salt"],
  "suggestedTasteTags": ["Sherry", "Smoke", "Chocolate", "Oak", "Pepper", "Walnut"],
  "suggestedNoseTagDimensions": {
    "Peat": "peaty",
    "Raisin": "winey",
    "Leather": "feinty",
    "Espresso": "chocolate",
    "Vanilla": "cereal",
    "Salt": "sulphury"
  },
  "suggestedTasteTagDimensions": {
    "Sherry": "winey",
    "Smoke": "peaty",
    "Chocolate": "chocolate",
    "Oak": "woody",
    "Pepper": "spicy",
    "Walnut": "nutty"
  },
  "noseTagIntensities": {
    "Peat": 9,
    "Raisin": 8,
    "Leather": 6,
    "Espresso": 6,
    "Vanilla": 5,
    "Salt": 5
  },
  "tasteTagIntensities": {
    "Sherry": 8,
    "Smoke": 9,
    "Chocolate": 7,
    "Oak": 7,
    "Pepper": 6,
    "Walnut": 5
  },
  "noseProfile": {
    "fruity": 4,
    "floral": 1,
    "spicy": 6,
    "cereal": 2,
    "peaty": 9,
    "sulphury": 0,
    "feinty": 2,
    "nutty": 4,
    "woody": 7,
    "winey": 6,
    "chocolate": 5
  },
  "tasteProfile": {
    "fruity": 5,
    "floral": 1,
    "spicy": 7,
    "cereal": 2,
    "peaty": 10,
    "sulphury": 0,
    "feinty": 2,
    "nutty": 5,
    "woody": 7,
    "winey": 7,
    "chocolate": 6
  },
  "confidence": 0.95
}`;

  const activeCategoriesList = getEffectiveFlavorTaxonomy()
    .map((c) => `${c.emoji} ${isGerman ? c.name.DE || c.name.EN : c.name.EN || c.name.DE} (${c.radarDimension})`)
    .join(', ');

  const catalogNames = Array.from(
    new Set(
      getAllFlavorDescriptors()
        .map((d) => (isGerman ? d.name.DE || d.name.EN : d.name.EN || d.name.DE))
        .filter(Boolean)
    )
  ).join(', ');

  return `You are the master blender and spirit archivist for Aqua Vitaeum, a fine spirits journal.
Your task is to analyze a spirit (from a photo of the bottle/label, or from a name/barcode text) and extract factual specifications and official distillery tasting notes.

${langInstruction}

- "AROMA CATALOG MATCHING DIRECTIVE": The user's Aroma Catalog currently has these active main categories: [${activeCategoriesList}] and these canonical aromas: [${catalogNames}]. When generating "suggestedNoseTags" and "suggestedTasteTags", ALWAYS check if a detected flavor is a plural, adjective variant, or synonym of an existing catalog aroma (e.g., if you detect "Dunkle Rosinen" or "Süße Rosinen" and "Rosine" is in the catalog, output "Rosine"; if you detect "Grüne Äpfel" and "Grüner Apfel" is in the catalog, output "Grüner Apfel"; if you detect "Kräftiger Torfrauch" and "Torfrauch" is in the catalog, output "Torfrauch"). Only output a new aroma name if the flavor genuinely does not exist in the catalog yet.

Rules for field mapping:
- "ANTI-HALLUCINATION & BARCODE RULE": If the user query is a numerical barcode (EAN/UPC) or an unknown bottling that you cannot identify with high factual certainty, DO NOT GUESS, GUESSWORK, OR HALLUCINATE A RANDOM DISTILLERY (e.g. do not invent Lagavulin, Ardbeg, Macallan). Return {"notFound": true, "name": "NOT_FOUND"}.
- "name": Clean expression name of the bottling (e.g. "10 Year Old", "Corryvreckan", "Rare Cask Batch 01", "Port Charlotte 10"). Do NOT duplicate the distillery name in "name" if it stands alone.
- "distillery" (Brennerei): The physical distillery where the spirit was distilled (e.g. "Ardbeg", "Caol Ila", "Macallan", "Springbank", "Midleton", "Foursquare", "Hampden Estate", "Buffalo Trace", "MGP Indiana"). For blended spirits or gins without a single distillery, use the founding producer/brand house.
- "bottler" (Abfüller): The Independent Bottler (IB) or releasing merchant if different from the distillery (e.g. "Signatory Vintage", "Gordon & MacPhail", "Cadenhead's", "Douglas Laing", "Hunter Laing", "Elixir Distillers", "That Boutique-y", "Samaroli", "Velier", "Compagnie des Indes", "Adelphi", "SMWS", "Berry Bros. & Rudd", "Murray McDavid", "Whiskybase"). If it is an Original Bottling (OB) from the distillery itself (e.g. standard Ardbeg 10, Glenfiddich 12, Macallan 18), leave "bottler" empty: "".
- "region" (Region): Provenance region and country (e.g. "Islay, Scotland", "Speyside, Scotland", "Highlands, Scotland", "Campbeltown, Scotland", "Lowlands, Scotland", "County Cork, Ireland", "Kentucky, USA", "Yamanashi, Japan", "Martinique", "Barbados").
- "spiritType" MUST match one of the standard categories if applicable: ${JSON.stringify(SPIRIT_TYPES)}.
- "abv": Alcohol by volume as a number (e.g. 43.0, 45.8, 57.1). Look for "% vol", "% ABV", or US Proof (divide US proof by 2).
- "age": Stated maturation age in full years as an integer if specified on label (e.g. 10, 12, 18, 25). If No Age Statement (NAS), set to null.
- "volumeMl": Bottle volume in ml as an integer (e.g. 700, 750, 500, 1000, 50). Extract from label or bottle text (e.g. "70cl" or "700ml" -> 700, "750ml" or "75cl" -> 750, "0.7L" -> 700, "1L" -> 1000, "5cl" -> 50). Default to 700 for European bottlings or 750 for US bottlings if unspecified.
- "caskNo" (Fass-Nr.): Specific Cask, Barrel, or Batch number if stated on label/release. Look for keywords: "Cask #", "Cask No.", "Fass-Nr.", "Barrel #", "Barrel No.", "Batch #", "Batch No.", "Batch", "Small Batch", "Lot #", "Charge" (e.g. "#4281", "Cask #1024", "Batch 12", "Batch 014", or leave empty "" if general release). DO NOT put wood types or sensory tasting notes here.
- "caskFinish" (Cask Finish): The cask finishing and wood maturation type. Look for keywords: "Finish", "Cask Finish", "Finished in", "Wood Finish", "Double Matured", "Triple Cask", "Secondary Maturation in", "Matured in". Examples: "Oloroso Sherry Finish", "Port Wood Finish", "Pedro Ximénez (PX) Finish", "Madeira Cask Finish", "Rum Cask Finish", "Sauternes Finish", "Virgin Oak Finish", "Ex-Bourbon & Quarter Cask", "First Fill Oloroso Sherry Butt". This is the WOOD MATURATION specification, NOT sensory tasting notes.
- "caskTypes": Array of wood types used in maturation (e.g. ["Ex-Bourbon", "Oloroso Sherry Butts"]).
- "colour" SHOULD match one of the 21 classic sommelier shades: ${JSON.stringify(SPIRIT_COLOURS)}. Default to realistic whisky colors like "Amber", "Deep Gold", "Chestnut", "Russet".
- "characteristics" CAN include values from: ${JSON.stringify(SPIRIT_CHARACTERISTICS)}. Match keywords from label: "Cask Strength" / "Barrel Proof" / "Fassstärke" -> "Cask Strength"; "Natural Colour" / "No Added Colouring" / "Ohne Farbstoff" -> "Natural Colour"; "Non-Chill Filtered" / "Un-chillfiltered" / "Nicht kühlgefiltert" -> "Non-Chill Filtered"; "Single Cask" / "Single Barrel" / "Einzelfass" -> "Single Cask"; "Small Batch" -> "Small Batch"; "Peated" / "Torfrauch" -> "Peated"; "Heavily Peated" -> "Heavily Peated"; "Lightly Peated" -> "Lightly Peated"; "Unpeated" -> "Unpeated"; "First Fill" -> "First Fill"; "Virgin Oak" -> "Virgin Oak"; "Triple Distilled" -> "Triple Distilled"; "Bottled in Bond" -> "Bottled in Bond"; "Single Estate" -> "Single Estate".
- "glance": Mouthfeel/texture from: ${JSON.stringify(SPIRIT_GLANCES)}.
- "finishDuration" MUST be one of: ${JSON.stringify(SPIRIT_FINISH_DURATIONS)}.
- "finishCharacter" CAN include values from: ${JSON.stringify(SPIRIT_FINISH_CHARACTERS)}.
- "barRole" CAN include values from: ${JSON.stringify(SPIRIT_BAR_ROLES)}.
- "suggestedNoseTags": 5-8 DISTINCT, non-overlapping aroma descriptors${isGerman ? ' auf Deutsch (z. B. "Torf", "Vanille", "Feige", "Jod", "Apfel", "Karamell")' : ' (e.g. "Peat", "Vanilla", "Fig", "Iodine", "Apple", "Caramel")'}. Do NOT output synonyms or variants of the same aroma (e.g. do not list both "Torf" and "Torfrauch" in the same list) — cover the full layered breadth of the nose across multiple aroma families!
- "suggestedTasteTags": 5-8 DISTINCT, non-overlapping palate descriptors${isGerman ? ' auf Deutsch (z. B. "Sherry", "Karamell", "Schokolade", "Eiche", "Pfeffer", "Walnuss")' : ' (e.g. "Sherry", "Caramel", "Chocolate", "Oak", "Pepper", "Walnut")'}. Cover primary, mid-palate, and finish-bridge flavors without duplicating synonyms!
- "suggestedNoseTagDimensions": Object mapping EVERY suggested nose tag to its canonical SWRI flavor dimension ("fruity" | "floral" | "spicy" | "cereal" | "peaty" | "sulphury" | "feinty" | "woody" | "winey" | "nutty" | "chocolate").
- "suggestedTasteTagDimensions": Object mapping EVERY suggested taste tag to its canonical SWRI flavor dimension ("fruity" | "floral" | "spicy" | "cereal" | "peaty" | "sulphury" | "feinty" | "woody" | "winey" | "nutty" | "chocolate").
- "noseTagIntensities": Object mapping EVERY suggested nose tag to its nuanced perceived sensory intensity (integer 1 to 10 — differentiate dominant notes 8-10, supporting notes 5-7, subtle nuances 2-4).
- "tasteTagIntensities": Object mapping EVERY suggested taste tag to its nuanced perceived sensory intensity (integer 1 to 10 — differentiate dominant notes 8-10, supporting notes 5-7, subtle nuances 2-4).
- "noseProfile": Complete, nuanced 11-dimension SWRI sensory profile for nose (integers 0 to 10 for all 11 axes: fruity, floral, spicy, cereal, peaty, sulphury, feinty, nutty, woody, winey, chocolate).
- "tasteProfile": Complete, nuanced 11-dimension SWRI sensory profile for taste/palate (integers 0 to 10 for all 11 axes: fruity, floral, spicy, cereal, peaty, sulphury, feinty, nutty, woody, winey, chocolate).

${
  includeTastingNotes
    ? isGerman
      ? 'Gib detaillierte, vielschichtige und authentische Brennerei-Verkostungsnotizen (jeweils 2-3 ausformulierte Sätze) für noseNotes, tasteNotes und finishNotes (den geschmacklichen Nachklang) auf Deutsch an. Liefere stets 5-8 klar unterscheidbare Aromen jeweils für Nase und Geschmack, realistisch abgestufte Intensitätswerte (1-10) für jeden einzelnen Tag sowie ein differenziertes 11-Achsen-Profil (noseProfile, tasteProfile), Mundgefühl (glance) und Abgangscharakter (finishCharacter).'
      : 'Provide detailed, layered, and authentic official distillery tasting notes (2-3 rich sentences each) for noseNotes, tasteNotes, and finishNotes (the sensory finish on palate). Always supply 5-8 distinct aromas each for nose and palate, realistically graduated intensities (1-10) for every tag, plus a nuanced 11-axis profile (noseProfile, tasteProfile), mouthfeel (glance), and finish character (finishCharacter).'
    : isGerman
      ? 'Lasse noseNotes, tasteNotes, finishNotes, suggestedNoseTags, suggestedTasteTags, Tag-Intensitäten und Profile leer oder prägnant und konzentriere dich primär auf die sachlichen Metadaten.'
      : 'Leave noseNotes, tasteNotes, finishNotes, suggestedNoseTags, suggestedTasteTags, tag intensities, and profiles empty or concise, focusing primarily on factual metadata.'
}

Return ONLY valid JSON matching this schema:
${exampleJson}`;
}

// ─── Sanitizer & Validator ──────────────────────────────────────────────────

function sanitizeAnalysisResult(raw: Record<string, unknown>): SpiritAnalysisResult {
  if (
    raw.notFound === true ||
    raw.name === 'NOT_FOUND' ||
    raw.name === 'Unknown Spirit' ||
    !raw.name ||
    typeof raw.name !== 'string' ||
    raw.name.trim().length === 0
  ) {
    throw new Error('NOT_FOUND');
  }

  const name = raw.name.trim();
  const distillery = typeof raw.distillery === 'string' ? raw.distillery.trim() : '';
  const bottler = typeof raw.bottler === 'string' && raw.bottler.trim().length > 0 ? raw.bottler.trim() : undefined;
  const region = typeof raw.region === 'string' ? raw.region.trim() : '';
  const spiritType =
    typeof raw.spiritType === 'string' && raw.spiritType.trim()
      ? (raw.spiritType.trim() as SpiritType)
      : 'Single Malt Scotch';

  let abv = 40.0;
  if (typeof raw.abv === 'number' && !isNaN(raw.abv) && raw.abv > 0 && raw.abv <= 100) {
    abv = Math.round(raw.abv * 10) / 10;
  } else if (typeof raw.abv === 'string') {
    const parsed = parseFloat(raw.abv.replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed) && parsed > 0 && parsed <= 100) {
      abv = Math.round(parsed * 10) / 10;
    }
  }

  let age: number | undefined = undefined;
  if (typeof raw.age === 'number' && raw.age > 0 && raw.age < 150) {
    age = Math.round(raw.age);
  }

  let volumeMl = 700;
  if (typeof raw.volumeMl === 'number' && !isNaN(raw.volumeMl) && raw.volumeMl > 0 && raw.volumeMl <= 5000) {
    volumeMl = Math.round(raw.volumeMl);
  } else if (typeof raw.volumeMl === 'string') {
    const str = raw.volumeMl.toLowerCase().trim();
    if (str.includes('cl')) {
      const clVal = parseFloat(str.replace(/[^0-9.]/g, ''));
      if (!isNaN(clVal) && clVal > 0) volumeMl = Math.round(clVal * 10);
    } else if (str.includes('l') && !str.includes('ml')) {
      const lVal = parseFloat(str.replace(/[^0-9.]/g, ''));
      if (!isNaN(lVal) && lVal > 0) volumeMl = Math.round(lVal * 1000);
    } else {
      const mlVal = parseFloat(str.replace(/[^0-9.]/g, ''));
      if (!isNaN(mlVal) && mlVal > 0) volumeMl = Math.round(mlVal);
    }
  }

  const caskNo =
    typeof raw.caskNo === 'string' && raw.caskNo.trim().length > 0
      ? raw.caskNo.trim()
      : undefined;

  const caskTypes = Array.isArray(raw.caskTypes)
    ? raw.caskTypes.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : undefined;

  let caskFinish: string | undefined = undefined;
  if (typeof raw.caskFinish === 'string' && raw.caskFinish.trim().length > 0) {
    caskFinish = raw.caskFinish.trim();
  } else if (caskTypes && caskTypes.length > 0) {
    caskFinish = caskTypes.join(', ');
  }

  const characteristics = Array.isArray(raw.characteristics)
    ? raw.characteristics.filter((c): c is SpiritCharacteristic => typeof c === 'string' && c.trim().length > 0)
    : undefined;

  const colour =
    typeof raw.colour === 'string' && (SPIRIT_COLOURS as readonly string[]).includes(raw.colour)
      ? (raw.colour as SpiritColour)
      : 'Amber';

  const glance = Array.isArray(raw.glance)
    ? raw.glance.filter((g): g is SpiritGlance => typeof g === 'string' && g.trim().length > 0)
    : undefined;

  const finishDuration =
    typeof raw.finishDuration === 'string' &&
    SPIRIT_FINISH_DURATIONS.includes(raw.finishDuration as SpiritFinishDuration)
      ? (raw.finishDuration as SpiritFinishDuration)
      : 'Medium';

  const finishCharacter = Array.isArray(raw.finishCharacter)
    ? raw.finishCharacter.filter(
        (f): f is SpiritFinishCharacter => typeof f === 'string' && f.trim().length > 0
      )
    : undefined;

  const barRole = Array.isArray(raw.barRole)
    ? raw.barRole.filter((b): b is SpiritBarRole => typeof b === 'string' && b.trim().length > 0)
    : undefined;

  const rawNoseTags = Array.isArray(raw.suggestedNoseTags)
    ? raw.suggestedNoseTags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];

  const rawTasteTags = Array.isArray(raw.suggestedTasteTags)
    ? raw.suggestedTasteTags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];

  // Smart-match each AI-suggested tag against the existing Aroma Catalog
  const resolveTagName = (rawTag: string): string => {
    const trimmed = rawTag.trim();
    // If the tag already matches a catalog descriptor directly (exact name or recognized alias), preserve it as-is
    if (findFlavorDescriptor(trimmed)) {
      return trimmed;
    }
    const res = resolveSmartCatalogAroma(trimmed);
    if (!res.isNew && res.matchedDescriptor) {
      const d = res.matchedDescriptor;
      const lower = trimmed.toLowerCase();
      // Preserve English if the input was closer to the English name/alias, else German
      const isEnglishInput =
        lower === d.name.EN.toLowerCase() ||
        lower.includes(d.name.EN.toLowerCase()) ||
        d.name.EN.toLowerCase().includes(lower.replace(/s$/, ''));
      return isEnglishInput ? d.name.EN : d.name.DE || d.name.EN;
    }
    return trimmed;
  };

  const noseAliasToCanonical = new Map<string, string>();
  const suggestedNoseTags = Array.from(
    new Set(
      rawNoseTags.map((t) => {
        const canonical = resolveTagName(t);
        noseAliasToCanonical.set(t.trim(), canonical);
        return canonical;
      })
    )
  );

  const tasteAliasToCanonical = new Map<string, string>();
  const suggestedTasteTags = Array.from(
    new Set(
      rawTasteTags.map((t) => {
        const canonical = resolveTagName(t);
        tasteAliasToCanonical.set(t.trim(), canonical);
        return canonical;
      })
    )
  );

  const sanitizeIntensities = (
    obj: unknown,
    aliasMap: Map<string, string>
  ): Record<string, number> => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const result: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim().length > 0) {
        const num = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
        if (!isNaN(num)) {
          const canonicalKey = aliasMap.get(k.trim()) || resolveTagName(k.trim());
          result[canonicalKey] = Math.max(1, Math.min(10, Math.round(num)));
        }
      }
    }
    return result;
  };

  const sanitizeFlavorProfile = (obj: unknown): Partial<FlavorProfile> | undefined => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
    const profile: Partial<FlavorProfile> = {};
    const keys: (keyof FlavorProfile)[] = [
      'fruity', 'floral', 'spicy', 'cereal', 'peaty', 'sulphury', 'feinty', 'nutty', 'woody', 'winey', 'chocolate'
    ];
    for (const key of keys) {
      const val = (obj as Record<string, unknown>)[key];
      const num = typeof val === 'number' ? val : typeof val === 'string' ? parseFloat(val) : NaN;
      if (!isNaN(num)) {
        profile[key] = Math.max(0, Math.min(10, Math.round(num)));
      }
    }
    return Object.keys(profile).length > 0 ? profile : undefined;
  };

  const noseTagIntensities = sanitizeIntensities(raw.noseTagIntensities, noseAliasToCanonical);
  const tasteTagIntensities = sanitizeIntensities(raw.tasteTagIntensities, tasteAliasToCanonical);
  const noseProfile = sanitizeFlavorProfile(raw.noseProfile);
  const tasteProfile = sanitizeFlavorProfile(raw.tasteProfile);

  const sanitizeTagDimensions = (
    obj: unknown,
    tags: string[],
    aliasMap: Map<string, string>
  ): Record<string, keyof FlavorProfile> | undefined => {
    const result: Record<string, keyof FlavorProfile> = {};
    const rawObj = obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>) : {};
    const normalizedRawObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawObj)) {
      normalizedRawObj[aliasMap.get(k.trim()) || resolveTagName(k.trim())] = v;
    }
    const VALID_DIMENSIONS = new Set<keyof FlavorProfile>([
      'fruity', 'floral', 'spicy', 'cereal', 'peaty', 'sulphury', 'feinty', 'woody', 'winey', 'nutty', 'chocolate'
    ]);

    for (const tag of tags) {
      const rawDim = normalizedRawObj[tag];
      if (typeof rawDim === 'string' && VALID_DIMENSIONS.has(rawDim.toLowerCase().trim() as keyof FlavorProfile)) {
        result[tag] = rawDim.toLowerCase().trim() as keyof FlavorProfile;
      } else {
        const res = resolveSmartCatalogAroma(tag);
        if (!res.isNew && res.matchedDescriptor) {
          result[tag] = res.matchedDescriptor.radarDimension;
        } else {
          const inferredCat = inferCategoryFromTagName(tag);
          if (inferredCat) {
            result[tag] = inferredCat.radarDimension;
          }
        }
      }
    }

    return Object.keys(result).length > 0 ? result : undefined;
  };

  const suggestedNoseTagDimensions = sanitizeTagDimensions(
    raw.suggestedNoseTagDimensions,
    suggestedNoseTags,
    noseAliasToCanonical
  );
  const suggestedTasteTagDimensions = sanitizeTagDimensions(
    raw.suggestedTasteTagDimensions,
    suggestedTasteTags,
    tasteAliasToCanonical
  );

  let finishNotes: string | undefined = undefined;
  if (typeof raw.finishNotes === 'string' && raw.finishNotes.trim().length > 0) {
    finishNotes = raw.finishNotes.trim();
  } else if (typeof raw.finish === 'string' && raw.finish.trim().length > 15) {
    finishNotes = raw.finish.trim();
  }

  return {
    name,
    distillery,
    bottler,
    region,
    spiritType,
    abv,
    age,
    volumeMl,
    caskNo,
    caskFinish,
    caskTypes,
    characteristics,
    colour,
    glance,
    noseNotes: typeof raw.noseNotes === 'string' ? raw.noseNotes.trim() : undefined,
    tasteNotes: typeof raw.tasteNotes === 'string' ? raw.tasteNotes.trim() : undefined,
    finishNotes,
    finish: finishNotes || (typeof raw.finish === 'string' ? raw.finish.trim() : undefined),
    finishDuration,
    finishCharacter,
    servingNotes: typeof raw.servingNotes === 'string' ? raw.servingNotes.trim() : undefined,
    barRole,
    suggestedNoseTags,
    suggestedTasteTags,
    suggestedNoseTagDimensions,
    suggestedTasteTagDimensions,
    noseTagIntensities: Object.keys(noseTagIntensities).length > 0 ? noseTagIntensities : undefined,
    tasteTagIntensities: Object.keys(tasteTagIntensities).length > 0 ? tasteTagIntensities : undefined,
    noseProfile,
    tasteProfile,
    confidence: typeof raw.confidence === 'number' ? raw.confidence : 0.9,
  };
}

// ─── Multi-Model Resilient Request Dispatcher & Localized Error Mapper ──────

export function formatLocalizedAiError(
  rawMsg: string,
  status: number | undefined,
  language: 'DE' | 'EN' = 'DE'
): string {
  const msg = (rawMsg || '').trim();

  // 1. High Demand / Overloaded / 503 Unavailable
  if (
    status === 503 ||
    status === 502 ||
    status === 504 ||
    /high demand|overloaded|service unavailable|temporarily unavailable|spikes in demand|try again later|backend error/i.test(
      msg
    )
  ) {
    return language === 'DE'
      ? 'Der KI-Dienst ist momentan stark ausgelastet. Bitte versuche es in wenigen Sekunden erneut.'
      : 'The AI service is currently experiencing high demand. Please try again in a few seconds.';
  }

  // 2. Rate Limit / Quota / 429 Resource Exhausted
  if (
    status === 429 ||
    /quota|rate limit|resource_exhausted|too many requests|kontingent/i.test(msg)
  ) {
    return language === 'DE'
      ? 'API-Kontingent erreicht (Rate Limit). Bitte warte kurz oder versuche es später erneut.'
      : 'API rate limit reached. Please wait a moment or try again later.';
  }

  // 3. Invalid API Key / 401 / 403 Permission Denied / 400 API_KEY_INVALID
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

  // 4. Timeout / Abort
  if (/aborted|timeout/i.test(msg)) {
    return language === 'DE'
      ? 'Zeitüberschreitung bei der KI-Anfrage. Bitte versuche es erneut.'
      : 'The AI request timed out. Please try again.';
  }

  // 5. Network / Offline / Fetch errors
  if (/failed to fetch|networkerror|network offline|load failed|fetch failed|err_internet_disconnected/i.test(msg)) {
    return language === 'DE'
      ? 'Keine Verbindung zum KI-Dienst möglich. Bitte prüfe deine Internetverbindung und versuche es erneut.'
      : 'Could not connect to the AI service (Network offline). Please check your internet connection and try again.';
  }

  // 6. Model not found / unsupported
  if (status === 404 || /not found|no longer available|is not supported/i.test(msg)) {
    return language === 'DE'
      ? 'Das KI-Modell ist vorübergehend nicht erreichbar. Bitte versuche es in Kürze erneut.'
      : 'The AI model is temporarily unavailable. Please try again shortly.';
  }

  // Fallback: strip duplicate prefixes and return clean localized message
  const cleanMsg = msg
    .replace(/^(Analyse fehlgeschlagen:\s*|KI-Analyse fehlgeschlagen:\s*|Analysis failed:\s*|AI analysis failed:\s*)+/i, '')
    .trim();

  return language === 'DE'
    ? `Die KI-Analyse konnte momentan nicht abgeschlossen werden${cleanMsg ? ` (${cleanMsg})` : '.'}`
    : `The AI analysis could not be completed at this moment${cleanMsg ? ` (${cleanMsg})` : '.'}`;
}

function classifyHttpErrorKind(status: number, errMsg: string): AiErrorKind {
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
  if (
    status === 404 ||
    /not found|no longer available|is not supported/i.test(errMsg)
  ) {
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

async function executeGeminiContentRequest(
  apiKey: string,
  payload: Record<string, unknown>,
  language: 'DE' | 'EN' = 'DE',
  modelPreference?: AiModelPreference
): Promise<string> {
  const candidates = getModelCandidates(modelPreference);
  let lastError = '';
  let lastStatus: number | undefined = undefined;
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
        // Free-tier quotas are tracked per model family — seamlessly fall back to the next candidate model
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

        // If model version is unavailable or overloaded, seamlessly try the next candidate model
        if (kind === 'not_found' || kind === 'unavailable') {
          continue;
        }

        throw new AiError(
          kind,
          formatLocalizedAiError(errMsg, response.status, language),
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
        throw new AiError('timeout', formatLocalizedAiError('timeout', undefined, language));
      }

      const errMsg = err instanceof Error ? err.message : String(err);
      if (/not found|no longer available|is not supported/i.test(errMsg)) {
        continue;
      }

      throw new AiError('network', formatLocalizedAiError(errMsg, lastStatus, language), lastStatus);
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
    }
  }

  if (hitRateLimit) {
    throw new AiError('rate_limit', formatLocalizedAiError('Rate Limit', 429, language), 429);
  }

  throw new AiError(
    lastKind,
    formatLocalizedAiError(
      lastError ||
        (language === 'DE'
          ? 'Kein passendes Gemini-Modell erreichbar.'
          : 'No matching Gemini model reachable.'),
      lastStatus,
      language
    ),
    lastStatus
  );
}

function parseJsonFromAiResponse(rawText: string): Record<string, unknown> {
  let clean = rawText.trim();
  if (clean.startsWith('```')) {
    clean = clean.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
  }
  return JSON.parse(clean);
}

// ─── Main AI Assistant Analysis Execution ───────────────────────────────────

export async function analyzeSpiritFromText(
  query: string,
  options: SpiritAnalysisOptions = {}
): Promise<SpiritAnalysisResult> {
  const language = options.language || 'DE';
  const includeNotes = options.includeTastingNotes !== false;
  const apiKey = getActiveAiApiKey(options.customKey);

  if (!apiKey) {
    throw new Error(
      language === 'DE'
        ? 'Kein KI-Schlüssel hinterlegt. Bitte trage deinen Google Gemini API-Key im Profil unter „Cask & Spirit Assistent“ ein.'
        : 'No AI key configured. Please enter your Google Gemini API key in Profile under "Cask & Spirit Assistant".'
    );
  }

  const systemPrompt = buildSystemPrompt(language, includeNotes);
  const userPrompt = `Identify and analyze this spirit from the following query/barcode: "${query}". Return the structured JSON.`;

  const rawText = await executeGeminiContentRequest(
    apiKey,
    {
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
        },
      ],
      generationConfig: {
        response_mime_type: 'application/json',
        temperature: 0.3,
      },
    },
    language,
    options.modelPreference
  );

  if (!rawText) {
    throw new Error(
      language === 'DE'
        ? 'Keine Daten von der KI empfangen. Bitte versuche es erneut.'
        : 'No data received from AI. Please try again.'
    );
  }

  try {
    const parsedJson = parseJsonFromAiResponse(rawText);
    return sanitizeAnalysisResult(parsedJson);
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      const isDigitsOnly = /^[0-9]+$/.test(query.trim());
      throw new Error(
        language === 'DE'
          ? isDigitsOnly
            ? `Barcode "${query}" konnte keiner eindeutigen Abfüllung zugeordnet werden. Bitte gib den Namen ein (z. B. "Miltonduff 14") oder lade ein Foto des Etiketts hoch.`
            : `Keine passende Abfüllung zu "${query}" gefunden. Bitte prüfe die Schreibweise oder lade ein Foto des Etiketts hoch.`
          : isDigitsOnly
            ? `Barcode "${query}" could not be matched to an exact bottling. Please enter the name or upload a photo of the label.`
            : `No matching spirit found for "${query}". Please check spelling or upload a photo of the label.`
      );
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      language === 'DE'
        ? `Antwort der KI konnte nicht verarbeitet werden: ${msg}`
        : `Could not parse AI response: ${msg}`
    );
  }
}

export async function analyzeSpiritFromImage(
  imageBase64: string,
  options: SpiritAnalysisOptions = {}
): Promise<SpiritAnalysisResult> {
  const language = options.language || 'DE';
  const includeNotes = options.includeTastingNotes !== false;
  const apiKey = getActiveAiApiKey(options.customKey);

  if (!apiKey) {
    throw new Error(
      language === 'DE'
        ? 'Kein KI-Schlüssel hinterlegt. Bitte trage deinen Google Gemini API-Key im Profil unter „Cask & Spirit Assistent“ ein.'
        : 'No AI key configured. Please enter your Google Gemini API key in Profile under "Cask & Spirit Assistant".'
    );
  }

  // Strip prefix if present (e.g. data:image/jpeg;base64,)
  const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
  const mimeType = imageBase64.startsWith('data:image/png')
    ? 'image/png'
    : imageBase64.startsWith('data:image/webp')
    ? 'image/webp'
    : 'image/jpeg';

  const systemPrompt = buildSystemPrompt(language, includeNotes);
  const userPrompt = `Carefully examine this bottle/label image. Read all text, branding, ABV, age, and cask specifications. Extract and return the structured spirit JSON.`;

  const rawText = await executeGeminiContentRequest(
    apiKey,
    {
      contents: [
        {
          role: 'user',
          parts: [
            { text: `${systemPrompt}\n\n${userPrompt}` },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        response_mime_type: 'application/json',
        temperature: 0.3,
      },
    },
    language,
    options.modelPreference
  );

  if (!rawText) {
    throw new Error(
      language === 'DE'
        ? 'Etikett konnte nicht erkannt werden. Bitte lade ein schärferes Foto hoch.'
        : 'Label could not be identified. Please upload a clearer photo.'
    );
  }

  try {
    const parsedJson = parseJsonFromAiResponse(rawText);
    return sanitizeAnalysisResult(parsedJson);
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      throw new Error(
        language === 'DE'
          ? 'Etikett konnte nicht eindeutig identifiziert werden. Bitte lade ein schärferes Foto hoch.'
          : 'Label could not be identified. Please upload a clearer photo.'
      );
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      language === 'DE'
        ? `Antwort der KI konnte nicht verarbeitet werden: ${msg}`
        : `Could not parse AI response: ${msg}`
    );
  }
}
