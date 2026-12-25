import { defineWebMessages } from "../../catalog";

export const webWordProgress = /* @__PURE__ */ defineWebMessages(
  "webWordProgress",
  {
    dictation: ["听写", "聽寫", "Dictation"],
    skill_mastered: ["已掌握", "已掌握", "Mastered"],
    skill_weak: ["待巩固", "待鞏固", "Needs practice"],
    skill_learning: ["待复习", "待複習", "Review pending"],
    filter: ["练习状态", "練習狀態", "Practice status"],
    all_words: ["全部", "全部", "All"],
    done: ["已练习", "已練習", "Practised"],
    todo: ["未练习", "未練習", "Not practised"],
    data: ["学习数据", "學習資料", "Learning data"],
    more: ["加载更多单词", "載入更多單字", "Load more words"],
    restricted: [
      "当前无法查看此词表的学习数据",
      "目前無法查看此詞表的學習資料",
      "Learning data is unavailable for this word list."
    ],
    loading: [
      "正在读取学习数据…",
      "正在讀取學習資料…",
      "Loading learning data…"
    ],
    overview: ["我的练习", "我的練習", "My practice"],
    scope: [
      "共 {{total}} 个词条，{{eligible}} 个可练",
      "共 {{total}} 個詞條，{{eligible}} 個可練",
      "Total entries: {{total}} · Eligible for practice: {{eligible}}"
    ],
    no_targets: [
      "本词表暂无可计入进度的练习。旧版词库的词条仅供阅读，自定义词需要不含答案的中文释义才能用于拼写练习。",
      "本詞表暫無可計入進度的練習。舊版詞庫的詞條僅供閱讀，自定義詞需要不含答案的中文釋義才能用於拼寫練習。",
      "No exercises count towards progress yet. Legacy entries are for reading only. Custom words need a Chinese definition that does not reveal the answer."
    ],
    empty_list: [
      "词表中还没有词条",
      "詞表中還沒有詞條",
      "This word list is empty."
    ],
    excluded: ["不计入练习进度", "不計入練習進度", "Excluded from progress"],
    words: ["单词练习进度", "單字練習進度", "Words practised"],
    meanings: ["词义进度", "詞義進度", "Meanings studied"],
    accuracy: ["正确率", "正確率", "Accuracy"],
    word_count: [
      "{{done}} / {{total}} 个词",
      "{{done}} / {{total}} 個詞",
      "Words · {{done}} / {{total}}"
    ],
    meaning_count: [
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
      "按本词表可练的单词和词义统计。每个词和词义只计一次，答错也计入进度。独立跟读只计入单词练习。正确率按已判定的题目计算，包含重练。多选覆盖多个词义，整题只计一次。主动选择不会按未答对计算，未判定题不计入正确率。",
      "按本詞表可練的單字和詞義統計。每個單字和詞義只計一次，答錯也計入進度。獨立跟讀只計入單字練習。正確率按已判定的題目計算，包含重練。多選涵蓋多個詞義，整題只計一次。主動選擇不會按未答對計算，未判定題不計入正確率。",
      "Each available word and meaning counts once, even after an incorrect answer. Standalone read-aloud practice counts towards words only. Accuracy includes all graded attempts, including retries. A multi-select question counts once across all its meanings. Choosing “I don’t know” counts as incorrect. Ungraded answers are excluded."
    ],
    not_started: ["未练习", "未練習", "Not started"],
    no_results: ["暂无判定结果", "暫無判定結果", "No graded attempts"],
    no_grade: ["未判定", "未判定", "Ungraded"],
    no_meanings: ["暂无可练词义", "暫無可練詞義", "No eligible meanings"],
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
