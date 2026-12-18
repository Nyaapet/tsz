import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/request";

export function useCoinWallet(id: string) {
  return useQuery({
    queryKey: ["coins", "user", id, "wallet"],
    queryFn: ({ signal }) => api.coins.wallet({ signal }),
    refetchOnMount: "always",
    staleTime: 0
  });
}
