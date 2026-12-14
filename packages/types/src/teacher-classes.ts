import type { ClassCounts } from "./classroom";
export interface TeacherClass extends ClassCounts {
  id: string;
  name: string;
  code: string;
  campus_name: string | null;
  created_at: string;
}
export interface CreateTeacherClass {
  name: string;
  campus_name?: string | null;
}
export interface ClassSearch {
  q?: string;
  page?: number;
  page_size?: number;
}
export interface TeacherClassList {
  items: TeacherClass[];
  total: number;
}

export type ClassNameSuggestionQuery =
  | { kind: "school"; q: string }
  | { kind: "class"; q: string; school_name?: string };

export interface ClassNameSuggestions {
  items: string[];
}
