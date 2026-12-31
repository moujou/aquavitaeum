import type { FlavorProfile, StandardFlavorOverride } from '@/types/spirit.types';

export type { StandardFlavorOverride };

export const DEFAULT_CATEGORY_COLOR = '#C59B27';

export const MIN_FLAVOR_CATEGORIES = 3;
export const MAX_FLAVOR_CATEGORIES = 12;

export interface FlavorDescriptor {
  id: string;
  name: { EN: string; DE: string };
  radarDimension: keyof FlavorProfile;
  categoryId?: string;
  color?: string; // Human-instinctive UI color (WCAG compliant)
  emoji?: string;
  description?: string;
  subcategoryId?: string;
  aliases?: string[];
}

export interface FlavorSubcategory {
  id: string;
  name: { EN: string; DE: string };
  descriptors: FlavorDescriptor[];
}

export interface FlavorCategory {
  id: string;
  name: { EN: string; DE: string };
  emoji: string;
  radarDimension: keyof FlavorProfile;
  color?: string;
  subcategories: FlavorSubcategory[];
}

/** Canonical color mapping for SWRI radar dimensions across UI charts & finish diagrams. */
export const RADAR_DIMENSION_COLORS: Record<string, string> = {
  peaty:     '#E65100', // Deep Flame Smoke
  fruity:    '#D81B60', // Berry Crimson
  floral:    '#8E24AA', // Lavender Violet
  spicy:     '#F57C00', // Warm Spice Amber
  cereal:    '#C59B27', // Golden Malt
  woody:     '#6D4C41', // Toasted Oak Wood
  winey:     '#880E4F', // Sherry Burgundy
  chocolate: '#3E2723', // Dark Cocoa
  feinty:    '#00796B', // Teal Waxy
  sulphury:  '#558B2F', // Maritime Mineral Olive
  nutty:     '#795548', // Walnut Brown
};

// ─── SWRI-aligned Scotch Whisky & Fine Spirits Flavour Taxonomy ──────────────
// Based on the Scotch Whisky Research Institute (SWRI) and Master Sommelier aroma wheels.
// Every descriptor has a semantically matched emoji icon.
export const SPIRIT_FLAVOR_TAXONOMY: FlavorCategory[] = [

  // ─── 1. PEAT & SMOKE (Torf & Rauch) ─────────────────────────────────────────
  {
    id: 'torf',
    name: { EN: 'Peat & Smoke', DE: 'Torf & Rauch' },
    emoji: '🔥',
    radarDimension: 'peaty',
    subcategories: [
      {
        id: 'rauchig',
        name: { EN: 'Smoke & Fire', DE: 'Rauch & Feuer' },
        descriptors: [
          { id: 'peat_smoke', name: { EN: 'Peat', DE: 'Torf' }, radarDimension: 'peaty', color: '#655A52', emoji: '🔥', aliases: ['Peat', 'Peat Smoke', 'Torf', 'Torfrauch'] },
          { id: 'verbranntes_holz', name: { EN: 'Smoke', DE: 'Rauch' }, radarDimension: 'peaty', color: '#5C4E43', emoji: '💨', aliases: ['Smoke', 'Wood Smoke', 'Oak Smoke', 'Charred Wood', 'Burnt Wood', 'Rauch', 'Holzrauch', 'Verbranntes Holz'] },
          { id: 'lagerfeuer', name: { EN: 'Campfire', DE: 'Lagerfeuer' }, radarDimension: 'peaty', color: '#7C5438', emoji: '🏕️', aliases: ['Campfire', 'Bonfire', 'Lagerfeuer', 'Lagerfeuerglut'] },
          { id: 'kaminasche', name: { EN: 'Ash', DE: 'Asche' }, radarDimension: 'peaty', color: '#4F565C', emoji: '🌋', aliases: ['Ash', 'Asche', 'Hearth', 'Kaminasche', 'Soot', 'Ruß'] },
          { id: 'grillkohle', name: { EN: 'Charcoal', DE: 'Kohle' }, radarDimension: 'peaty', color: '#42474D', emoji: '🪨', aliases: ['Charcoal', 'Coal', 'Holzkohle', 'Grillkohle', 'Kohle'] },
        ],
      },
      {
        id: 'medizinisch',
        name: { EN: 'Medicinal & Peat', DE: 'Medizinisch & Phenol' },
        descriptors: [
          { id: 'jod', name: { EN: 'Iodine', DE: 'Jod' }, radarDimension: 'peaty', color: '#1C6878', emoji: '🧪', aliases: ['Iodine', 'Jod', 'Medicinal / Iodine', 'Iodine & Phenol', 'Jod & Phenol', 'Medizinisches Jod'] },
          { id: 'medizinisch_note', name: { EN: 'Phenol', DE: 'Phenol' }, radarDimension: 'peaty', color: '#1C6878', emoji: '💊', aliases: ['Phenol', 'Medicinal', 'Medicinal Smoke', 'Medizinischer Rauch', 'Medizinisch'] },
          { id: 'desinfektionsmittel', name: { EN: 'Antiseptic', DE: 'Antiseptikum' }, radarDimension: 'peaty', color: '#1F7385', emoji: '🧴', aliases: ['Antiseptic', 'Desinfektionsmittel', 'Antiseptikum'] },
          { id: 'heftpflaster', name: { EN: 'Bandage', DE: 'Pflaster' }, radarDimension: 'peaty', color: '#1F7385', emoji: '🩹', aliases: ['Bandage', 'Plaster', 'Bandage / Plaster', 'Pflaster', 'Heftpflaster'] },
          { id: 'teer', name: { EN: 'Tar', DE: 'Teer' }, radarDimension: 'peaty', color: '#2D3136', emoji: '🛢️', aliases: ['Tar', 'Teer', 'Coal Tar', 'Kreosot', 'Kohlenteer'] },
        ],
      },
    ],
  },

  // ─── 2. LEATHER, MEATY & FEINTY (Leder, Fleischig & Wachs) ───────────────
  {
    id: 'feinty',
    name: { EN: 'Leather, Meaty & Feinty', DE: 'Leder, Fleischig & Wachs' },
    emoji: '👞',
    radarDimension: 'feinty',
    subcategories: [
      {
        id: 'leder_tabak',
        name: { EN: 'Leather & Tobacco', DE: 'Leder & Tabak' },
        descriptors: [
          { id: 'leather', name: { EN: 'Leather', DE: 'Leder' }, radarDimension: 'feinty', color: '#634026', emoji: '👞', aliases: ['Leather', 'Wet Leather', 'Leder', 'Nasses Leder', 'Sattelleder'] },
          { id: 'pfeifentabak', name: { EN: 'Tobacco', DE: 'Tabak' }, radarDimension: 'feinty', color: '#784D28', emoji: '🍂', aliases: ['Tobacco', 'Pipe Tobacco', 'Tobacco Leaves', 'Tabak', 'Pfeifentabak', 'Tabakblätter'] },
          { id: 'zigarrenkiste', name: { EN: 'Cigar', DE: 'Zigarre' }, radarDimension: 'feinty', color: '#6E4D2C', emoji: '📦', aliases: ['Cigar', 'Cigar Box', 'Zigarre', 'Zigarrenkiste'] },
          { id: 'altes_buch', name: { EN: 'Parchment', DE: 'Pergament' }, radarDimension: 'feinty', color: '#735738', emoji: '📜', aliases: ['Parchment', 'Old Parchment', 'Old Book', 'Library', 'Bibliothek', 'Pergament', 'Altes Pergament'] },
        ],
      },
      {
        id: 'fleischig_herzhaft',
        name: { EN: 'Savory & Meaty', DE: 'Fleischig & Herzhaft' },
        descriptors: [
          { id: 'fleischig', name: { EN: 'Meat', DE: 'Fleisch' }, radarDimension: 'feinty', color: '#823B33', emoji: '🥩', aliases: ['Meat', 'Meaty', 'Gravy', 'Meaty / Gravy', 'Bratensauce', 'Fleisch', 'Fleischig', 'Braten', 'Umami', 'Brühe', 'Rinderbrühe'] },
          { id: 'speck', name: { EN: 'Bacon', DE: 'Speck' }, radarDimension: 'feinty', color: '#8F382E', emoji: '🥓', aliases: ['Bacon', 'Smoked Bacon', 'Smoked Ham', 'Ham', 'Speck', 'Geräucherter Speck', 'Räucherschinken', 'Schinken', 'Bauchspeck'] },
        ],
      },
      {
        id: 'wachsig_fettig',
        name: { EN: 'Waxy & Rich', DE: 'Wachs & Mundgefühl' },
        descriptors: [
          { id: 'bienenwachs', name: { EN: 'Beeswax', DE: 'Bienenwachs' }, radarDimension: 'feinty', color: '#B58D3D', emoji: '🐝', aliases: ['Beeswax', 'Bienenwachs'] },
          { id: 'kerzenwachs', name: { EN: 'Wax', DE: 'Wachs' }, radarDimension: 'feinty', color: '#C29A44', emoji: '🕯️', aliases: ['Wax', 'Candle Wax', 'Paraffin', 'Wachs', 'Kerzenwachs'] },
          { id: 'honigwabe', name: { EN: 'Honeycomb', DE: 'Honigwabe' }, radarDimension: 'feinty', color: '#C49533', emoji: '🍯', aliases: ['Honeycomb', 'Wabe', 'Honigwabe'] },
          { id: 'buttrig_textur', name: { EN: 'Butter', DE: 'Butter' }, radarDimension: 'feinty', color: '#C9A74E', emoji: '🧈', aliases: ['Butter', 'Buttery', 'Buttrig', 'Samtig'] },
          { id: 'olivenoel', name: { EN: 'Olive', DE: 'Olive' }, radarDimension: 'feinty', color: '#7E7D3A', emoji: '🫒', aliases: ['Olive', 'Olive Oil', 'Olivenöl', 'Öl'] },
        ],
      },
    ],
  },

  // ─── 3. MARITIME & MINERAL (Maritim & Mineralisch) ────────────────────────
  {
    id: 'maritim',
    name: { EN: 'Maritime & Mineral', DE: 'Maritim & Mineralisch' },
    emoji: '🌊',
    radarDimension: 'sulphury',
    subcategories: [
      {
        id: 'kueste',
        name: { EN: 'Coast & Sea', DE: 'Küste & Meer' },
        descriptors: [
          { id: 'sea_salt', name: { EN: 'Salt', DE: 'Salz' }, radarDimension: 'sulphury', color: '#2B788B', emoji: '🧂', aliases: ['Salt', 'Sea Salt', 'Salt Crust', 'Sea', 'Sea Spray', 'Sea Breeze', 'Brine', 'Coastal Brine', 'Meersalz', 'Salz', 'Salzkruste', 'Meer', 'Meeresbrise', 'Gischt', 'Sole', 'Salzlake', 'Fleur de Sel', 'Meersalzkristalle'] },
          { id: 'seegras', name: { EN: 'Seaweed', DE: 'Seetang' }, radarDimension: 'sulphury', color: '#246D5E', emoji: '🌿', aliases: ['Seaweed', 'Kelp', 'Algae', 'Seegras', 'Seetang', 'Seetang & Algen', 'Tang', 'Algen', 'Meeresalgen'] },
          { id: 'austernschale', name: { EN: 'Oyster', DE: 'Auster' }, radarDimension: 'sulphury', color: '#3E7D8A', emoji: '🦪', aliases: ['Oyster', 'Oyster Shell', 'Auster', 'Austernschale'] },
        ],
      },
      {
        id: 'mineralisch',
        name: { EN: 'Mineral & Earth', DE: 'Mineralisch & Gestein' },
        descriptors: [
          { id: 'feuerstein', name: { EN: 'Flint', DE: 'Feuerstein' }, radarDimension: 'sulphury', color: '#4A6270', emoji: '🪨', aliases: ['Flint', 'Feuerstein', 'Kiesel', 'Kieselstein'] },
          { id: 'schiefer', name: { EN: 'Slate', DE: 'Schiefer' }, radarDimension: 'sulphury', color: '#3B4D57', emoji: '🪨', aliases: ['Slate', 'Schiefer', 'Gestein'] },
          { id: 'feuchte_erde', name: { EN: 'Earth', DE: 'Erde' }, radarDimension: 'sulphury', color: '#594A3D', emoji: '🌱', aliases: ['Earth', 'Damp Earth', 'Erde', 'Petrichor', 'Feuchte Erde', 'Damp Earth / Petrichor', 'Feuchte Erde / Petrichor'] },
          { id: 'kreide', name: { EN: 'Chalk', DE: 'Kreide' }, radarDimension: 'sulphury', color: '#6E7D85', emoji: '🪨', aliases: ['Chalk', 'Kreide', 'Kalkstein', 'Limestone', 'Chalk & Limestone', 'Kreide & Kalkstein'] },
        ],
      },
    ],
  },

  // ─── 4. HERBAL & GREEN (Kräuter, Laub & Grasig) ───────────────────────────
  {
    id: 'pflanzlich',
    name: { EN: 'Herbal & Green', DE: 'Kräuter, Laub & Grasig' },
    emoji: '🌿',
    radarDimension: 'floral',
    subcategories: [
      {
        id: 'grasig_frisch',
        name: { EN: 'Grass & Meadow', DE: 'Gras & Wiese' },
        descriptors: [
          { id: 'frisches_gras', name: { EN: 'Grass', DE: 'Gras' }, radarDimension: 'floral', color: '#3A8A3E', emoji: '🌱', aliases: ['Grass', 'Fresh Grass', 'Cut Grass', 'Gras', 'Frisches Gras', 'Grasig', 'Kräuter', 'Frisch gemähtes Gras'] },
          { id: 'wiesenheu', name: { EN: 'Hay', DE: 'Heu' }, radarDimension: 'floral', color: '#8C9E38', emoji: '🌾', aliases: ['Hay', 'Heu', 'Wiese', 'Sommerheu'] },
          { id: 'gruener_tee', name: { EN: 'Tea', DE: 'Tee' }, radarDimension: 'floral', color: '#4E8C4A', emoji: '🍵', aliases: ['Tea', 'Green Tea', 'Black Tea', 'Matcha', 'Tee', 'Grüner Tee', 'Schwarztee', 'Sencha'] },
          { id: 'zitronengras', name: { EN: 'Lemongrass', DE: 'Zitronengras' }, radarDimension: 'floral', color: '#7AA336', emoji: '🌿', aliases: ['Lemongrass', 'Zitronengras'] },
          { id: 'blueten_floral', name: { EN: 'Blossom', DE: 'Blüten' }, radarDimension: 'floral', color: '#9E3882', emoji: '🌸', aliases: ['Blossom', 'Blossoms', 'Fresh Blossom', 'Floral', 'Blumig', 'Blüten', 'Floral & Blossoms', 'Blumig & Floral', 'Frühlingsblüten'] },
          { id: 'rose', name: { EN: 'Rose', DE: 'Rose' }, radarDimension: 'floral', color: '#AD2B5E', emoji: '🌹', aliases: ['Rose', 'Rosenwasser', 'Rosenblüten'] },
        ],
      },
      {
        id: 'wald_laub',
        name: { EN: 'Forest & Leaves', DE: 'Wald & Laub' },
        descriptors: [
          { id: 'herbstlaub', name: { EN: 'Leaves', DE: 'Laub' }, radarDimension: 'floral', color: '#8A5D2E', emoji: '🍂', aliases: ['Leaves', 'Autumn Leaves', 'Laub', 'Herbstlaub'] },
          { id: 'waldboden', name: { EN: 'Moss', DE: 'Moos' }, radarDimension: 'floral', color: '#4A5E33', emoji: '🍄', aliases: ['Moss', 'Forest Floor', 'Moos', 'Waldboden', 'Forest Floor & Moss', 'Waldboden & Moos'] },
          { id: 'pilze', name: { EN: 'Mushroom', DE: 'Pilze' }, radarDimension: 'floral', color: '#6E5A48', emoji: '🍄', aliases: ['Mushroom', 'Mushrooms', 'Pilz', 'Pilze', 'Waldpilze'] },
          { id: 'kiefer', name: { EN: 'Pine', DE: 'Kiefer' }, radarDimension: 'floral', color: '#2E5E3A', emoji: '🌲', aliases: ['Pine', 'Pine Needles', 'Kiefer', 'Tannennadeln', 'Fichte'] },
          { id: 'fichtenharz', name: { EN: 'Resin', DE: 'Harz' }, radarDimension: 'floral', color: '#2E5E3A', emoji: '🌲', aliases: ['Resin', 'Pine Resin', 'Harz', 'Fichtenharz', 'Kiefernharz', 'Pine & Resin', 'Kiefernharz & Nadeln'] },
          { id: 'heidekraut', name: { EN: 'Heather', DE: 'Heidekraut' }, radarDimension: 'floral', color: '#824670', emoji: '🪻', aliases: ['Heather', 'Burnt Heather', 'Heidekraut', 'Verbranntes Heidekraut'] },
        ],
      },
      {
        id: 'kraeuter_wuerzig',
        name: { EN: 'Garden Herbs', DE: 'Kräuter & Minze' },
        descriptors: [
          { id: 'minze', name: { EN: 'Mint', DE: 'Minze' }, radarDimension: 'floral', color: '#2B705B', emoji: '🍃', aliases: ['Mint', 'Peppermint', 'Spearmint', 'Minze', 'Pfefferminze', 'Gartenminze', 'Mint & Eucalyptus', 'Minze & Eukalyptus'] },
          { id: 'eukalyptus', name: { EN: 'Eucalyptus', DE: 'Eukalyptus' }, radarDimension: 'floral', color: '#2B705B', emoji: '🍃', aliases: ['Eucalyptus', 'Eukalyptus', 'Menthol'] },
          { id: 'salbei', name: { EN: 'Sage', DE: 'Salbei' }, radarDimension: 'floral', color: '#3E6B52', emoji: '🌿', aliases: ['Sage', 'Salbei'] },
          { id: 'rosmarin', name: { EN: 'Rosemary', DE: 'Rosmarin' }, radarDimension: 'floral', color: '#38634B', emoji: '🌿', aliases: ['Rosemary', 'Rosmarin'] },
          { id: 'thymian', name: { EN: 'Thyme', DE: 'Thymian' }, radarDimension: 'floral', color: '#456B4E', emoji: '🌿', aliases: ['Thyme', 'Thymian'] },
          { id: 'anissaat', name: { EN: 'Anise', DE: 'Anis' }, radarDimension: 'floral', color: '#3B6B4D', emoji: '⭐', aliases: ['Anise', 'Anis', 'Sternanis', 'Anise & Fennel', 'Anis & Fenchel'] },
          { id: 'fenchel', name: { EN: 'Fennel', DE: 'Fenchel' }, radarDimension: 'floral', color: '#427355', emoji: '🌿', aliases: ['Fennel', 'Fenchel', 'Fenchelsamen'] },
          { id: 'lavendel', name: { EN: 'Lavender', DE: 'Lavendel' }, radarDimension: 'floral', color: '#7E4D8A', emoji: '🪻', aliases: ['Lavender', 'Lavendel', 'Lavendelblüten'] },
          { id: 'kamille', name: { EN: 'Chamomile', DE: 'Kamille' }, radarDimension: 'floral', color: '#B3993D', emoji: '🌼', aliases: ['Chamomile', 'Kamille', 'Kamillentee'] },
        ],
      },
    ],
  },

  // ─── 5. SPICY (Gewürze & Schärfe) ─────────────────────────────────────────
  {
    id: 'wuerzig',
    name: { EN: 'Spicy & Baking Spices', DE: 'Gewürze & Schärfe' },
    emoji: '🌶️',
    radarDimension: 'spicy',
    subcategories: [
      {
        id: 'wuerzen',
        name: { EN: 'Spices', DE: 'Gewürze' },
        descriptors: [
          { id: 'zimt', name: { EN: 'Cinnamon', DE: 'Zimt' }, radarDimension: 'spicy', color: '#993D22', emoji: '🪵', aliases: ['Cinnamon', 'Zimt', 'Ceylon-Zimt'] },
          { id: 'nelke', name: { EN: 'Clove', DE: 'Nelke' }, radarDimension: 'spicy', color: '#7A3525', emoji: '🌰', aliases: ['Clove', 'Nelke', 'Gewürznelke'] },
          { id: 'muskat', name: { EN: 'Nutmeg', DE: 'Muskat' }, radarDimension: 'spicy', color: '#854629', emoji: '🌰', aliases: ['Nutmeg', 'Muskat', 'Muskatnuss'] },
          { id: 'ingwer', name: { EN: 'Ginger', DE: 'Ingwer' }, radarDimension: 'spicy', color: '#AD5F1D', emoji: '🫚', aliases: ['Ginger', 'Ingwer', 'Kandierter Ingwer'] },
          { id: 'schwarzer_pfeffer', name: { EN: 'Pepper', DE: 'Pfeffer' }, radarDimension: 'spicy', color: '#A63324', emoji: '🌶️', aliases: ['Pepper', 'Black Pepper', 'White Pepper', 'Pfeffer', 'Schwarzer Pfeffer', 'Geschroteter Pfeffer'] },
          { id: 'chili', name: { EN: 'Chili', DE: 'Chili' }, radarDimension: 'spicy', color: '#B8281D', emoji: '🌶️', aliases: ['Chilli', 'Chili', 'Chilischote', 'Peperoni'] },
          { id: 'kardamom', name: { EN: 'Cardamom', DE: 'Kardamom' }, radarDimension: 'spicy', color: '#8F542A', emoji: '🫛', aliases: ['Cardamom', 'Kardamom', 'Grüner Kardamom'] },
          { id: 'piment', name: { EN: 'Allspice', DE: 'Piment' }, radarDimension: 'spicy', color: '#7C3B24', emoji: '🌶️', aliases: ['Allspice', 'Piment', 'Nelkenpfeffer'] },
          { id: 'koriander', name: { EN: 'Coriander', DE: 'Koriander' }, radarDimension: 'spicy', color: '#6E7A38', emoji: '🌿', aliases: ['Coriander', 'Koriander', 'Koriandersamen'] },
          { id: 'alkohol_rauch', name: { EN: 'Alcohol', DE: 'Alkohol' }, radarDimension: 'spicy', color: '#8F4A28', emoji: '🥃', aliases: ['Alcohol', 'Alkohol', 'Ethanol', 'High Proof', 'High Proof Spirit', 'Fassstärke', 'Cask Strength', 'Alkohol & Fassstärke'] },
        ],
      },
    ],
  },

  // ─── 6. WOODY, OAK & ROASTED (Holzig, Nüsse & Röstaromen) ─────────────────
  {
    id: 'holzig',
    name: { EN: 'Woody, Oak & Roasted', DE: 'Holzig, Nüsse & Röstaromen' },
    emoji: '🪵',
    radarDimension: 'woody',
    subcategories: [
      {
        id: 'holz_typen',
        name: { EN: 'Oak & Casks', DE: 'Eiche & Fässer' },
        descriptors: [
          { id: 'eiche', name: { EN: 'Oak', DE: 'Eiche' }, radarDimension: 'woody', color: '#8B4513', emoji: '🪵', aliases: ['Oak', 'Eiche', 'Toasted Oak', 'Fresh Oak', 'Virgin Oak', 'Vanilla Oak', 'Charred Cask', 'Bourbon Cask', 'Bourbon Barrel', 'Eichenholz', 'Frische Eiche', 'Vanilleeiche', 'Getoastetes Fass', 'Bourbonfass'] },
          { id: 'zeder', name: { EN: 'Cedar', DE: 'Zeder' }, radarDimension: 'woody', color: '#94532B', emoji: '🌲', aliases: ['Cedar', 'Cedarwood', 'Zeder', 'Zedernholz'] },
          { id: 'sandelholz', name: { EN: 'Sandalwood', DE: 'Sandelholz' }, radarDimension: 'woody', color: '#8A583A', emoji: '🪵', aliases: ['Sandalwood', 'Sandelholz'] },
        ],
      },
      {
        id: 'roestaromen',
        name: { EN: 'Roast & Coffee', DE: 'Röstaromen & Kaffee' },
        descriptors: [
          { id: 'espresso', name: { EN: 'Espresso', DE: 'Espresso' }, radarDimension: 'chocolate', color: '#3E251A', emoji: '☕', aliases: ['Espresso'] },
          { id: 'kaffeebohnen', name: { EN: 'Coffee', DE: 'Kaffee' }, radarDimension: 'chocolate', color: '#4A2D1F', emoji: '🫘', aliases: ['Coffee', 'Coffee Beans', 'Kaffeebohnen', 'Kaffee'] },
          { id: 'roestkastanien', name: { EN: 'Chestnut', DE: 'Kastanie' }, radarDimension: 'nutty', color: '#7A4826', emoji: '🌰', aliases: ['Chestnut', 'Chestnuts', 'Maronen', 'Kastanie', 'Kastanien'] },
        ],
      },
      {
        id: 'nussig_oelig',
        name: { EN: 'Nuts', DE: 'Nüsse' },
        descriptors: [
          { id: 'haselnuss', name: { EN: 'Hazelnut', DE: 'Haselnuss' }, radarDimension: 'nutty', color: '#8B6239', emoji: '🌰', aliases: ['Hazelnut', 'Haselnuss', 'Haselnüsse', 'Nüsse'] },
          { id: 'walnuss', name: { EN: 'Walnut', DE: 'Walnuss' }, radarDimension: 'nutty', color: '#7E5733', emoji: '🌰', aliases: ['Walnut', 'Walnuss', 'Walnut Oil', 'Nut Oil', 'Walnussöl', 'Nussöl'] },
          { id: 'gebrannte_mandel', name: { EN: 'Almond', DE: 'Mandel' }, radarDimension: 'nutty', color: '#9C774C', emoji: '🥜', aliases: ['Almond', 'Mandel', 'Mandeln'] },
          { id: 'marzipan', name: { EN: 'Marzipan', DE: 'Marzipan' }, radarDimension: 'nutty', color: '#B08E5D', emoji: '🍬', aliases: ['Marzipan'] },
          { id: 'pekannuss', name: { EN: 'Pecan', DE: 'Pekannuss' }, radarDimension: 'nutty', color: '#8C562E', emoji: '🥜', aliases: ['Pecan', 'Pekannuss'] },
          { id: 'paranuss', name: { EN: 'Peanut', DE: 'Erdnuss' }, radarDimension: 'nutty', color: '#785332', emoji: '🥜', aliases: ['Peanut', 'Erdnuss', 'Brazil Nut', 'Paranuss'] },
          { id: 'macadamia', name: { EN: 'Macadamia', DE: 'Macadamia' }, radarDimension: 'nutty', color: '#A88856', emoji: '🥜', aliases: ['Macadamia'] },
          { id: 'pistazie', name: { EN: 'Pistachio', DE: 'Pistazie' }, radarDimension: 'nutty', color: '#6E8F3D', emoji: '🥜', aliases: ['Pistachio', 'Pistazie'] },
          { id: 'haselnusscreme', name: { EN: 'Nougat', DE: 'Nougat' }, radarDimension: 'nutty', color: '#6E4324', emoji: '🍫', aliases: ['Nougat', 'Nuss-Nougat', 'Nuss-Nougat-Creme'] },
        ],
      },
    ],
  },

  // ─── 7. FRUITY, TROPICAL & CITRUS (Früchte, Tropisch & Zitrus) ─────────────
  {
    id: 'fruchtig',
    name: { EN: 'Fruity, Tropical & Citrus', DE: 'Früchte, Tropisch & Zitrus' },
    emoji: '🍎',
    radarDimension: 'fruity',
    subcategories: [
      {
        id: 'tropisch',
        name: { EN: 'Tropical Fruits', DE: 'Tropische Früchte' },
        descriptors: [
          { id: 'banane', name: { EN: 'Banana', DE: 'Banane' }, radarDimension: 'fruity', color: '#CFA727', emoji: '🍌', aliases: ['Banana', 'Baked Banana', 'Flambeed Banana', 'Banane', 'Gebackene Banane', 'Flambierte Banane'] },
          { id: 'ananas', name: { EN: 'Pineapple', DE: 'Ananas' }, radarDimension: 'fruity', color: '#C49B1F', emoji: '🍍', aliases: ['Pineapple', 'Ananas', 'Tropische Früchte'] },
          { id: 'mango', name: { EN: 'Mango', DE: 'Mango' }, radarDimension: 'fruity', color: '#C9751E', emoji: '🥭', aliases: ['Mango'] },
          { id: 'passionsfrucht', name: { EN: 'Passionfruit', DE: 'Maracuja' }, radarDimension: 'fruity', color: '#C45727', emoji: '🥭', aliases: ['Passionfruit', 'Passion Fruit', 'Maracuja', 'Passionsfrucht'] },
          { id: 'papaya', name: { EN: 'Papaya', DE: 'Papaya' }, radarDimension: 'fruity', color: '#C76A28', emoji: '🥭', aliases: ['Papaya'] },
          { id: 'kiwi', name: { EN: 'Kiwi', DE: 'Kiwi' }, radarDimension: 'fruity', color: '#6E942B', emoji: '🥝', aliases: ['Kiwi'] },
          { id: 'melone', name: { EN: 'Melon', DE: 'Melone' }, radarDimension: 'fruity', color: '#88A832', emoji: '🍈', aliases: ['Melon', 'Melone', 'Honigmelone', 'Zuckermelone'] },
          { id: 'kokosnuss', name: { EN: 'Coconut', DE: 'Kokosnuss' }, radarDimension: 'fruity', color: '#A88D5E', emoji: '🥥', aliases: ['Coconut', 'Kokos', 'Kokosnuss'] },
          { id: 'guave', name: { EN: 'Guave', DE: 'Guave' }, radarDimension: 'fruity', color: '#BD4852', emoji: '🍑', aliases: ['Guava', 'Guave'] },
        ],
      },
      {
        id: 'kernobst_steinobst',
        name: { EN: 'Orchard & Stone Fruit', DE: 'Kern- & Steinobst' },
        descriptors: [
          { id: 'gruener_apfel', name: { EN: 'Apple', DE: 'Apfel' }, radarDimension: 'fruity', color: '#3E8E41', emoji: '🍎', aliases: ['Apple', 'Green Apple', 'Red Apple', 'Baked Apple', 'Apfel', 'Grüner Apfel', 'Roter Apfel', 'Bratapfel'] },
          { id: 'birne', name: { EN: 'Pear', DE: 'Birne' }, radarDimension: 'fruity', color: '#84A338', emoji: '🍐', aliases: ['Pear', 'Birne'] },
          { id: 'quitte', name: { EN: 'Quince', DE: 'Quitte' }, radarDimension: 'fruity', color: '#B39424', emoji: '🍐', aliases: ['Quince', 'Quitte'] },
          { id: 'pfirsich', name: { EN: 'Peach', DE: 'Pfirsich' }, radarDimension: 'fruity', color: '#C2673B', emoji: '🍑', aliases: ['Peach', 'Pfirsich'] },
          { id: 'aprikose', name: { EN: 'Apricot', DE: 'Aprikose' }, radarDimension: 'fruity', color: '#C9732B', emoji: '🍑', aliases: ['Apricot', 'Aprikose'] },
          { id: 'weintrauben', name: { EN: 'Grape', DE: 'Traube' }, radarDimension: 'fruity', color: '#73325B', emoji: '🍇', aliases: ['Grape', 'Grapes', 'Traube', 'Trauben', 'Weintrauben'] },
          { id: 'schwarzkirsche', name: { EN: 'Cherry', DE: 'Kirsche' }, radarDimension: 'fruity', color: '#69182E', emoji: '🍒', aliases: ['Cherry', 'Black Cherry', 'Kirsche', 'Schwarzkirsche'] },
          { id: 'mirabelle', name: { EN: 'Mirabelle', DE: 'Mirabelle' }, radarDimension: 'fruity', color: '#C4912B', emoji: '🍑', aliases: ['Mirabelle'] },
        ],
      },
      {
        id: 'beeren_dunkle_fruechte',
        name: { EN: 'Berries', DE: 'Beeren' },
        descriptors: [
          { id: 'erdbeere', name: { EN: 'Strawberry', DE: 'Erdbeere' }, radarDimension: 'fruity', color: '#BD2838', emoji: '🍓', aliases: ['Strawberry', 'Erdbeere', 'Walderdbeere'] },
          { id: 'rote_johannisbeere', name: { EN: 'Currant', DE: 'Johannisbeere' }, radarDimension: 'fruity', color: '#B51E2B', emoji: '🍒', aliases: ['Currant', 'Redcurrant', 'Rote Johannisbeere', 'Johannisbeere', 'Rote Johannisbeeren'] },
          { id: 'cassis', name: { EN: 'Cassis', DE: 'Cassis' }, radarDimension: 'fruity', color: '#5C1738', emoji: '🫐', aliases: ['Cassis', 'Blackcurrant', 'Schwarze Johannisbeere', 'Schwarze Johannisbeeren'] },
          { id: 'brombeere', name: { EN: 'Blackberry', DE: 'Brombeere' }, radarDimension: 'fruity', color: '#4D153B', emoji: '🫐', aliases: ['Blackberry', 'Brombeere', 'Berries', 'Beeren', 'Waldbeeren'] },
          { id: 'himbeere', name: { EN: 'Raspberry', DE: 'Himbeere' }, radarDimension: 'fruity', color: '#A82548', emoji: '🍓', aliases: ['Raspberry', 'Himbeere'] },
          { id: 'heidelbeere', name: { EN: 'Blueberry', DE: 'Blaubeere' }, radarDimension: 'fruity', color: '#3B3666', emoji: '🫐', aliases: ['Blueberry', 'Heidelbeere', 'Blaubeere'] },
        ],
      },
      {
        id: 'zitrus',
        name: { EN: 'Citrus', DE: 'Zitrus' },
        descriptors: [
          { id: 'lemon_curd', name: { EN: 'Lemon', DE: 'Zitrone' }, radarDimension: 'fruity', color: '#C88210', emoji: '🍋', aliases: ['Lemon', 'Lemon Peel', 'Lemon Curd', 'Citrus', 'Citrus Peel', 'Zitrone', 'Zitronenzeste', 'Zitronenschale', 'Zitrus'] },
          { id: 'orange', name: { EN: 'Orange', DE: 'Orange' }, radarDimension: 'fruity', color: '#C66513', emoji: '🍊', aliases: ['Orange', 'Orange Peel', 'Blood Orange', 'Orangenschale', 'Blutorange', 'Marmelade'] },
          { id: 'grapefruit', name: { EN: 'Grapefruit', DE: 'Grapefruit' }, radarDimension: 'fruity', color: '#BD4532', emoji: '🍊', aliases: ['Grapefruit'] },
          { id: 'limette', name: { EN: 'Lime', DE: 'Limette' }, radarDimension: 'fruity', color: '#689E28', emoji: '🍋', aliases: ['Lime', 'Limette'] },
          { id: 'bergamotte', name: { EN: 'Bergamot', DE: 'Bergamotte' }, radarDimension: 'fruity', color: '#969930', emoji: '🍋', aliases: ['Bergamot', 'Bergamotte', 'Earl Grey'] },
        ],
      },
    ],
  },

  // ─── 8. WINEY & DRIED FRUIT (Weinartig & Trockenobst) ──────────────────────
  {
    id: 'weinartig',
    name: { EN: 'Winey & Dried Fruit', DE: 'Weinartig & Trockenobst' },
    emoji: '🍇',
    radarDimension: 'winey',
    subcategories: [
      {
        id: 'trockenobst',
        name: { EN: 'Dried Fruit', DE: 'Trockenobst' },
        descriptors: [
          { id: 'raisin', name: { EN: 'Raisin', DE: 'Rosine' }, radarDimension: 'winey', color: '#5B1C2E', emoji: '🍇', aliases: ['Raisin', 'Raisins', 'Sultana', 'Sultanas', 'Dark Fruit', 'Dark Fruits', 'Rosine', 'Rosinen', 'Sultaninen', 'Dried Fruit', 'Dried Fruits', 'Trockenfrüchte', 'Trockenobst', 'Dunkle Früchte'] },
          { id: 'dried_fig', name: { EN: 'Fig', DE: 'Feige' }, radarDimension: 'winey', color: '#6E2235', emoji: '🌰', aliases: ['Fig', 'Dried Fig', 'Feige', 'Getrocknete Feige'] },
          { id: 'dattel', name: { EN: 'Date', DE: 'Dattel' }, radarDimension: 'winey', color: '#63271D', emoji: '🌰', aliases: ['Date', 'Dattel'] },
          { id: 'pflaume', name: { EN: 'Plum', DE: 'Pflaume' }, radarDimension: 'winey', color: '#4A1B2E', emoji: '🍑', aliases: ['Prune', 'Plum', 'Plum / Prune', 'Pflaume', 'Backpflaume', 'Zwetschge', 'Rumtopf'] },
        ],
      },
      {
        id: 'weinnoten',
        name: { EN: 'Wine & Sherry', DE: 'Wein & Sherry' },
        descriptors: [
          { id: 'sherry_cask', name: { EN: 'Sherry', DE: 'Sherry' }, radarDimension: 'winey', color: '#7A1F2D', emoji: '🍷', aliases: ['Sherry', 'PX Sherry', 'Sherry Cask', 'Sherry Wine', 'PX', 'Oloroso', 'Sherryfass'] },
          { id: 'portwein', name: { EN: 'Port', DE: 'Portwein' }, radarDimension: 'winey', color: '#6B132B', emoji: '🍷', aliases: ['Port', 'Port Wine', 'Portwein'] },
          { id: 'rotwein', name: { EN: 'Wine', DE: 'Wein' }, radarDimension: 'winey', color: '#731627', emoji: '🍷', aliases: ['Wine', 'Red Wine', 'White Wine', 'Wein', 'Rotwein', 'Weißwein'] },
          { id: 'madeira', name: { EN: 'Madeira', DE: 'Madeira' }, radarDimension: 'winey', color: '#692026', emoji: '🍷', aliases: ['Madeira', 'Madeirawein'] },
          { id: 'rum', name: { EN: 'Rum', DE: 'Rum' }, radarDimension: 'winey', color: '#8C3B22', emoji: '🥃', aliases: ['Rum', 'Rum Cask', 'Rumfass'] },
        ],
      },
    ],
  },

  // ─── 9. SWEETNESS & BAKERY (Süße & Gebäck) ────────────────────────────────
  {
    id: 'suesse',
    name: { EN: 'Sweetness & Bakery', DE: 'Süße & Gebäck' },
    emoji: '🍯',
    radarDimension: 'cereal',
    subcategories: [
      {
        id: 'vanille_cremes',
        name: { EN: 'Vanilla & Creams', DE: 'Vanille & Cremes' },
        descriptors: [
          { id: 'vanilla', name: { EN: 'Vanilla', DE: 'Vanille' }, radarDimension: 'cereal', color: '#CBA038', emoji: '🍦', aliases: ['Vanilla', 'Vanille', 'Süße'] },
          { id: 'vanillepudding', name: { EN: 'Custard', DE: 'Pudding' }, radarDimension: 'cereal', color: '#D4B048', emoji: '🍮', aliases: ['Custard', 'Vanilla Custard', 'Pudding', 'Vanillepudding', 'Creme Brulee', 'Crème Brûlée'] },
          { id: 'marshmallow', name: { EN: 'Marshmallow', DE: 'Marshmallow' }, radarDimension: 'cereal', color: '#C7A867', emoji: '🍬', aliases: ['Marshmallow'] },
        ],
      },
      {
        id: 'honigarten',
        name: { EN: 'Honey', DE: 'Honig' },
        descriptors: [
          { id: 'honig', name: { EN: 'Honey', DE: 'Honig' }, radarDimension: 'cereal', color: '#D49B22', emoji: '🍯', aliases: ['Honey', 'Honig', 'Heather Honey', 'Heidehonig', 'Forest Honey', 'Waldhonig', 'Acacia Honey', 'Akazienhonig'] },
        ],
      },
      {
        id: 'karamell_toffee',
        name: { EN: 'Caramel & Toffee', DE: 'Karamell & Toffee' },
        descriptors: [
          { id: 'karamell', name: { EN: 'Caramel', DE: 'Karamell' }, radarDimension: 'cereal', color: '#A8631E', emoji: '🍮', aliases: ['Caramel', 'Salted Caramel', 'Butterscotch', 'Karamell', 'Salzkaramell', 'Butter-Karamell'] },
          { id: 'toffee', name: { EN: 'Toffee', DE: 'Toffee' }, radarDimension: 'cereal', color: '#945017', emoji: '🍬', aliases: ['Toffee'] },
          { id: 'fudge', name: { EN: 'Fudge', DE: 'Fudge' }, radarDimension: 'cereal', color: '#A15E1F', emoji: '🍬', aliases: ['Fudge', 'Butter-Fudge'] },
          { id: 'ahornsirup', name: { EN: 'Maple', DE: 'Ahornsirup' }, radarDimension: 'cereal', color: '#8F4A18', emoji: '🥞', aliases: ['Maple', 'Maple Syrup', 'Ahornsirup', 'Sirup', 'Syrup'] },
          { id: 'melasse', name: { EN: 'Molasses', DE: 'Melasse' }, radarDimension: 'cereal', color: '#592D14', emoji: '🍯', aliases: ['Molasses', 'Treacle', 'Melasse'] },
          { id: 'brauner_zucker', name: { EN: 'Sugar', DE: 'Zucker' }, radarDimension: 'cereal', color: '#8C4E1D', emoji: '🍬', aliases: ['Sugar', 'Brown Sugar', 'Demerara', 'Zucker', 'Brauner Zucker', 'Rohrzucker'] },
        ],
      },
      {
        id: 'schokolade',
        name: { EN: 'Chocolate & Cocoa', DE: 'Schokolade & Kakao' },
        descriptors: [
          { id: 'dark_chocolate', name: { EN: 'Chocolate', DE: 'Schokolade' }, radarDimension: 'chocolate', color: '#4A2E1B', emoji: '🍫', aliases: ['Chocolate', 'Dark Chocolate', 'Milk Chocolate', 'White Chocolate', 'Schokolade', 'Zartbitter', 'Dunkle Schokolade', 'Milchschokolade', 'Weiße Schokolade', 'Vollmilchschokolade', 'Edelbitter'] },
          { id: 'kakao', name: { EN: 'Cocoa', DE: 'Kakao' }, radarDimension: 'chocolate', color: '#59361E', emoji: '☕', aliases: ['Cocoa', 'Cocoa Nibs', 'Kakao', 'Kakaonibs', 'Kakaopulver'] },
          { id: 'schokotrueffel', name: { EN: 'Truffle', DE: 'Trüffel' }, radarDimension: 'chocolate', color: '#402617', emoji: '🍫', aliases: ['Truffle', 'Chocolate Truffle', 'Trüffel', 'Schokotrüffel'] },
        ],
      },
      {
        id: 'gebaeck_buttrig',
        name: { EN: 'Bakery & Pastry', DE: 'Gebäck & Kuchen' },
        descriptors: [
          { id: 'gebaeck_butter', name: { EN: 'Biscuit', DE: 'Keks' }, radarDimension: 'cereal', color: '#A88B4C', emoji: '🍪', aliases: ['Pastry', 'Biscuit', 'Cookie', 'Gebäck', 'Buttergebäck', 'Buttergebäck / Shortbread', 'Butter Shortbread / Biscuit', 'Keks', 'Shortbread'] },
          { id: 'kuchen', name: { EN: 'Cake', DE: 'Kuchen' }, radarDimension: 'cereal', color: '#B38B4D', emoji: '🍰', aliases: ['Cake', 'Kuchen', 'Torte'] },
          { id: 'brioche', name: { EN: 'Brioche', DE: 'Brioche' }, radarDimension: 'cereal', color: '#B39149', emoji: '🥐', aliases: ['Brioche'] },
          { id: 'waffeln', name: { EN: 'Waffle', DE: 'Waffel' }, radarDimension: 'cereal', color: '#B89754', emoji: '🧇', aliases: ['Waffle', 'Waffles', 'Waffel', 'Waffeln'] },
          { id: 'croissant', name: { EN: 'Croissant', DE: 'Croissant' }, radarDimension: 'cereal', color: '#A68449', emoji: '🥐', aliases: ['Croissant', 'Cinnamon Roll', 'Zimtschnecke'] },
          { id: 'brotkruste', name: { EN: 'Bread', DE: 'Brot' }, radarDimension: 'cereal', color: '#8F6B38', emoji: '🍞', aliases: ['Bread', 'Bread Crust', 'Brot', 'Brotkruste'] },
        ],
      },
      {
        id: 'malz_cerealien',
        name: { EN: 'Malt & Grain', DE: 'Malz & Getreide' },
        descriptors: [
          { id: 'gemaelzte_gerste', name: { EN: 'Malt', DE: 'Malz' }, radarDimension: 'cereal', color: '#9C7A3C', emoji: '🌾', aliases: ['Malt', 'Malted Barley', 'Barley Malt', 'Malt Syrup', 'Wort', 'Malz', 'Gerstenmalz', 'Malzsirup', 'Malzmaische'] },
          { id: 'gerste', name: { EN: 'Barley', DE: 'Gerste' }, radarDimension: 'cereal', color: '#8A682D', emoji: '🌾', aliases: ['Barley', 'Gerste'] },
          { id: 'weizen', name: { EN: 'Wheat', DE: 'Weizen' }, radarDimension: 'cereal', color: '#B89B48', emoji: '🌾', aliases: ['Wheat', 'Weizen', 'Weizenmalz'] },
          { id: 'roggenbrot', name: { EN: 'Rye', DE: 'Roggen' }, radarDimension: 'cereal', color: '#75542C', emoji: '🌾', aliases: ['Rye', 'Roggen', 'Rye Bread', 'Roggenbrot'] },
          { id: 'haferbrei', name: { EN: 'Oats', DE: 'Hafer' }, radarDimension: 'cereal', color: '#9E8A5E', emoji: '🥣', aliases: ['Oatmeal', 'Oats', 'Porridge', 'Oats / Porridge', 'Granola', 'Hafer', 'Haferflocken'] },
          { id: 'butter_popcorn', name: { EN: 'Popcorn', DE: 'Popcorn' }, radarDimension: 'cereal', color: '#BA9B47', emoji: '🍿', aliases: ['Popcorn', 'Butter Popcorn'] },
          { id: 'geroesteter_mais', name: { EN: 'Corn', DE: 'Mais' }, radarDimension: 'cereal', color: '#AD8939', emoji: '🌽', aliases: ['Corn', 'Mais'] },
        ],
      },
    ],
  },
];


// ─── Default & Custom Subcategories (Variant B Inheritance Folders) ─────────

export interface DefaultSubcategorySpec {
  id: string;
  name: { DE: string; EN: string };
  categoryId: string;
  emoji: string;
}

export const DEFAULT_FLAVOR_SUBCATEGORIES: DefaultSubcategorySpec[] = [
  // 1. Torf & Rauch
  { id: 'sub_medizinisch', name: { DE: 'Medizinisch', EN: 'Medicinal' }, categoryId: 'torf', emoji: '🧪' },
  // 2. Leder, Fleischig & Wachs
  { id: 'sub_herzhaft', name: { DE: 'Herzhaft', EN: 'Savory' }, categoryId: 'feinty', emoji: '🥩' },
  { id: 'sub_wachs', name: { DE: 'Wachs', EN: 'Wax' }, categoryId: 'feinty', emoji: '🕯️' },
  // 3. Maritim & Mineralisch
  { id: 'sub_gestein', name: { DE: 'Gestein', EN: 'Minerals' }, categoryId: 'maritim', emoji: '🪨' },
  // 4. Kräuter, Laub & Grasig
  { id: 'sub_floral', name: { DE: 'Floral', EN: 'Floral' }, categoryId: 'pflanzlich', emoji: '🌸' },
  { id: 'sub_kraeuter', name: { DE: 'Kräuter', EN: 'Herbs' }, categoryId: 'pflanzlich', emoji: '🍃' },
  // 5. Gewürze & Schärfe
  { id: 'sub_schaerfe', name: { DE: 'Schärfe', EN: 'Pungent' }, categoryId: 'wuerzig', emoji: '🌶️' },
  // 6. Holzig, Nüsse & Röstaromen
  { id: 'sub_nuesse', name: { DE: 'Nüsse', EN: 'Nuts' }, categoryId: 'holzig', emoji: '🥜' },
  { id: 'sub_roest', name: { DE: 'Röstaromen', EN: 'Roast' }, categoryId: 'holzig', emoji: '☕' },
  // 7. Früchte, Tropisch & Zitrus
  { id: 'sub_zitrus', name: { DE: 'Zitrus', EN: 'Citrus' }, categoryId: 'fruchtig', emoji: '🍋' },
  { id: 'sub_tropisch', name: { DE: 'Tropisch', EN: 'Tropical' }, categoryId: 'fruchtig', emoji: '🥭' },
  { id: 'sub_beeren', name: { DE: 'Beeren', EN: 'Berries' }, categoryId: 'fruchtig', emoji: '🍓' },
  // 8. Weinartig & Trockenobst
  { id: 'sub_trockenobst', name: { DE: 'Trockenobst', EN: 'Dried Fruit' }, categoryId: 'weinartig', emoji: '🍇' },
  // 9. Süße & Gebäck
  { id: 'sub_karamell', name: { DE: 'Karamell', EN: 'Caramel' }, categoryId: 'suesse', emoji: '🍮' },
  { id: 'sub_schokolade', name: { DE: 'Schokolade', EN: 'Chocolate' }, categoryId: 'suesse', emoji: '🍫' },
  { id: 'sub_gebaeck', name: { DE: 'Gebäck', EN: 'Bakery' }, categoryId: 'suesse', emoji: '🍪' },
  { id: 'sub_getreide', name: { DE: 'Getreide', EN: 'Grain' }, categoryId: 'suesse', emoji: '🌾' },
];

export const DEFAULT_DESCRIPTOR_SUBCATEGORY_MAP: Record<string, string> = {
  // Torf -> Medizinisch
  jod: 'sub_medizinisch',
  medizinisch_note: 'sub_medizinisch',
  desinfektionsmittel: 'sub_medizinisch',
  heftpflaster: 'sub_medizinisch',
  // Feinty -> Herzhaft & Wachs
  fleischig: 'sub_herzhaft',
  speck: 'sub_herzhaft',
  bienenwachs: 'sub_wachs',
  kerzenwachs: 'sub_wachs',
  honigwabe: 'sub_wachs',
  // Maritim -> Gestein
  feuerstein: 'sub_gestein',
  schiefer: 'sub_gestein',
  kreide: 'sub_gestein',
  // Pflanzlich -> Floral & Kräuter
  blueten_floral: 'sub_floral',
  rose: 'sub_floral',
  heidekraut: 'sub_floral',
  lavendel: 'sub_floral',
  kamille: 'sub_floral',
  minze: 'sub_kraeuter',
  eukalyptus: 'sub_kraeuter',
  salbei: 'sub_kraeuter',
  rosmarin: 'sub_kraeuter',
  thymian: 'sub_kraeuter',
  zitronengras: 'sub_kraeuter',
  anissaat: 'sub_kraeuter',
  fenchel: 'sub_kraeuter',
  // Würzig -> Schärfe
  schwarzer_pfeffer: 'sub_schaerfe',
  chili: 'sub_schaerfe',
  ingwer: 'sub_schaerfe',
  // Holzig -> Nüsse & Röstaromen
  haselnuss: 'sub_nuesse',
  walnuss: 'sub_nuesse',
  gebrannte_mandel: 'sub_nuesse',
  marzipan: 'sub_nuesse',
  pekannuss: 'sub_nuesse',
  paranuss: 'sub_nuesse',
  macadamia: 'sub_nuesse',
  pistazie: 'sub_nuesse',
  roestkastanien: 'sub_nuesse',
  haselnusscreme: 'sub_nuesse',
  espresso: 'sub_roest',
  kaffeebohnen: 'sub_roest',
  // Fruchtig -> Zitrus, Tropisch, Beeren
  lemon_curd: 'sub_zitrus',
  orange: 'sub_zitrus',
  grapefruit: 'sub_zitrus',
  limette: 'sub_zitrus',
  bergamotte: 'sub_zitrus',
  banane: 'sub_tropisch',
  ananas: 'sub_tropisch',
  mango: 'sub_tropisch',
  passionsfrucht: 'sub_tropisch',
  papaya: 'sub_tropisch',
  kiwi: 'sub_tropisch',
  melone: 'sub_tropisch',
  kokosnuss: 'sub_tropisch',
  guave: 'sub_tropisch',
  erdbeere: 'sub_beeren',
  rote_johannisbeere: 'sub_beeren',
  cassis: 'sub_beeren',
  brombeere: 'sub_beeren',
  himbeere: 'sub_beeren',
  heidelbeere: 'sub_beeren',
  // Weinartig -> Trockenobst
  raisin: 'sub_trockenobst',
  dried_fig: 'sub_trockenobst',
  dattel: 'sub_trockenobst',
  pflaume: 'sub_trockenobst',
  // Süße -> Karamell, Schokolade, Gebäck, Getreide
  karamell: 'sub_karamell',
  toffee: 'sub_karamell',
  fudge: 'sub_karamell',
  dark_chocolate: 'sub_schokolade',
  kakao: 'sub_schokolade',
  schokotrueffel: 'sub_schokolade',
  gebaeck_butter: 'sub_gebaeck',
  kuchen: 'sub_gebaeck',
  brioche: 'sub_gebaeck',
  waffeln: 'sub_gebaeck',
  croissant: 'sub_gebaeck',
  brotkruste: 'sub_gebaeck',
  gemaelzte_gerste: 'sub_getreide',
  gerste: 'sub_getreide',
  weizen: 'sub_getreide',
  roggenbrot: 'sub_getreide',
  haferbrei: 'sub_getreide',
  butter_popcorn: 'sub_getreide',
  geroesteter_mais: 'sub_getreide',
};

