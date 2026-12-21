"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useState, type ReactNode } from "react";

import { recordingRun } from "@/lib/site";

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
