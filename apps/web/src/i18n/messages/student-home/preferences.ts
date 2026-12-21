import { defineWebMessages } from "../../catalog";
export const webStudentHomePreferences = /* @__PURE__ */ defineWebMessages(
  "webStudentHomePreferences",
  {
    upgrade: ["升入 A1", "升入 A1", "Move up to A1"],
    confirm_upgrade: ["确认升入 A1", "確認升入 A1", "Confirm move to A1"],
    cancel_upgrade: ["取消", "取消", "Cancel"],
    upgrade_effect: [
      "新计划将使用 A1，现有计划、作业和复习记录都会保留。确认后不能自行退回启蒙级。",
      "新計畫將使用 A1，現有計畫、作業和複習記錄都會保留。確認後不能自行退回啟蒙級。",
      "New plans will use A1. Existing plans, assignments and reviews stay in place. You cannot switch back to Pre-A1 yourself."
    ],
    upgrade_failed: [
      "未能确认晋级结果，请刷新后重试。",
      "無法確認晉級結果，請重新整理後重試。",
      "Could not confirm the result. Refresh and try again."
    ],
    upgrade_done: [
      "已升入 A1，去学习首页开始练习",
      "已升入 A1，前往學習首頁開始練習",
      "You’re now at A1. Go to your learning home"
    ],
    loading_learning_preferences: [
      "正在读取学习偏好…",
      "正在讀取學習偏好…",
      "Loading learning preferences…"
    ],
    could_not_load_learning_preferences_try_again: [
      "学习偏好读取失败，请重试。",
      "學習偏好讀取失敗，請重試。",
      "Could not load learning preferences. Try again."
    ],
    retry: ["重试", "重試", "Retry"],
    complete_learning_settings: [
      "完成学习设置",
      "完成學習設定",
      "Complete learning settings"
    ],
    english_preference: ["英美偏好", "英美偏好", "English preference"],
    british_english: ["英式英语", "英式英語", "British English"],
    american_english: ["美式英语", "美式英語", "American English"],
    current_level: ["当前难度：", "當前難度：", "Current level: "],
    your_level_was_confirmed_on_another_page_close_and_reopen_settings: [
      "难度已在其他页面确认，请关闭并重新打开设置。",
      "難度已在其他頁面確認，請關閉並重新開啟設定。",
      "Your level was confirmed on another page. Close and reopen settings."
    ],
    could_not_save_try_again: [
      "保存失败，请重试。",
      "儲存失敗，請重試。",
      "Could not save. Try again."
    ],
    english_preference_saved: [
      "英美偏好已保存",
      "英美偏好已儲存",
      "English preference saved"
    ],
    saving: ["保存中…", "儲存中…", "Saving…"],
    save_learning_preferences: [
      "保存学习偏好",
      "儲存學習偏好",
      "Save learning preferences"
    ]
  } as const,
  {},
  {}
);
