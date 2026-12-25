import {
  SPIRIT_BAR_ROLES,
  SPIRIT_CHARACTERISTICS,
  SPIRIT_COLOURS,
  SPIRIT_FINISH_CHARACTERS,
  SPIRIT_FINISH_DURATIONS,
  SPIRIT_GLANCES,
  SPIRIT_TYPES,
} from '@/types/spirit.types';
import type { Language } from '@/lib/i18n/translations';
import {
  getAllFlavorDescriptors,
  getEffectiveFlavorTaxonomy,
} from '@/lib/taxonomy/flavor-taxonomy-service';

const EXAMPLE_JSON_DE = `{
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
  "tasteNotes": "Öliger, kraftvoller Antritt mit süßen Oloroso-Sherrynoten, die sich in intensivem Lagerfeuerrauch, winterlichen Gewürzen und dunkler Schokolade ausbreiten.",
  "finishNotes": "Langanhaltend, tief wärmend und vielschichtig torfig mit anhaltender Zartbitterschokolade, feiner Meersalznote und trockener Eichenwürze im Nachklang.",
  "finishDuration": "Very Long",
  "finishCharacter": ["Warming", "Peated", "Smoky", "Spicy"],
  "servingNotes": "Pur bei Raumtemperatur im Nosing-Glas genießen; wenige Tropfen stilles Quellwasser öffnen die fruchtigen Sherry- und Karamellnoten.",
  "barRole": ["Showcase Bottle", "Buy Again"],
  "suggestedNoseTags": ["Torf", "Rosine", "Leder", "Espresso", "Vanille", "Salz"],
  "suggestedTasteTags": ["Sherry", "Rauch", "Schokolade", "Eiche", "Pfeffer", "Walnuss"],
  "suggestedNoseTagDimensions": {"Torf": "peaty", "Rosine": "winey", "Leder": "feinty", "Espresso": "chocolate", "Vanille": "cereal", "Salz": "sulphury"},
  "suggestedTasteTagDimensions": {"Sherry": "winey", "Rauch": "peaty", "Schokolade": "chocolate", "Eiche": "woody", "Pfeffer": "spicy", "Walnuss": "nutty"},
  "noseTagIntensities": {"Torf": 9, "Rosine": 8, "Leder": 6, "Espresso": 6, "Vanille": 5, "Salz": 5},
  "tasteTagIntensities": {"Sherry": 8, "Rauch": 9, "Schokolade": 7, "Eiche": 7, "Pfeffer": 6, "Walnuss": 5},
  "noseProfile": {"fruity": 4, "floral": 1, "spicy": 6, "cereal": 2, "peaty": 9, "sulphury": 0, "feinty": 2, "nutty": 4, "woody": 7, "winey": 6, "chocolate": 5},
  "tasteProfile": {"fruity": 5, "floral": 1, "spicy": 7, "cereal": 2, "peaty": 10, "sulphury": 0, "feinty": 2, "nutty": 5, "woody": 7, "winey": 7, "chocolate": 6},
  "confidence": 0.95
}`;

const EXAMPLE_JSON_EN = `{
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
  "tasteNotes": "Oily, full-bodied entry with sweet Oloroso sherry exploding into campfire smoke, winter baking spices and dark chocolate.",
  "finishNotes": "Very long, deeply warming and complex with lingering dark chocolate, maritime brine and dry oak spice.",
  "finishDuration": "Very Long",
  "finishCharacter": ["Warming", "Peated", "Smoky", "Spicy"],
  "servingNotes": "Enjoy neat at room temperature in a nosing glass; add a few drops of spring water to open the sherry and caramel layers.",
  "barRole": ["Showcase Bottle", "Buy Again"],
  "suggestedNoseTags": ["Peat", "Raisin", "Leather", "Espresso", "Vanilla", "Salt"],
  "suggestedTasteTags": ["Sherry", "Smoke", "Chocolate", "Oak", "Pepper", "Walnut"],
  "suggestedNoseTagDimensions": {"Peat": "peaty", "Raisin": "winey", "Leather": "feinty", "Espresso": "chocolate", "Vanilla": "cereal", "Salt": "sulphury"},
  "suggestedTasteTagDimensions": {"Sherry": "winey", "Smoke": "peaty", "Chocolate": "chocolate", "Oak": "woody", "Pepper": "spicy", "Walnut": "nutty"},
  "noseTagIntensities": {"Peat": 9, "Raisin": 8, "Leather": 6, "Espresso": 6, "Vanilla": 5, "Salt": 5},
  "tasteTagIntensities": {"Sherry": 8, "Smoke": 9, "Chocolate": 7, "Oak": 7, "Pepper": 6, "Walnut": 5},
  "noseProfile": {"fruity": 4, "floral": 1, "spicy": 6, "cereal": 2, "peaty": 9, "sulphury": 0, "feinty": 2, "nutty": 4, "woody": 7, "winey": 6, "chocolate": 5},
  "tasteProfile": {"fruity": 5, "floral": 1, "spicy": 7, "cereal": 2, "peaty": 10, "sulphury": 0, "feinty": 2, "nutty": 5, "woody": 7, "winey": 7, "chocolate": 6},
  "confidence": 0.95
}`;

export function buildSystemPrompt(language: Language = 'DE', includeTastingNotes = true): string {
  const isGerman = language === 'DE';
  const langInstruction = isGerman
    ? 'WICHTIG ZUR SPRACHE: Gib alle Notizen (Nase, Geschmack, Abgang, Servierempfehlung), Cask-Finish-Beschreibungen und Aroma-Tags (suggestedNoseTags, suggestedTasteTags, noseTagIntensities, tasteTagIntensities) AUSSCHLIESSLICH auf DEUTSCH in eleganter Sommelier-Fachsprache für Spirituosen-Liebhaber an.'
    : 'LANGUAGE DIRECTIVE: Provide all notes (nose, palate, finish, serving notes), cask finish descriptions, and flavor tags (suggestedNoseTags, suggestedTasteTags, noseTagIntensities, tasteTagIntensities) in elegant, sommelier-grade English.';

  const activeCategoriesList = getEffectiveFlavorTaxonomy()
    .map(
      (c) =>
        `${c.emoji} ${isGerman ? c.name.DE || c.name.EN : c.name.EN || c.name.DE} (${c.radarDimension})`
    )
    .join(', ');

  const catalogNames = Array.from(
    new Set(
      getAllFlavorDescriptors()
        .map((d) => (isGerman ? d.name.DE || d.name.EN : d.name.EN || d.name.DE))
        .filter(Boolean)
    )
  ).join(', ');

  const notesDirective = includeTastingNotes
    ? isGerman
      ? 'Gib detaillierte, vielschichtige und authentische Brennerei-Verkostungsnotizen (jeweils 2-3 ausformulierte Sätze) für noseNotes, tasteNotes und finishNotes auf Deutsch an. Liefere stets 5-8 klar unterscheidbare Aromen jeweils für Nase und Geschmack, realistisch abgestufte Intensitätswerte (1-10) sowie ein differenziertes 11-Achsen-Profil.'
      : 'Provide detailed, layered, and authentic official distillery tasting notes (2-3 rich sentences each) for noseNotes, tasteNotes, and finishNotes. Always supply 5-8 distinct aromas each for nose and palate, realistically graduated intensities (1-10) for every tag, plus a nuanced 11-axis profile.'
    : isGerman
      ? 'Lasse noseNotes, tasteNotes, finishNotes, suggestedNoseTags, suggestedTasteTags, Tag-Intensitäten und Profile leer oder prägnant und konzentriere dich primär auf die sachlichen Metadaten.'
      : 'Leave noseNotes, tasteNotes, finishNotes, suggestedNoseTags, suggestedTasteTags, tag intensities, and profiles empty or concise, focusing primarily on factual metadata.';

  return `You are the master blender and spirit archivist for Aqua Vitaeum, a fine spirits journal.
Your task is to analyze a spirit (from a photo of the bottle/label, or from a name/barcode text) and extract factual specifications and official distillery tasting notes.

${langInstruction}

- "AROMA CATALOG MATCHING DIRECTIVE": Active main categories: [${activeCategoriesList}]. Canonical aromas: [${catalogNames}]. Prefer matching plural, adjective variant, or synonym flavors to existing catalog aromas before creating new ones.

Rules for field mapping:
- "ANTI-HALLUCINATION & BARCODE RULE": If the query is an unknown numerical barcode or unidentifiable bottling, DO NOT GUESS OR HALLUCINATE. Return {"notFound": true, "name": "NOT_FOUND"}.
- "name": Clean expression name of the bottling without duplicating distillery when standalone.
- "distillery": Physical distillery where distilled (or founding producer house for blends/gins).
- "bottler": Independent Bottler (IB) if different from distillery; empty "" for Original Bottlings (OB).
- "region": Provenance region and country.
- "spiritType": Prefer standard categories: ${JSON.stringify(SPIRIT_TYPES)}.
- "abv": Number (0-100; divide US Proof by 2).
- "age": Integer years if stated, otherwise null.
- "volumeMl": Integer ml (e.g. 700, 750, 500, 1000, 50).
- "caskNo": Specific Cask/Barrel/Batch number only (not wood types or tasting notes).
- "caskFinish": Wood maturation/finishing specification (not sensory tasting notes).
- "caskTypes": Array of wood types used in maturation.
- "colour": Prefer one of: ${JSON.stringify(SPIRIT_COLOURS)}.
- "characteristics": Values from: ${JSON.stringify(SPIRIT_CHARACTERISTICS)}.
- "glance": Mouthfeel/texture from: ${JSON.stringify(SPIRIT_GLANCES)}.
- "finishDuration": One of: ${JSON.stringify(SPIRIT_FINISH_DURATIONS)}.
- "finishCharacter": Values from: ${JSON.stringify(SPIRIT_FINISH_CHARACTERS)}.
- "barRole": Values from: ${JSON.stringify(SPIRIT_BAR_ROLES)}.
- "suggestedNoseTags" / "suggestedTasteTags": 5-8 distinct non-overlapping aroma descriptors.
- "suggestedNoseTagDimensions" / "suggestedTasteTagDimensions": Map each tag to one of the 11 SWRI axes (fruity, floral, spicy, cereal, peaty, sulphury, feinty, woody, winey, nutty, chocolate).
- "noseTagIntensities" / "tasteTagIntensities": Map each tag to integer 1-10.
- "noseProfile" / "tasteProfile": Complete 11-axis SWRI scores (0-10).

${notesDirective}

Return ONLY valid JSON matching this schema:
${isGerman ? EXAMPLE_JSON_DE : EXAMPLE_JSON_EN}`;
}
