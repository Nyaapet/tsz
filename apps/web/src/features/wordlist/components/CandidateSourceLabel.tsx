import type { WordlistCandidate } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webWordlistEditor } from "@/i18n/messages/wordlist/editor";

/** Only distinguish libraries when candidates with the same display name coexist. */
function CandidateSourceLabel({
  candidate,
  candidates
}: {
  candidate: WordlistCandidate;
  candidates: WordlistCandidate[];
}) {
  const text = useWebText(webWordlistEditor);
  if (
    !candidate.source_library ||
    !candidates.some(
      (other) =>
        other.source_library &&
        other.source_library !== candidate.source_library &&
        other.label.toLowerCase() === candidate.label.toLowerCase()
    )
  )
    return null;
  return (
    <span className="ml-2 text-sm text-foreground-muted">
      {text(
        candidate.source_library === "lexicon_next"
          ? "webWordlistEditor:new_lexicon"
          : "webWordlistEditor:legacy_lexicon"
      )}
    </span>
  );
}

export function CandidateText({
  candidate,
  candidates,
  imported = false
}: {
  candidate: WordlistCandidate;
  candidates: WordlistCandidate[];
  imported?: boolean;
}) {
  return (
    <>
      <span className="max-w-full min-w-0 break-words sm:shrink-0 sm:max-w-[50%]">
        <span className="tsz-words font-medium">{candidate.label}</span>
        <CandidateSourceLabel candidate={candidate} candidates={candidates} />
      </span>
      {candidate.glosses.length > 0 && (
        <span className="line-clamp-2 max-w-full min-w-0 break-words text-sm font-normal text-foreground-muted sm:line-clamp-none">
          {imported && <span className="hidden sm:inline">· </span>}
          {candidate.glosses.join("；")}
        </span>
      )}
    </>
  );
}
