export type TombstoneType =
  | 'spirit'
  | 'journal'
  | 'aroma'
  | 'aroma_category'
  | 'aroma_subcategory';

export interface TombstoneRecord {
  id: string;
  type: TombstoneType;
  deletedAt: string; // ISO 8601 string
}
