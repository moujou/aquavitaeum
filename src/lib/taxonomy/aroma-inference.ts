import type { CustomFlavorSubcategory } from '@/types/spirit.types';

/**
 * Pure aroma inference & text normalization helpers for matching free-form aroma tags
 * against the SWRI catalog and suggesting appropriate categories, subcategories, and emojis.
 */

export function inferEmojiFromTagName(name: string, fallback = '🥃'): string {
  const q = (name || '').toLowerCase();
  if (/(lemon|zitrone|lime|limette|citrus|zitrus|bergamot)/i.test(q)) return '🍋';
  if (/(orange|grapefruit|mandarin|tangerine)/i.test(q)) return '🍊';
  if (/(apple|apfel)/i.test(q)) return '🍎';
  if (/(pear|birne|quince|quitte)/i.test(q)) return '🍐';
  if (/(banana|banane)/i.test(q)) return '🍌';
  if (/(pineapple|ananas)/i.test(q)) return '🍍';
  if (/(mango|papaya|maracuja|passion)/i.test(q)) return '🥭';
  if (/(cherry|kirsche|currant|johannisbeere)/i.test(q)) return '🍒';
  if (/(strawberry|erdbeere|raspberry|himbeere)/i.test(q)) return '🍓';
  if (/(berry|beere|cassis|blueberry|blackberry|brombeere|blaubeere)/i.test(q)) return '🫐';
  if (/(peach|pfirsich|apricot|aprikose|plum|pflaume|mirabelle|guava|guave)/i.test(q)) return '🍑';
  if (/(grape|traube|raisin|rosine|wine|wein)/i.test(q)) return '🍇';
  if (/(coconut|kokos)/i.test(q)) return '🥥';
  if (/(smoke|rauch|ash|asche)/i.test(q)) return '💨';
  if (/(peat|torf|fire|feuer)/i.test(q)) return '🔥';
  if (/(oak|eiche|wood|holz|cask|fass|cedar|zeder|cinnamon|zimt)/i.test(q)) return '🪵';
  if (/(vanilla|vanille)/i.test(q)) return '🍦';
  if (/(honey|honig|molasses|melasse)/i.test(q)) return '🍯';
  if (/(caramel|karamell|custard|pudding|brulee)/i.test(q)) return '🍮';
  if (/(chocolate|schokolade|truffle|trüffel|nougat)/i.test(q)) return '🍫';
  if (/(coffee|kaffee|espresso|cocoa|kakao)/i.test(q)) return '☕';
  if (/(salt|salz)/i.test(q)) return '🧂';
  if (/(sea|meer|brine|sole|ocean|maritim)/i.test(q)) return '🌊';
  if (/(leather|leder)/i.test(q)) return '👞';
  if (/(tobacco|tabak|leaves|laub)/i.test(q)) return '🍂';
  if (/(wax|wachs)/i.test(q)) return '🕯️';
  if (/(pepper|pfeffer|chili|spice|würz)/i.test(q)) return '🌶️';
  if (/(ginger|ingwer)/i.test(q)) return '🫚';
  if (/(nut|nuss|almond|mandel|pecan|peanut|erdnuss)/i.test(q)) return '🥜';
  if (/(malt|malz|barley|gerste|wheat|weizen|rye|roggen|hay|heu)/i.test(q)) return '🌾';
  if (/(bread|brot)/i.test(q)) return '🍞';
  if (/(biscuit|keks|cookie|shortbread)/i.test(q)) return '🍪';
  if (/(mint|minze|eucalyptus|eukalyptus|herb|kraut)/i.test(q)) return '🌿';
  if (/(sherry|port|madeira)/i.test(q)) return '🍷';
  return fallback;
}

export function inferCategoryIdFromTagName(name: string): string | undefined {
  if (!name) return undefined;
  const q = name.toLowerCase();

  // 1. Peat & Smoke
  if (/(torf|rauch|smoke|peat|asche|kamin|teer|phenol|jod|barbecue|charcoal|glow)/i.test(q)) {
    return 'torf';
  }
  // 2. Fruit & Citrus
  if (
    /(apfel|birne|frucht|beere|zitrone|limette|grapefruit|bergamotte|mandarine|yuzu|kumquat|pomelo|orange|banane|ananas|mango|litschi|lychee|papaya|kiwi|melone|guave|guava|kirsche|pfirsich|maracuja|passionsfrucht|aprikose|holunder|cranberry|stachelbeere|grape|berry|apple|citrus|fruit|plum|pear|lemon|lime|cherry|tropical|tangerine)/i.test(
      q
    )
  ) {
    return 'fruchtig';
  }
  // 3. Sweets & Cereal
  if (
    /(honig|vanille|karamell|zucker|toffee|malz|schokolade|kakao|getreide|butter|fudge|biskuit|keks|sweet|honey|vanilla|caramel|malt|cocoa|chocolate)/i.test(
      q
    )
  ) {
    return 'suesse';
  }
  // 4. Oak & Wood
  if (/(eiche|fass|holz|oak|wood|zeder|sawdust|tannin|toast|cask)/i.test(q)) {
    return 'holzig';
  }
  // 5. Spices & Pepper
  if (/(pfeffer|zimt|nelke|ingwer|muskat|kardamom|würz|spice|pepper|cinnamon|clove|ginger|nutmeg|würzig|anise)/i.test(q)) {
    return 'wuerzig';
  }
  // 6. Dried Fruit & Wine
  if (/(sherry|port|wein|rosine|dörrobst|feige|sultana|dattel|raisin|wine|fig|date|prune)/i.test(q)) {
    return 'weinartig';
  }
  // 7. Herbal & Green
  if (/(blume|heide|gras|kraut|tee|minze|lavendel|floral|herb|grass|heather|mint|eukalyptus|leaf|foliage)/i.test(q)) {
    return 'pflanzlich';
  }
  // 8. Maritime & Mineral
  if (/(salz|meer|sole|maritim|alge|brine|salt|sea|maritime|seaweed|mineral|küste)/i.test(q)) {
    return 'maritim';
  }
  // 9. Leather & Feinty
  if (/(leder|tabak|zigarre|wachs|leather|tobacco|wax|fleisch|meaty|umami)/i.test(q)) {
    return 'feinty';
  }

  return undefined;
}

const PLURAL_TO_SINGULAR_MAP: Record<string, string> = {
  rosinen: 'rosine',
  'grüne äpfel': 'grüner apfel',
  'rote äpfel': 'roter apfel',
  äpfel: 'apfel',
  birnen: 'birne',
  kirschen: 'kirsche',
  beeren: 'beere',
  erdbeeren: 'erdbeere',
  himbeeren: 'himbeere',
  brombeeren: 'brombeere',
  pflaumen: 'pflaume',
  feigen: 'feige',
  datteln: 'dattel',
  aprikosen: 'aprikose',
  pfirsiche: 'pfirsich',
  zitronen: 'zitrone',
  limetten: 'limette',
  orangen: 'orange',
  bananen: 'banane',
  mandeln: 'mandel',
  walnüsse: 'walnuss',
  haselnüsse: 'haselnuss',
  nüsse: 'nuss',
  nelken: 'nelke',
  kräuter: 'kräuter',
  gewürze: 'gewürz',
  raisins: 'raisin',
  apples: 'apple',
  pears: 'pear',
  cherries: 'cherry',
  berries: 'berry',
  strawberries: 'strawberry',
  raspberries: 'raspberry',
  blackberries: 'blackberry',
  plums: 'plum',
  figs: 'fig',
  dates: 'date',
  apricots: 'apricot',
  peaches: 'peach',
  lemons: 'lemon',
  limes: 'lime',
  oranges: 'orange',
  bananas: 'banana',
  almonds: 'almond',
  walnuts: 'walnut',
  hazelnuts: 'hazelnut',
  cloves: 'clove',
};

export function generateAromaSearchCandidates(rawTag: string): string[] {
  const base = rawTag.trim().toLowerCase();
  if (!base) return [];

  const candidates = new Set<string>([base]);

  // 1. Strip common sensory adjective modifiers (DE & EN)
  const strippedAdj = base
    .replace(
      /^(dunkle[rsnm]?|helle[rsnm]?|süße[rsnm]?|suesse[rsnm]?|frische[rsnm]?|reife[rsnm]?|warme[rsnm]?|kräftige[rsnm]?|leichte[rsnm]?|sanfte[rsnm]?|intensive[rsnm]?|feine[rsnm]?|rote[rsnm]?|grüne[rsnm]?|gelbe[rsnm]?|wild[erns]*|dark|light|sweet|fresh|ripe|warm|rich|heavy|soft|red|green|golden)\s+/gi,
      ''
    )
    .trim();
  if (strippedAdj && strippedAdj !== base) {
    candidates.add(strippedAdj);
  }

  // 2. Specific common German/English plural-to-singular mappings + generic suffix singularization
  for (const cand of Array.from(candidates)) {
    if (PLURAL_TO_SINGULAR_MAP[cand]) {
      candidates.add(PLURAL_TO_SINGULAR_MAP[cand]);
    }
    if (cand.length > 5) {
      if (cand.endsWith('ies')) {
        candidates.add(`${cand.slice(0, -3)}y`);
      }
      if (cand.endsWith('en')) {
        candidates.add(cand.slice(0, -2));
        candidates.add(cand.slice(0, -1));
      } else if (cand.endsWith('n') || cand.endsWith('s') || cand.endsWith('e')) {
        candidates.add(cand.slice(0, -1));
      }
    }
  }

  return Array.from(candidates);
}

export function matchSubcategoryFromTagName(
  tagName: string,
  categoryId: string,
  catSubcategories: CustomFlavorSubcategory[]
): CustomFlavorSubcategory | undefined {
  if (!tagName || !categoryId || catSubcategories.length === 0) return undefined;
  const q = tagName.toLowerCase();

  if (categoryId === 'fruchtig') {
    if (
      /(zitrone|limette|orange|grapefruit|bergamotte|mandarine|yuzu|blutorange|kumquat|pomelo|zitrus|lemon|lime|citrus|tangerine)/i.test(
        q
      )
    ) {
      return catSubcategories.find((s) => s.id === 'sub_zitrus' || /zitrus|citrus/i.test(s.name));
    }
    if (
      /(ananas|banane|mango|kokos|maracuja|papaya|litschi|lychee|passionsfrucht|guava|guave|kiwi|melone|tropisch|pineapple|coconut|passionfruit|tropical)/i.test(
        q
      )
    ) {
      return catSubcategories.find((s) => s.id === 'sub_tropisch' || /tropisch|tropical/i.test(s.name));
    }
    if (
      /(beere|erdbeere|himbeere|brombeere|johannisbeere|heidelbeere|blaubeere|cranberry|holunder|stachelbeere|kirsche|berry|berries|strawberry|raspberry|blackberry|blueberry|currant|cherry)/i.test(
        q
      )
    ) {
      return catSubcategories.find((s) => s.id === 'sub_beeren' || /beeren|berries/i.test(s.name));
    }
  }

  if (categoryId === 'suesse') {
    if (/(schoko|kakao|praline|nougat|trüffel|chocolate|cocoa)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_schokolade' || /schoko|chocolate|kakao/i.test(s.name));
    }
    if (
      /(keks|biskuit|kuchen|brot|waffel|marzipan|brioche|croissant|gebäck|teig|biscuit|pastry|bread|bakery)/i.test(q)
    ) {
      return catSubcategories.find((s) => s.id === 'sub_gebaeck' || /gebäck|pastry|bakery/i.test(s.name));
    }
    if (/(malz|getreide|gerste|weizen|hafer|mais|malt|cereal|grain|oat)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_getreide' || /getreide|grain|malz|malt/i.test(s.name));
    }
    if (/(karamell|toffee|fudge|butterscotch|caramel)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_karamell' || /karamell|caramel/i.test(s.name));
    }
  }

  if (categoryId === 'holzig') {
    if (
      /(nuss|nüsse|mandel|walnuss|haselnuss|pekannuss|pistazie|kastanie|marone|cashew|macadamia|erdnuss|nut|almond|walnut|hazelnut|pecan|pistachio|chestnut)/i.test(
        q
      )
    ) {
      return catSubcategories.find((s) => s.id === 'sub_nuesse' || /nüsse|nuesse|nuts/i.test(s.name));
    }
    if (/(kaffee|espresso|mokka|röst|roest|coffee|mocha|roast)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_roest' || /röst|roast/i.test(s.name));
    }
  }

  return undefined;
}
