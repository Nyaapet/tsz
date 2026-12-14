import type { StudentClass } from "@tsz/types";
import { useFilters } from "./classroom-ui";
import { useEffect } from "react";
export type StudentContext = { userId: string; room: StudentClass };
export function studentKey(
  { room, userId }: StudentContext,
  ...parts: unknown[]
) {
  return [
    "class-student",
    userId,
    "room",
    room.id,
    room.membership_id,
    ...parts
  ];
}
export function useStudentFilters(
  { room, userId }: StudentContext,
  tab: string
) {
  return useFilters(userId, "student-" + room.membership_id + "-" + tab);
}
export function useRestore(ready: boolean, restore: () => void) {
  useEffect(() => {
    if (ready) restore();
  }, [ready, restore]);
}
