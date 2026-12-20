import { PolicyPage, policyMetadata } from "@/features/support/PolicyPage";

export function generateMetadata() {
  return policyMetadata("privacy");
}

export default async function Page({
  searchParams
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  return <PolicyPage kind="privacy" from={(await searchParams).from} />;
}
