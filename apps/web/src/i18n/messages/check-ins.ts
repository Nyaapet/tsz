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
    monthly: [
      "已打卡 {{count}} 天",
      "已打卡 {{count}} 天",
      "{{count}} days checked in"
    ],
    rests: ["休息 {{count}} 天", "休息 {{count}} 天", "{{count}} rest days"],
    remaining: [
      "今日还差 {{count}} 题",
      "今日還差 {{count}} 題",
      "{{count}} questions left today"
    ],
    not_started: [
      "今天有 {{count}} 题",
      "今天有 {{count}} 題",
      "{{count}} questions today"
    ],
    answered: [
      "已答 {{answered}} / {{total}} 题",
      "已答 {{answered}} / {{total}} 題",
      "Answered {{answered}} / {{total}}"
    ],
    finished: [
      "已完成 {{count}} 题",
      "已完成 {{count}} 題",
      "{{count}} questions completed"
    ],
    today_done: ["今日已打卡", "今日已打卡", "Checked in today"],
    today_rest: ["今天休息", "今天休息", "Rest day today"],
    no_tasks: ["今天没有每日任务", "今天沒有每日任務", "No daily tasks today"],
    neutral: [
      "休息日不增加也不中断连续天数",
      "休息日不增加也不中斷連續天數",
      "Rest days keep your streak unchanged."
    ],
    first: ["今天开始打卡", "今天開始打卡", "Start your streak today"],
    start_hint: [
      "完成今天的每日任务即可打卡",
      "完成今天的每日任務即可打卡",
      "Finish today's daily tasks to check in."
    ],
    next_streak: [
      "今天完成后将达到 {{count}} 天",
      "今天完成後將達到 {{count}} 天",
      "Finish today for a {{count}}-day streak."
    ],
    week: [
      "已连续打卡一周，明天继续！",
      "已連續打卡一週，明天繼續！",
      "A full week! Keep it up tomorrow."
    ],
    done_hint: [
      "今天的每日任务已全部完成",
      "今天的每日任務已全部完成",
      "All daily tasks completed today."
    ],
    go: ["去我的任务", "前往我的任務", "Go to my tasks"],
    detail: ["查看明细", "檢視明細", "View details"],
    pending: ["待完成", "待完成", "To do"],
    rules: ["打卡规则", "打卡規則", "Check-in rules"],
    earn_title: ["怎样算打卡成功？", "怎樣算打卡成功？", "How do I check in?"],
    earn: [
      "完成当天所有个人和班级每日任务即可自动打卡。按有效作答计数，不要求全部答对。",
      "完成當天所有個人和班級每日任務即可自動打卡。按有效作答計數，不要求全部答對。",
      "Complete all personal and class daily tasks to check in automatically. Valid answers count even when incorrect."
    ],
    time_title: [
      "每天什么时候结算？",
      "每天什麼時候結算？",
      "When does a new day start?"
    ],
    changes: [
      "当天收到新任务后，进度会重新计算。",
      "當天收到新任務後，進度會重新計算。",
      "New daily tasks can change today’s progress."
    ],
    streak_title: [
      "连续天数怎么算？",
      "連續天數怎麼算？",
      "How does my streak work?"
    ],
    streak_rule: [
      "休息日不增加也不中断连续天数。有每日任务且到截止时间仍未完成，连续天数才会中断。",
      "休息日不增加也不中斷連續天數。有每日任務且到截止時間仍未完成，連續天數才會中斷。",
      "Rest days keep your streak unchanged. Your streak ends if you leave daily tasks unfinished at the deadline."
    ],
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
  {
    monthly: { parameter: "count", one: "{{count}} day checked in" },
    rests: { parameter: "count", one: "{{count}} rest day" },
    remaining: { parameter: "count", one: "{{count}} question left today" },
    not_started: { parameter: "count", one: "{{count}} question today" },
    finished: { parameter: "count", one: "{{count}} question completed" },
    days: { parameter: "count", one: "day" }
  }
);
