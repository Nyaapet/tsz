import { defineWebMessages } from "../catalog";

export const webCheckIns = /* @__PURE__ */ defineWebMessages(
  "webCheckIns",
  {
    student_required: [
      "查看打卡记录需要学生身份。",
      "檢視打卡記錄需要學生身分。",
      "A student account is required to view check-ins."
    ],
    streak: ["当前连续打卡", "目前連續打卡", "Current streak"],
    monthly: ["本月打卡", "本月打卡", "Check-ins this month"],
    days: ["天", "天", "days"],
    previous: ["上个月", "上個月", "Previous month"],
    next: ["下个月", "下個月", "Next month"],
    current: ["回到本月", "回到本月", "Current month"],
    today: ["今天", "今天", "Today"],
    completed: ["已完成", "已完成", "Completed"],
    incomplete: ["未完成", "未完成", "Incomplete"],
    in_progress: ["进行中", "進行中", "In progress"],
    rest: ["休息日", "休息日", "Rest day"],
    unrecorded: ["无记录", "無記錄", "No record"],
    day_rule: [
      "学习日从北京时间凌晨 4 点开始。",
      "學習日從北京時間凌晨 4 點開始。",
      "Each learning day starts at 04:00 Beijing time."
    ],
    rest_rule: [
      "当天没有每日任务，连续打卡天数保持不变。",
      "當天沒有每日任務，連續打卡天數保持不變。",
      "No daily tasks were due. Your streak stays the same."
    ],
    loading: ["正在读取打卡记录…", "正在讀取打卡記錄…", "Loading check-ins…"],
    failed: [
      "打卡记录加载失败。",
      "打卡記錄載入失敗。",
      "Could not load check-ins."
    ],
    retry: ["重试", "重試", "Retry"],
    questions: ["已答题量", "已答題量", "Questions answered"],
    tasks: ["当日任务", "當日任務", "Daily tasks"],
    class: ["班级任务", "班級任務", "Class task"],
    personal: ["个人任务", "個人任務", "Personal task"]
  },
  {},
  { days: { parameter: "count", one: "day" } }
);
