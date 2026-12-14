import { defineWebMessages } from "../../catalog";

export const webWordProgress = /* @__PURE__ */ defineWebMessages(
  "webWordProgress",
  {
    data: ["学习数据", "學習資料", "Learning data"],
    fold: ["收起数据", "收起資料", "Hide data"],
    loading: [
      "正在读取学习数据…",
      "正在讀取學習資料…",
      "Loading learning data…"
    ],
    next: ["下一页", "下一頁", "Next page"],
    previous: ["上一页", "上一頁", "Previous page"],
    overview: ["我的练习", "我的練習", "My practice"],
    words: ["练习进度", "練習進度", "Words practised"],
    senses: ["学习进度", "學習進度", "Meanings studied"],
    accuracy: ["正确率", "正確率", "Accuracy"],
    short_word_count: [
      "{{done}}/{{total}} 词",
      "{{done}}/{{total}} 詞",
      "{{done}}/{{total}} words"
    ],
    short_sense_count: [
      "{{done}}/{{total}} 词义",
      "{{done}}/{{total}} 詞義",
      "{{done}}/{{total}} meanings"
    ],
    short_correct_count: [
      "{{done}}/{{total}} 题",
      "{{done}}/{{total}} 題",
      "{{done}}/{{total}} graded"
    ],
    word_count: [
      "{{done}} / {{total}} 个词",
      "{{done}} / {{total}} 個詞",
      "Words · {{done}} / {{total}}"
    ],
    sense_count: [
      "{{done}} / {{total}} 个词义",
      "{{done}} / {{total}} 個詞義",
      "Meanings · {{done}} / {{total}}"
    ],
    correct_count: [
      "答对 {{done}} / {{total}} 题",
      "答對 {{done}} / {{total}} 題",
      "Correct · {{done}} / {{total}}"
    ],
    details: ["单词进度", "單字進度", "Word progress"],
    reading: ["词表内容", "詞表內容", "Word list"],
    word: ["单词", "單字", "Word"],
    rules: ["统计说明", "統計說明", "How progress works"],
    description: [
      "按本词表可练的单词和词义统计。每个词和词义只计一次，答错也计入进度。独立跟读只计入单词练习。正确率按已判定的题目计算，包含重练。跳过不计。",
      "按本詞表可練的單字和詞義統計。每個單字和詞義只計一次，答錯也計入進度。獨立跟讀只計入單字練習。正確率按已判定的題目計算，包含重練。跳過不計。",
      "Each available word and meaning counts once, even after an incorrect answer. Standalone read-aloud practice counts towards words only. Accuracy includes all graded attempts, including retries. Skips are excluded."
    ],
    not_started: ["未练习", "未練習", "Not started"],
    no_results: ["暂无判定结果", "暫無判定結果", "No graded attempts"],
    no_grade: ["未判定", "未判定", "Ungraded"],
    unavailable: ["暂无可练内容", "暫無可練內容", "No practice available"],
    failed: [
      "暂时无法读取练习进度",
      "暫時無法讀取練習進度",
      "Could not load progress"
    ],
    retry: ["重试加载进度", "重試載入進度", "Retry loading progress"],
    spelling: ["拼写", "拼寫", "Spelling"],
    single_choice: ["单选", "單選", "Single choice"],
    multi_select: ["多选", "多選", "Multiple choice"],
    translation: ["翻译", "翻譯", "Translation"],
    follow_along: ["跟读", "跟讀", "Read aloud"],
    pronunciation: ["单词发音", "單字發音", "Pronunciation"],
    attempts: ["已练 {{count}} 题", "已練 {{count}} 題", "Attempts · {{count}}"]
  }
);
