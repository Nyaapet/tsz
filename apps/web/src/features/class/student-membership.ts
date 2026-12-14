import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/request";

export function useStudentMembership(userId: string, enabled = true) {
  return useQuery({
    queryKey: ["class-student", userId, "membership"],
    queryFn: ({ signal }) => api.teacherClasses.mine({ signal }),
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always"
  });
}
export const studentClassesPath = "/student/classes";
export function studentClassPath(id: string) {
  return studentClassesPath + "/" + encodeURIComponent(id);
}
