import type { ClassCounts } from "./classroom";
export interface Campus {
  id: string;
  name: string;
  enabled: boolean;
}
export interface TeacherClass extends ClassCounts {
  id: string;
  name: string;
  code: string;
  campus_id: string;
  campus_name: string;
  created_at: string;
}
export interface CreateTeacherClass {
  name: string;
  campus_id: string;
}
export interface ClassSearch {
  q?: string;
  page?: number;
  page_size?: number;
}
export interface CampusList {
  items: Campus[];
  total: number;
}
export interface TeacherClassList {
  items: TeacherClass[];
  total: number;
}
