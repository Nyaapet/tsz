import { PolicyPage, policyMetadata } from "@/features/support/PolicyPage";

export function generateMetadata() {
  return policyMetadata("terms");
}

export default async function Page({
  searchParams
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  return <PolicyPage kind="terms" from={(await searchParams).from} />;
}
