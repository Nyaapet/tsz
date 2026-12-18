export type CheckInStatus = "completed" | "incomplete" | "in_progress" | "rest";

export interface CheckInDay {
  date: string;
  status: CheckInStatus;
  answered: number;
  total: number;
}

export interface CheckInMonth {
  month: string;
  business_day: string;
  next_day_at: string;
  first_day: string;
  streak: number;
  completed_days: number;
  days: CheckInDay[];
}

export interface CheckInTask {
  name: string;
  source: "personal" | "class";
  answered: number;
  total: number;
}
export interface CheckInDetail {
  day: CheckInDay;
  tasks: CheckInTask[];
}
