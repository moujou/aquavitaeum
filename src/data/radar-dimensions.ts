export const RADAR_DIMENSIONS = [
  'fruity',
  'floral',
  'spicy',
  'cereal',
  'peaty',
  'sulphury',
  'feinty',
  'nutty',
  'woody',
  'winey',
  'chocolate',
] as const;

export type RadarDimension = (typeof RADAR_DIMENSIONS)[number];

export const DEFAULT_JOURNAL_ID = 'default-compendium';
