import { partsOfSpeech } from "@/features/practice/parts-of-speech";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";

export function SpellingPart({ code }: { code?: string }) {
  const task = useWebText(webTask);
  const follow = useWebText(webFollowAlong);
  if (!code) return null;
  const standard = partsOfSpeech.find((tag) => tag === code);
  function label() {
    if (standard) return follow(`webFollowAlong:${standard}`);
    if (code === "phrase_noun" || code === "phrase_verb")
      return task(`webTask:${code}`);
    return code?.startsWith("phrase_") ? task("webTask:phrase") : code;
  }
  return <span className="word-part">{label()}</span>;
}
