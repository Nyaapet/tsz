import { localText, type LocalText } from "@/i18n/catalog";
import { webPlacement } from "@/i18n/messages/placement";
import type { Band } from "./types";

export const vocabularyRangeMessages: Record<Band, LocalText> = {
  A1: localText(webPlacement, "webPlacement:about_500_1_000_words"),
  A2: localText(webPlacement, "webPlacement:about_1_000_2_000_words"),
  B1: localText(webPlacement, "webPlacement:about_2_000_3_000_words"),
  B2: localText(webPlacement, "webPlacement:about_3_000_4_500_words"),
  C1: localText(webPlacement, "webPlacement:about_4_500_8_000_words"),
  C2: localText(webPlacement, "webPlacement:8_000_words")
};
