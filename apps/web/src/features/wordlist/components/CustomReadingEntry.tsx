import type { ReactNode } from "react";
import { useWebText } from "@/i18n/client";
import { webWordlistDetail } from "@/i18n/messages/wordlist/detail";
export function CustomReadingEntry({
  word,
  full,
  simple,
  speaking,
  children
}: {
  word: { word: string; definition: string };
  full: boolean;
  simple: boolean;
  speaking?: boolean;
  children?: ReactNode;
}) {
  const uiText = useWebText(webWordlistDetail);
  return (
    <tr>
      <td className="sticky left-0 z-10 border-r border-border/60 bg-surface">
        <h2 className="tsz-words break-words text-xl font-bold tracking-tight">
          {word.word}
        </h2>
        {children}
        <p className="mt-2 text-xs text-foreground-muted">
          {uiText("webWordlistDetail:custom_entry")}
        </p>
      </td>
      <td />
      {full && (
        <>
          <td />
          <td />
        </>
      )}
      <td
        data-definition
        data-speaking={speaking ? "" : undefined}
        className="whitespace-pre-wrap data-[speaking]:font-semibold data-[speaking]:text-primary"
      >
        {word.definition}
      </td>
      {!simple && <td />}
    </tr>
  );
}
