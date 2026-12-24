import type { CEFRLevel } from "./user";
import type { AssistantCandidatePos } from "./lexicon-assistant";
import type { NextDefinition } from "./lexicon-next";

export type NextAgentSection =
  | "forms"
  | "meanings"
  | "dialect"
  | "groups"
  | "grammar"
  | "definitions"
  | "equivalents"
  | "relations"
  | "examples"
  | "translations";

export interface NextAgentMeaningContext {
  pos: string;
  gloss: string;
  equivalent_words?: string[];
}

export interface NextExampleOptions {
  count: number;
  levels: CEFRLevel[];
  scene: string;
  requirements: string;
  translate: boolean;
}

export interface NextAgentInput {
  studio_instructions?: string;
  example_options?: NextExampleOptions;
  run_id: string;
  base_revision: number;
  snapshot_id: string;
  headword: string;
  target: string;
  sections: NextAgentSection[];
  existing_pos: string[];
  examples: string[];
  meanings: NextAgentMeaningContext[];
  force_refresh?: boolean;
}

export interface NextAgentMeaning {
  pos: string;
  gloss: string;
  level: string;
}

export interface NextAgentGroup {
  meaning: number;
  name_en: string;
  name_zh: string;
}

export interface NextAgentGrammar {
  pos: string;
  pattern: string;
  sub_pos?: string;
}

export interface NextAgentDefinition {
  meaning: number;
  english: string;
  explanation: string;
  english_level?: NextDefinition["level"];
  english_style?: NextDefinition["style"];
}

export interface NextAgentEquivalentOption {
  id: string;
  name: string;
}

export interface NextAgentEquivalentSuggestion {
  commonness?: number;
  registers: NextAgentEquivalentOption[];
  domains: NextAgentEquivalentOption[];
}

export interface NextAgentEquivalent {
  meaning: number;
  word: string;
  suggestion?: NextAgentEquivalentSuggestion;
}

export interface NextAgentRelation {
  meaning: number;
  kind: string;
  word: string;
  gloss: string;
  score: number;
  target?: { entry_id: string; meaning_id: string };
}

export interface NextAgentExample {
  meaning: number;
  text: string;
  level: string;
}

export interface NextAgentTranslation {
  example: number;
  text: string;
}

export type NextDictionarySource =
  | "有道"
  | "Oxford Learner’s Dictionaries"
  | "Merriam-Webster"
  | "Cambridge Dictionary";

export interface NextDictionaryRefreshInput {
  base_revision: number;
  headword: string;
  source: NextDictionarySource;
}

export interface NextAgentSource {
  source: string;
  locator: string;
  excerpt: string;
  status: string;
}

export interface NextAgentStep {
  section: NextAgentSection;
  state: string;
  error: string;
}

export interface NextAgentProposals {
  forms: AssistantCandidatePos[];
  meanings: NextAgentMeaning[];
  groups: NextAgentGroup[];
  grammar: NextAgentGrammar[];
  definitions: NextAgentDefinition[];
  equivalents: NextAgentEquivalent[];
  relations: NextAgentRelation[];
  dialect: {
    meaning: number;
    usage: import("./lexicon-next").NextDialectUsage;
    source_locator: string;
    evidence: string;
  }[];
  examples: NextAgentExample[];
  translations: NextAgentTranslation[];
}

export interface NextAgentResult {
  run_id: string;
  base_revision: number;
  snapshot_id: string;
  done: boolean;
  requires_human_review: boolean;
  steps: NextAgentStep[];
  proposals: NextAgentProposals;
  sources: NextAgentSource[];
}

export interface NextGenerationCandidate {
  source_run_id: string;
  generated_at: string;
  result: NextAgentResult;
}

export interface NextGenerationCandidates {
  candidate: NextGenerationCandidate | null;
}
