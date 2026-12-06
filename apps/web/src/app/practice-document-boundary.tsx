"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useState, type ReactNode } from "react";

// Keep the run routes aligned with the test gateway's Permissions-Policy map.
const recordingRun =
  /^\/student\/(practice|follow-along)\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\/?$/;

export function PracticeDocumentBoundary({
  children
}: {
  children: ReactNode;
}) {
  const isRecordingRoute = recordingRun.test(usePathname() ?? "");
  const [isRecordingDocument] = useState(isRecordingRoute);
  const needsDocument = isRecordingDocument !== isRecordingRoute;

  // An App Router transition cannot change the policy of the current document.
  useLayoutEffect(() => {
    if (needsDocument) location.reload();
  }, [needsDocument]);

  return needsDocument ? null : children;
}
