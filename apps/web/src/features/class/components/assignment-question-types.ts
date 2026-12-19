import type { ClassQuestionTypeV2 } from "@tsz/types";
import { localText } from "@/i18n/catalog";
import { webClass } from "@/i18n/messages/class";
import { webTask } from "@/i18n/messages/task";

export const assignmentQuestionTypes = {
  dictation: [
    localText(webTask, "webTask:dictation"),
    localText(webClass, "webClass:dictation_hint")
  ],
  single_choice: [
    localText(webTask, "webTask:multiple_choice"),
    localText(webTask, "webTask:read_english_choose_chinese")
  ],
  multi_select: [
    localText(webTask, "webTask:multi_select"),
    localText(webTask, "webTask:choose_all_meanings")
  ],
  spelling: [
    localText(webTask, "webTask:spelling"),
    localText(webTask, "webTask:read_chinese_write_english")
  ],
  follow_along: [
    localText(webTask, "webTask:follow_along"),
    localText(webTask, "webTask:listen_and_read_aloud")
  ],
  translation: [
    localText(webTask, "webTask:translation"),
    localText(webTask, "webTask:translate_chinese_into_english")
  ]
} satisfies Record<ClassQuestionTypeV2, readonly [unknown, unknown]>;
