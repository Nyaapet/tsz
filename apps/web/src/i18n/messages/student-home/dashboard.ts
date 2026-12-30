import { defineWebMessages } from "../../catalog";
export const webStudentHomeDashboard = /* @__PURE__ */ defineWebMessages(
  "webStudentHomeDashboard",
  {
    free: ["自由练习", "自由練習", "Free practice"],
    back_free: ["返回自由练习", "返回自由練習", "Back to free practice"],
    tasks_link: ["我的任务", "我的任務", "My tasks"],
    switch_list: ["切换词表", "切換詞表", "Switch list"],
    check_new: ["检查更新", "檢查更新", "Check for updates"],
    no_cards: [
      "{{level}} 及以下暂时没有可练的单词。可以先做任务。",
      "{{level}} 及以下暫時沒有可練的單字。可以先做任務。",
      "No words available at {{level}} or below yet. You can still work on tasks."
    ],
    lower_list: [
      "{{account}} 暂无可练题目，先练 {{current}}。",
      "{{account}} 暫無可練題目，先練 {{current}}。",
      "No questions for {{account}} yet. Practise {{current}} for now."
    ],
    review_mode: ["循环巩固", "循環鞏固", "Review mode"],
    practice_anytime: [
      "随时可以切换词表，进度分别保存。",
      "隨時可以切換詞表，進度分別儲存。",
      "Switch lists anytime. Progress is saved for each one."
    ],
    recommended: ["当前等级", "目前等級", "Your level"],
    system_list: ["系统词表", "系統詞表", "System lists"],
    practiced: [
      "已练 {{done}} / {{total}} 词",
      "已練 {{done}} / {{total}} 詞",
      "{{done}} / {{total}} words"
    ],
    pick_meaning: [
      "选出单词在句中的意思",
      "選出單字在句中的意思",
      "Choose the meaning in this sentence"
    ],
    hit: ["回答正确", "回答正確", "Correct"],
    miss: ["回答错误", "回答錯誤", "Incorrect"],
    solution: [
      "正确答案 {{answer}}",
      "正確答案 {{answer}}",
      "Answer · {{answer}}"
    ],
    next_word: ["下一题", "下一題", "Next"],
    pause_next: ["暂停自动换题", "暫停自動換題", "Pause auto-advance"],
    resume_next: ["继续自动换题", "繼續自動換題", "Resume auto-advance"],
    listen_sentence: ["播放例句", "播放例句", "Play sentence"],
    no_speech: [
      "设备没有对应口音的本地语音",
      "裝置沒有對應口音的本機語音",
      "No local voice for this accent"
    ],
    practice_changed: [
      "当前题目或答题进度已变化，请重新加载。",
      "目前題目或答題進度已變更，請重新載入。",
      "This question or your progress has changed. Reload to continue."
    ],
    sync_failed: [
      "练习进度同步失败，请重新加载。",
      "練習進度同步失敗，請重新載入。",
      "Could not sync your progress. Reload to try again."
    ],
    reload: ["重新加载", "重新載入", "Reload"],
    starter: ["英语启蒙", "英語啟蒙", "First words"],
    bridge: ["A1 入门", "A1 入門", "Getting started with A1"],
    lesson_count: [
      "已学 {{done}} / {{total}} 组",
      "已學 {{done}} / {{total}} 組",
      "{{done}} / {{total}} groups completed"
    ],
    read_first: [
      "先听一遍，再选出每个词的意思。",
      "先聽一遍，再選出每個單字的意思。",
      "Listen first, then choose what each word means."
    ],
    listen: ["听一遍", "聽一遍", "Listen"],
    stop_audio: ["停止播放", "停止播放", "Stop"],
    no_voice: [
      "设备没有可用的本地语音。可以先看单词和释义，再开始练习。",
      "裝置沒有可用的本機語音。可以先看單字和釋義，再開始練習。",
      "Local speech is unavailable. Read the words and meanings before practising."
    ],
    start_intro: ["开始单选练习", "開始單選練習", "Start multiple choice"],
    resume_intro: ["继续本组练习", "繼續本組練習", "Resume this group"],
    due_intro: ["复习上一组", "複習上一組", "Review a group"],
    new_intro: ["学习新词", "學習新詞", "Learn new words"],
    done_intro: [
      "已学完当前课程，到期后可以回来复习。",
      "已學完目前課程，到期後可以回來複習。",
      "You’ve finished these groups. Come back when your review is due."
    ],
    try_intro: [
      "暂时没有可练的内容，请重新检查。",
      "暫時沒有可練習的內容，請重新檢查。",
      "No lessons are available right now. Please check again."
    ],
    lesson_load_error: [
      "课程加载失败，请检查网络后重试。",
      "課程載入失敗，請檢查網路後重試。",
      "Couldn’t load lessons. Check your connection and try again."
    ],
    refresh_intro: ["重新检查", "重新檢查", "Check again"],
    changed_intro: [
      "本组暂时无法开始，请刷新课程后重试。",
      "本組暫時無法開始，請重新整理課程後重試。",
      "This group cannot start right now. Refresh the course and try again."
    ],
    learning_home: ["学习首页", "學習首頁", "Learning home"],
    you_need_a_student_role_to_use_the_learning_home: [
      "需要学生身份才能使用学习首页。",
      "需要學生身份才能使用學習首頁。",
      "You need a student role to use the learning home."
    ],
    go_to_website_home: ["返回网站首页", "返回網站首頁", "Go to website home"],
    v0_v1_word_lists: [
      "{{v0}} · {{v1}} 个词表",
      "{{v0}} · {{v1}} 個詞表",
      "{{v0}} · {{v1}} word lists"
    ],
    loading_learning_tasks: [
      "正在读取学习任务…",
      "正在讀取學習任務…",
      "Loading learning tasks…"
    ],
    could_not_load_learning_tasks_try_again: [
      "学习任务读取失败，请重试。",
      "學習任務讀取失敗，請重試。",
      "Could not load learning tasks. Try again."
    ],
    reload_image: ["重新读取", "重新讀取", "Reload image"],
    continue_this_round: ["继续这一轮", "繼續這一輪", "Continue this round"],
    round_completed: ["本轮已完成", "本輪已完成", "Round completed"],
    your_learning_tasks: [
      "你的学习任务",
      "你的學習任務",
      "Your learning tasks"
    ],
    confirmed_across_days: [
      "已跨天确认",
      "已跨天確認",
      "Confirmed across days"
    ],
    covered_this_cycle: ["本轮已覆盖", "本輪已覆蓋", "Covered this cycle"],
    answered_this_round: ["本轮已答", "本輪已答", "Answered this round"],
    progress_this_round: [
      "本轮答题进度",
      "本輪答題進度",
      "Progress this round"
    ],
    continue_practice: ["继续练习", "繼續練習", "Continue practice"],
    view_records: ["查看记录", "檢視記錄", "View records"],
    view_task: ["查看任务", "檢視任務", "View task"],
    start_with_your_first_learning_task: [
      "从第一份学习任务开始",
      "從第一份學習任務開始",
      "Start with your first learning task"
    ],
    choose_word_lists_and_create_a_task_that_suits_you: [
      "选择想学的词表，创建适合自己的任务。",
      "選擇想學的詞表，建立適合自己的任務。",
      "Choose word lists and create a task that suits you."
    ],
    create_learning_task: [
      "创建学习任务",
      "建立學習任務",
      "Create learning task"
    ],
    view_all_tasks: ["查看全部任务", "檢視全部任務", "View all tasks"],
    browse_word_list_library: [
      "浏览词库广场",
      "瀏覽詞庫廣場",
      "Browse word list library"
    ],
    answered_today_v0_v1: [
      "今日已答 {{v0}}/{{v1}} 题",
      "今日已答{{v0}}/{{v1}} 題",
      "Answered today: {{v0}}/{{v1}}"
    ],
    v0_v1_questions: [
      " {{v0}}/{{v1}} 题",
      " {{v0}}/{{v1}} 題",
      " {{v0}}/{{v1}} questions"
    ],
    v0_questions: [" /{{v0}} 题", " /{{v0}} 題", " /{{v0}} questions"],
    archived: ["已归档", "已歸檔", "Archived"],
    plan_ended: ["计划已结束", "計劃已結束", "Plan ended"],
    not_started: ["尚未开始", "尚未開始", "Not started"],
    completed_today: ["今日已完成", "今日已完成", "Completed today"],
    source_blocked: ["来源阻塞", "來源阻塞", "Source blocked"],
    ready_to_learn: ["可以学习", "可以學習", "Ready to learn"],
    waiting_for_the_next_review: [
      "等待下次复习",
      "等待下次複習",
      "Waiting for the next review"
    ],
    daily_task: ["每日任务", "每日任務", "Daily task"],
    long_term_task: ["长期任务", "長期任務", "Long-term task"]
  } as const,
  {},
  {
    v0_v1_word_lists: {
      parameter: "v1",
      one: "{{v0}} · {{v1}} word list"
    },
    v0_v1_questions: {
      parameter: "v1",
      one: " {{v0}}/{{v1}} question"
    },
    v0_questions: {
      parameter: "v0",
      one: " /{{v0}} question"
    }
  }
);
