export interface RelatedEntrySuggestion {
  entry_id: string;
  publication_id: string;
  label: string;
  glosses: string[];
  meaning_count: number;
}
export interface RelatedEntrySuggestions {
  items: RelatedEntrySuggestion[];
}
export interface RelatedEntryMeanings {
  entry_id: string;
  publication_id: string;
  meanings: { meaning_id: string; gloss: string }[];
}
