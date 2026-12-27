import { defineWebMessages } from "../catalog";
export const webTask = /* @__PURE__ */ defineWebMessages(
  "webTask",
  {
    board_today: ["今日学习", "今日學習", "Today"],
    board_completed_tasks: ["已完成任务", "已完成任務", "Tasks completed"],
    board_resume: [
      "继续上次学习",
      "繼續上次學習",
      "Pick up where you left off"
    ],
    board_next: ["接下来", "接下來", "Up next"],
    board_next_action: ["开始下一项", "開始下一項", "Start next task"],
    board_optional: ["可选练习", "可選練習", "Optional practice"],
    board_others: ["其他待办", "其他待辦", "Other tasks"],
    board_collection: ["全部任务", "全部任務", "All tasks"],
    board_all: ["全部", "全部", "All"],
    board_class: ["班级", "班級", "Class"],
    board_personal: ["个人", "個人", "Personal"],
    board_history: ["历史与归档", "歷史與歸檔", "History and archive"],
    board_current: ["当前任务", "目前任務", "Current tasks"],
    board_pending: ["待完成", "待完成", "Pending"],
    board_empty: [
      "暂无符合条件的任务",
      "暫無符合條件的任務",
      "No matching tasks"
    ],
    board_done: [
      "今天的任务已完成",
      "今天的任務已完成",
      "All daily tasks completed"
    ],
    board_free: [
      "今日暂无固定任务",
      "今日暫無固定任務",
      "No daily tasks today"
    ],
    board_idle: ["暂无可练任务", "暫無可練任務", "No tasks ready to practise"],
    board_review: ["开始复习", "開始複習", "Review"],
    board_wait: ["等待复习", "等待複習", "Next review"],
    board_details: ["查看详情", "查看詳情", "Details"],
    board_reason: ["查看原因", "查看原因", "View reason"],
    board_practice: ["自主练习", "自主練習", "Independent practice"],
    board_due: ["今天截止", "今天截止", "Due today"],
    board_end: ["截止", "截止", "Due"],
    board_remaining: ["剩余", "剩餘", "Remaining"],
    board_questions: ["题", "題", "questions"],
    board_meanings: ["个词义", "個詞義", "meanings"],
    board_words: ["个词", "個詞", "words"],
    starter_return: ["返回课程", "返回課程", "Back to course"],
    board_back: ["返回我的任务", "返回我的任務", "Back to my tasks"],
    board_schedule: ["查看安排", "查看安排", "Schedule"],
    board_streak: ["连续打卡", "連續打卡", "Streak"],
    board_scope: ["任务来源", "任務來源", "Task source"],
    board_more: ["查看全部", "查看全部", "View all"],
    board_day: ["天", "天", "days"],
    board_partial: [
      "部分内容不可用",
      "部分內容無法使用",
      "Some content unavailable"
    ],
    detail_new: ["未学习", "未學習", "New"],
    detail_learning: ["待巩固", "待鞏固", "Learning"],
    detail_confirmed: ["已确认", "已確認", "Confirmed"],
    detail_schedule: ["学习安排与规则", "學習安排與規則", "Schedule and rules"],
    skill_preview: [
      "本次 {{v0}} 题 · 共 {{v1}} 个考点",
      "本次 {{v0}} 題 · 共 {{v1}} 個考點",
      "{{v0}} questions · {{v1}} goals in scope"
    ],
    skill_reconfirm_help: [
      "更新来源将结束未完成的批次，保留作答历史。内容不变的能力项保留进度和复习日期，内容有变的需要重新练习。",
      "更新來源將結束未完成的批次，保留作答歷史。內容不變的能力項保留進度和複習日期，內容有變的需要重新練習。",
      "Updating sources ends the unfinished batch and keeps your answers. Unchanged skills keep their progress and review dates. Changed skills require new practice."
    ],
    skill_reconfirm: [
      "可重新确认 {{v0}} 项能力，其中 {{v1}} 项内容有变。仍不可用 {{v2}} 项。",
      "可重新確認 {{v0}} 項能力，其中 {{v1}} 項內容有變。仍不可用 {{v2}} 項。",
      "{{v0}} skills can be refreshed, including {{v1}} with changed content. {{v2}} remain unavailable."
    ],
    skill_units: ["项能力", "項能力", "skills"],
    skill_legacy_continue: [
      "继续上次练习（旧版）",
      "繼續上次練習（舊版）",
      "Continue previous practice (legacy)"
    ],
    skill_confirmed_summary: [
      "已跨天确认 {{v0}}/{{v1}} 项能力",
      "已跨天確認 {{v0}}/{{v1}} 項能力",
      "Skills confirmed across days: {{v0}}/{{v1}}"
    ],
    skill_scope: [
      "同一考点的辨义和拼写分别记录进度。",
      "同一考點的辨義和拼寫分別記錄進度。",
      "Recognition and spelling are tracked separately for each goal."
    ],
    skill_translation_mixed_unavailable: [
      "暂时不能同时练习跟读和翻译，请取消勾选跟读或翻译。",
      "暫時不能同時練習跟讀和翻譯，請取消勾選跟讀或翻譯。",
      "Reading aloud and translation cannot be combined right now. Deselect one to continue."
    ],
    skill_usage_missing: [
      "首答未展示目标用法",
      "首答未展示目標用法",
      "Your first answer didn’t demonstrate the target usage."
    ],
    skill_usage_uncertain: [
      "目标用法暂未判定",
      "目標用法暫未判定",
      "Target usage not assessed"
    ],
    skill_translation_scope: [
      "翻译首答按译意计分，目标用法单独记录。提示后可以改写一次。",
      "翻譯首答按譯意計分，目標用法單獨記錄。提示後可以改寫一次。",
      "Your first translation is scored for meaning. Target usage is tracked separately, with one rewrite after a hint."
    ],
    skill_no_grades: ["暂无可判结果", "暫無可判結果", "No graded answers yet"],
    skill_translation: [
      "翻译 · 首答达意 {{v0}} · 独立用词 {{v1}} · 提示后用词 {{v2}}",
      "翻譯 · 首答達意 {{v0}} · 獨立用詞 {{v1}} · 提示後用詞 {{v2}}",
      "Translation · Meaning correct {{v0}} · Independent use {{v1}} · With a hint {{v2}}"
    ],
    skill_ungraded: [
      "暂未判定 {{v0}} 题",
      "暫未判定 {{v0}} 題",
      "Unassessed {{v0}}"
    ],
    skill_choice_sentence: [
      "根据例句选择正确释义",
      "根據例句選擇正確釋義",
      "Choose the meaning that fits the sentence"
    ],
    skill_choice_structure: [
      "根据结构选择正确释义",
      "根據結構選擇正確釋義",
      "Choose the meaning that fits the structure"
    ],
    phrase_verb: ["动词短语", "動詞短語", "Verb phrase"],
    phrase_noun: ["名词短语", "名詞短語", "Noun phrase"],
    phrase: ["短语", "短語", "Phrase"],
    dictation: ["听写", "聽寫", "Dictation"],
    dictation_option: [
      "听录音填空，单独练习",
      "聽錄音填空，單獨練習",
      "Fill the gap by ear. Practise separately."
    ],
    readiness_missing_dictation_audio: [
      "缺少符合当前等级和口音的听写录音，请换词表或题型。",
      "缺少符合目前等級和口音的聽寫錄音，請換詞表或題型。",
      "No dictation audio matches your level and accent. Choose another word list or question type."
    ],
    dictation_scope: [
      "听完整录音，只写空缺部分。重播不计提示，听写进度单独记录。",
      "聽完整錄音，只寫空缺部分。重播不計提示，聽寫進度單獨記錄。",
      "Listen to the recording and write only the missing words. Replays do not count as hints. Dictation is tracked separately."
    ],
    dictation_instruction: [
      "听录音，写出空缺部分",
      "聽錄音，寫出空缺部分",
      "Listen and fill in the gap"
    ],
    dictation_play: ["播放听写录音", "播放聽寫錄音", "Play dictation audio"],
    dictation_replay: [
      "重播听写录音",
      "重播聽寫錄音",
      "Replay dictation audio"
    ],
    dictation_unavailable: [
      "当前无法练习听写，请选择其他题型。",
      "目前無法練習聽寫，請選擇其他題型。",
      "Dictation is unavailable. Choose another type."
    ],
    skill_spell: [
      "按提示写出英文",
      "按提示寫出英文",
      "Write the requested English word or phrase"
    ],
    skill_fixed_count: [
      "补练通过 {{v0}}/{{v1}}",
      "補練通過 {{v0}}/{{v1}}",
      "Corrections passed {{v0}}/{{v1}}"
    ],
    skill_rule: [
      "每组最多 10 题。补练单独记录，掌握情况在之后的复习中确认。",
      "每組最多 10 題。補練單獨記錄，掌握情況在之後的複習中確認。",
      "Up to 10 questions per group. Corrections are separate. Later reviews confirm mastery."
    ],
    skill_level: [
      "超出等级 {{v0}} 项",
      "超出等級 {{v0}} 項",
      "Above your level · {{v0}}"
    ],
    skill_context: [
      "需要语境 {{v0}} 项",
      "需要語境 {{v0}} 項",
      "Require context · {{v0}}"
    ],
    skill_unselected: [
      "未选词义 {{v0}} 项",
      "未選詞義 {{v0}} 項",
      "Outside selection · {{v0}}"
    ],
    skill_shortage: [
      "材料不足 {{v0}} 项",
      "材料不足 {{v0}} 項",
      "Insufficient material · {{v0}}"
    ],
    skill_group: ["第 {{v0}} 组", "第 {{v0}} 組", "Group {{v0}}"],
    skill_main: [
      "主练 {{v0}}/{{v1}}",
      "主練 {{v0}}/{{v1}}",
      "Main {{v0}}/{{v1}}"
    ],
    skill_independent: [
      "独立答对 {{v0}}/{{v1}}",
      "獨立答對 {{v0}}/{{v1}}",
      "Unaided {{v0}}/{{v1}}"
    ],
    skill_goals: [
      "已练 {{v0}}/{{v1}} 个考点",
      "已練 {{v0}}/{{v1}} 個考點",
      "Goals covered {{v0}}/{{v1}}"
    ],
    skill_remedies: ["开始补练", "開始補練", "Start corrections"],
    skill_remedy_done: [
      "本次补练已结束，首答成绩保留。",
      "本次補練已結束，首答成績保留。",
      "Corrections finished. Your original score is unchanged."
    ],
    skill_corrected: ["已纠正", "已糾正", "Corrected"],
    skill_cooldown: [
      "先休息一下，距上次作答 10 分钟后可再练。",
      "先休息一下，距上次作答 10 分鐘後可再練。",
      "Take a break. You can practise again 10 minutes after the last attempt."
    ],
    skill_retry: [
      "补练暂时不可用，请刷新进度后重试。",
      "補練暫時不可用，請重新整理進度後重試。",
      "Corrections are unavailable. Refresh your progress and try again."
    ],
    previous_practice: [
      "上次练习结果",
      "上次練習結果",
      "Last practice results"
    ],
    adaptive_translation_words: [
      "其中 {{v0}} 个词可练翻译",
      "其中 {{v0}} 個詞可練翻譯",
      "Translation available for {{v0}} words"
    ],
    adaptive_translation_discard: [
      "当前译文不会保存，完成确认题后显示参考句。",
      "目前的譯文不會儲存，完成確認題後顯示參考句。",
      "Your draft will be discarded. You'll see the reference after the confirmation question."
    ],
    adaptive_range: [
      "可练 {{v0}} 个词，每词 2–4 题",
      "可練 {{v0}} 個詞，每詞 2–4 題",
      "{{v0}} words · 2–4 questions per word"
    ],
    adaptive_speech: [
      "可跟读 {{v0}} 个词，每词 2 次",
      "可跟讀 {{v0}} 個詞，每詞 2 次",
      "{{v0}} words · 2 read-alouds per word"
    ],
    adaptive_resume: [
      "已完成 {{v0}} / {{v1}} 个词，剩余 {{v2}} 个词",
      "已完成 {{v0}} / {{v1}} 個詞，剩餘 {{v2}} 個詞",
      "{{v0}} / {{v1}} words completed · {{v2}} left"
    ],
    adaptive_rule: [
      "每轮打乱顺序，先独立作答，再核对答案和补练。退出后可从上次进度继续。",
      "每輪打亂順序，先獨立作答，再核對答案和補練。退出後可從上次進度繼續。",
      "Words are shuffled each round. Try each word before checking answers and practising difficult words. Resume any time."
    ],
    adaptive_weak_again: ["再练薄弱词", "再練薄弱詞", "Practise weak words"],
    adaptive_weak_list: [
      "{{v0}} · 再练薄弱词",
      "{{v0}} · 再練薄弱詞",
      "{{v0}} · Practise weak words"
    ],
    adaptive_first_count: [
      "第 1 轮 · {{v0}} / {{v1}}",
      "第 1 輪 · {{v0}} / {{v1}}",
      "Round 1 · {{v0}} / {{v1}}"
    ],
    adaptive_round: [
      "第 {{v0}} 轮 · 剩余 {{v1}} 个词",
      "第 {{v0}} 輪 · 剩餘 {{v1}} 個詞",
      "Round {{v0}} · {{v1}} words left"
    ],
    adaptive_complete: ["词表练习完成", "詞表練習完成", "Word list complete"],
    adaptive_summary: [
      "已完成 {{v0}} 个词，共作答 {{v1}} 题",
      "已完成 {{v0}} 個詞，共作答 {{v1}} 題",
      "{{v0}} words completed · {{v1}} questions answered"
    ],
    adaptive_independent: ["独立通过", "獨立通過", "Passed independently"],
    adaptive_corrected: ["练习后通过", "練習後通過", "Passed after practice"],
    adaptive_partial: ["部分通过", "部分通過", "Partially passed"],
    adaptive_weak: ["仍需练习", "仍需練習", "Needs practice"],
    adaptive_insufficient: ["证据不足", "證據不足", "Insufficient evidence"],
    adaptive_spoken: ["已跟读", "已跟讀", "Read aloud"],
    adaptive_again: ["重新练习", "重新練習", "Practise again"],
    adaptive_first: [
      "作答后先进入下一题，完成确认题后显示答案。",
      "作答後先進入下一題，完成確認題後顯示答案。",
      "Answer independently. You'll see the answer after the confirmation questions."
    ],
    spell_base_form: [
      "根据释义写出原形",
      "根據釋義寫出原形",
      "Write the base form for this meaning"
    ],
    play_usage_pronunciation: [
      "播放用法发音",
      "播放用法發音",
      "Play usage pronunciation"
    ],
    reading_strong: ["强读", "強讀", "Strong form"],
    reading_weak: ["弱读", "弱讀", "Weak form"],
    reveal_spelling_hint: [
      "显示发音提示",
      "顯示發音提示",
      "Show pronunciation hint"
    ],
    pronunciation_hint_missing: [
      "这道题暂无发音提示",
      "這道題暫無發音提示",
      "No pronunciation hint for this question"
    ],
    pronunciation_hint_retry: [
      "重试发音提示",
      "重試發音提示",
      "Retry pronunciation hint"
    ],
    multi_select: ["多选", "多選", "Select all that apply"],
    target_word: ["目标词：", "目標詞：", "Target word: "],
    choose_all_meanings: [
      "选出符合这个用法的所有释义",
      "選出符合這個用法的所有釋義",
      "Select all meanings that fit this usage"
    ],
    choose_list_meanings: [
      "选出本词表为这个词选定的全部释义",
      "選出本詞表為這個詞選定的全部釋義",
      "Select all meanings chosen for this word in this list"
    ],
    meaning_multi: [
      "用法释义多选",
      "用法釋義多選",
      "Usage and meaning selections"
    ],
    meaning_multi_spelling: [
      "用法释义多选与拼写",
      "用法釋義多選與拼寫",
      "Usage selections and spelling"
    ],
    meaning_multi_single: [
      "用法释义多选与单选",
      "用法釋義多選與單選",
      "Usage selections and single choice"
    ],
    meaning_multi_single_spelling: [
      "用法释义多选、单选与拼写",
      "用法釋義多選、單選與拼寫",
      "Usage selections, single choice and spelling"
    ],
    meaning_multi_and_follow_along: [
      "用法释义多选与跟读",
      "用法釋義多選與跟讀",
      "Usage selections and read aloud"
    ],
    meaning_multi_spelling_and_follow_along: [
      "用法释义多选、拼写与跟读",
      "用法釋義多選、拼寫與跟讀",
      "Usage selections, spelling and read aloud"
    ],
    meaning_multi_single_and_follow_along: [
      "用法释义多选、单选与跟读",
      "用法釋義多選、單選與跟讀",
      "Usage selections, single choice and read aloud"
    ],
    meaning_multi_single_spelling_and_follow_along: [
      "用法释义多选、单选、拼写与跟读",
      "用法釋義多選、單選、拼寫與跟讀",
      "Usage selections, single choice, spelling and read aloud"
    ],
    selected_correctly: ["选对：", "選對：", "Correct selections: "],
    missed_options: ["漏选：", "漏選：", "Missed: "],
    extra_options: ["误选：", "誤選：", "Incorrect selections: "],
    multi_select_unsupported: [
      "当前服务不支持多选，请调整题型。",
      "目前服務不支援多選，請調整題型。",
      "Select a different question type. This service does not support multiple selections."
    ],
    no_linked_structure: [
      "缺少可用于此词义的语法结构",
      "缺少可用於此詞義的語法結構",
      "No eligible structure is linked to this meaning"
    ],
    too_few_meanings: [
      "这个用法的正确词义不足",
      "這個用法的正確詞義不足",
      "This usage has too few distinct correct meanings"
    ],
    too_few_safe_options: [
      "可靠的错项少于两个",
      "可靠的錯項少於兩個",
      "Fewer than two reliable distractors"
    ],
    unsupported_custom_multi: [
      "自定义词缺少多选所需的用法绑定",
      "自訂詞缺少多選所需的用法綁定",
      "Custom words lack the usage links required for multiple selections"
    ],
    confirm_eligible_only: [
      "仅采用这 {{v0}} 项可练内容",
      "僅採用這 {{v0}} 項可練內容",
      "Use only these {{v0}} eligible items"
    ],
    eligible_usage_scope: [
      "{{v0}} 个目标词义 · {{v1}} 个可练 · {{v2}} 个不可用",
      "{{v0}} 個目標詞義 · {{v1}} 個可練 · {{v2}} 個不可用",
      "{{v0}} target meanings · {{v1}} eligible · {{v2}} unavailable"
    ],
    next_cycle_eligible_only: [
      "仅用可练内容开始新一轮",
      "僅用可練內容開始新一輪",
      "Start the next cycle with eligible items only"
    ],
    ink_too_short: [
      "继续书写或撤销这一笔。",
      "繼續書寫或復原這一筆。",
      "Keep writing or undo this stroke."
    ],
    ink_unavailable: [
      "手写暂不可用，请使用键盘。",
      "手寫暫不可用，請使用鍵盤。",
      "Handwriting is unavailable. Use the keyboard instead."
    ],
    adopt_ink: ["采用识别结果", "採用辨識結果", "Use recognition result"],
    keep_input: ["保留输入", "保留輸入", "Keep my input"],
    kept_text: ["保留的文字", "保留的文字", "Saved input"],
    confirm_kept_text: ["使用这段文字", "使用這段文字", "Use this text"],
    leave_spelling: [
      "已提交的进度会保留，本题未提交的内容将丢失。仍要离开吗？",
      "已提交的進度會保留，本題未提交的內容將遺失。仍要離開嗎？",
      "Submitted answers are saved. Leave and discard your unfinished answer?"
    ],
    leave_unconfirmed: [
      "提交结果未确认，建议先核对进度。仍要离开吗？",
      "提交結果未確認，建議先核對進度。仍要離開嗎？",
      "Submission is unconfirmed. Check your progress before leaving. Leave anyway?"
    ],
    saved_no_details: [
      "已保存，暂无判题详情。",
      "已儲存，暫無評分詳情。",
      "Answer saved. Feedback is unavailable."
    ],
    submitted_refresh: [
      "已提交，请重新读取进度。",
      "已提交，請重新讀取進度。",
      "Answer submitted. Reload your progress."
    ],
    progress_changed: [
      "练习进度不一致，请重试。",
      "練習進度不一致，請重試。",
      "Practice progress is out of sync. Try again."
    ],
    progress_offline: [
      "当前离线，请联网后继续。",
      "目前離線，請連線後繼續。",
      "You’re offline. Reconnect to continue."
    ],
    back_to_board: ["返回白板", "返回白板", "Back to board"],
    handwriting_board: ["手写白板", "手寫白板", "Handwriting board"],
    handwriting_use_keyboard: ["使用键盘", "使用鍵盤", "Use keyboard"],
    handwriting_use_ink: ["使用手写", "使用手寫", "Use handwriting"],
    handwriting_undo: ["撤销一笔", "復原一筆", "Undo stroke"],
    handwriting_clear: ["清空白板", "清空白板", "Clear board"],
    handwriting_recognize: ["识别笔迹", "辨識筆跡", "Recognize handwriting"],
    handwriting_recognize_short: ["识别", "辨識", "Recognize"],
    handwriting_recognizing: ["识别中…", "辨識中…", "Recognizing…"],
    handwriting_empty_result: [
      "没看清笔迹，请重写或使用键盘。",
      "未能辨識筆跡，請重寫或使用鍵盤。",
      "No handwriting recognized. Rewrite or use the keyboard."
    ],
    handwriting_failed: [
      "识别失败，笔迹已保留，可以重试。",
      "辨識失敗，筆跡已保留，可以重試。",
      "Recognition failed. Your handwriting is still here. Try again."
    ],
    handwriting_result: ["识别结果", "辨識結果", "Recognized text"],
    no_meanings_or_forms_apply_to_the_current_level_or_tier: [
      "当前等级或档位下没有适用的词义和词形",
      "當前等級或檔位下沒有適用的詞義和詞形",
      "No meanings or forms apply to the current level or tier"
    ],
    meaning_data_are_incomplete_reliable_options_cannot_be_generated_yet: [
      "这个释义的资料还不全，暂时出不了题",
      "這個釋義的資料還不全，暫時出不了題",
      "There isn't enough information to make a question for this meaning yet"
    ],
    the_current_meaning_cannot_be_matched_reliably: [
      "还没找到和这个释义对应的出题资料",
      "還沒找到和這個釋義對應的出題資料",
      "No matching question material was found for this meaning"
    ],
    three_reliable_distractors_could_not_be_found: [
      "还找不到三个合适的错误选项",
      "還找不到三個合適的錯誤選項",
      "Three suitable wrong answers aren't available yet"
    ],
    custom_words_do_not_support_multiple_choice_yet_create_a_spelling_task_i: [
      "自定义词暂不支持单选，可另建拼写任务",
      "自定義詞暫不支援單選，可另建拼寫任務",
      "Custom words do not support multiple choice yet; create a spelling task instead"
    ],
    target_meanings: ["个目标词义 ·", "個目標詞義 ·", "target meanings ·"],
    available_for_multiple_choice: [
      "个可出单选 ·",
      "個可出單選 ·",
      "available for multiple choice ·"
    ],
    unavailable: ["个暂不可用", "個暫不可用", "unavailable"],
    view_unavailable_content_and_reasons: [
      "查看暂不可用内容与原因",
      "檢視暫不可用內容與原因",
      "View unavailable content and reasons"
    ],
    showing_the_first: ["当前列出前", "當前列出前", "Showing the first"],
    items_of: ["项，共", "項，共", "items of"],
    unavailable_items: ["项暂不可用。", "項暫不可用。", "unavailable items."],
    teaching_workspace: ["教学工作台", "教學工作臺", "Teaching workspace"],
    task_management: ["任务管理", "任務管理", "Task management"],
    teacher_assigned_tasks_are_not_available_yet: [
      "教师布置任务暂未开放",
      "教師佈置任務暫未開放",
      "Teacher-assigned tasks are not available yet"
    ],
    organise_my_word_lists: [
      "整理我的词表",
      "整理我的詞表",
      "Organise my word lists"
    ],
    browse_word_list_library: [
      "浏览词库广场",
      "瀏覽詞庫廣場",
      "Browse word list library"
    ],
    students_can_create_personal_tasks_in_my_learning_tasks: [
      "学生可在“我的学习任务”中创建个人任务。",
      "學生可在“我的學習任務”中建立個人任務。",
      "Students can create personal tasks in “My learning tasks”."
    ],
    archived: ["已归档", "已歸檔", "Archived"],
    plan_ended: ["计划已结束", "計劃已結束", "Plan ended"],
    round_completed: ["本轮已完成", "本輪已完成", "Round completed"],
    not_started: ["尚未开始", "尚未開始", "Not started"],
    completed_today: ["今日已完成", "今日已完成", "Completed today"],
    source_blocked: ["来源阻塞", "來源阻塞", "Source blocked"],
    ready_to_learn: ["可以学习", "可以學習", "Ready to learn"],
    waiting_for_the_next_review: [
      "等待下次复习",
      "等待下次複習",
      "Waiting for the next review"
    ],
    preview_failed: ["预览失败", "預覽失敗", "Preview failed"],
    confirm_that_the_new_cycle_will_use_only_available_content: [
      "请确认仅使用可用内容开启新轮。",
      "請確認僅使用可用內容開啟新輪。",
      "Confirm that the new cycle will use only available content."
    ],
    creation_failed: ["创建失败", "建立失敗", "Creation failed"],
    reconfirm_sources: ["重新确认来源", "重新確認來源", "Reconfirm sources"],
    start_next_cycle: ["开启下一轮", "開啟下一輪", "Start next cycle"],
    abandon_blocked_cycle: [
      "放弃受阻轮次",
      "放棄受阻輪次",
      "Abandon blocked cycle"
    ],
    confirmed_across_days: [
      "当前已跨天确认：",
      "當前已跨天確認：",
      "Confirmed across days: "
    ],
    previous_cycle_progress: [
      "原轮进度：",
      "原輪進度：",
      "Previous cycle progress: "
    ],
    unavailable_2: ["，不可用", "，不可用", ", unavailable: "],
    questions: ["题。", "題。", "questions."],
    this_cancels_the_current_cycle_and_unfinished_batches_while_preserving_h: [
      "确认后将取消本轮及未完成批次，历史记录保留；新轮进度从零开始。",
      "確認後將取消本輪及未完成批次，歷史記錄保留；新輪進度從零開始。",
      "This cancels the current cycle and unfinished batches while preserving history. The new cycle starts from zero."
    ],
    this_ends_the_unfinished_batch_and_preserves_all_answer_history_mastery: [
      "将结束当前未完成批次，保留所有作答历史。内容未变的掌握状态和复习日期保持，内容有变的词义需要重新练习。",
      "將結束當前未完成批次，保留所有作答歷史。內容未變的掌握狀態和複習日期保持，內容有變的詞義需要重新練習。",
      "This ends the unfinished batch and preserves all answer history. Mastery and review dates are kept for unchanged content. Changed meanings need practice again."
    ],
    can_reconfirm: ["可重新确认", "可重新確認", "Can reconfirm"],
    meanings_including: ["个词义，其中", "個詞義，其中", "meanings, including"],
    changed_items_still_unavailable: [
      "个内容有变；仍不可用",
      "個內容有變；仍不可用",
      "changed items; still unavailable:"
    ],
    items_existing_progress_is_kept: [
      "个，继续保留原进度。",
      "個，繼續保留原進度。",
      "items. Existing progress is kept."
    ],
    new_cycle: ["新轮共", "新輪共", "New cycle: "],
    questions_starting_no_earlier_than: [
      "题，最早从",
      "題，最早從",
      "questions, starting no earlier than"
    ],
    brand: ["开始。", "開始。", "."],
    start_a_new_cycle_using_only_content_suitable_for_multiple_choice_exclud: [
      "仅使用可出单选的内容开启新轮，暂不可用内容不纳入新轮学习范围",
      "僅使用可出單選的內容開啟新輪，暫不可用內容不納入新輪學習範圍",
      "Start a new cycle using only content suitable for multiple choice; exclude unavailable content"
    ],
    the_result_is_unconfirmed_retry_the_original_request: [
      "结果未确认；请重试原请求。",
      "結果未確認；請重試原請求。",
      "The result is unconfirmed. Retry the original request."
    ],
    cancel: ["取消", "取消", "Cancel"],
    creating: ["正在创建…", "正在建立…", "Creating…"],
    retry_original_request: [
      "重试原请求",
      "重試原請求",
      "Retry original request"
    ],
    confirm_source_update: [
      "确认更新来源",
      "確認更新來源",
      "Confirm source update"
    ],
    confirm_new_cycle: ["确认开启新轮", "確認開啟新輪", "Confirm new cycle"],
    word_mastery: ["单词掌握情况", "單詞掌握情況", "Word mastery"],
    progress_confirmed_across_days: [
      "跨天确认进度",
      "跨天確認進度",
      "Progress confirmed across days"
    ],
    unstudied_meanings: ["未学词义", "未學詞義", "Unstudied meanings"],
    needs_consolidation: ["· 待巩固", "· 待鞏固", "· Needs consolidation"],
    confirmed_across_days_2: [
      "· 已跨天确认",
      "· 已跨天確認",
      "· Confirmed across days"
    ],
    due_for_review: ["到期复习", "到期複習", "Due for review"],
    questions_2: ["题", "題", "questions"],
    next_review_v0: [
      "· 下次复习：{{v0}}",
      "· 下次複習：{{v0}}",
      "· Next review: {{v0}}"
    ],
    up_to_20_new_words_per_practice_and_30_questions_including_retries_corre: [
      "每次最多 20 个新词，含错题重练最多 30 题。当天答对先记熟悉，跨天再次答对后延长复习间隔。",
      "每次最多 20 個新詞，含錯題重練最多 30 題。當天答對先記熟悉，跨天再次答對後延長複習間隔。",
      "Up to 20 new words per practice and 30 questions including retries. Correct answers on the same day mark familiarity; correct answers on later days extend the review interval."
    ],
    there_are: ["有", "有", "There are"],
    questions_with_unavailable_sources_mastery_progress_is_preserved: [
      "题来源不可用，掌握进度已保留。",
      "題來源不可用，掌握進度已保留。",
      "questions with unavailable sources. Mastery progress is preserved."
    ],
    refresh_learning_schedule: [
      "刷新学习安排",
      "重新整理學習安排",
      "Refresh learning schedule"
    ],
    original_question_mode_existing_task_and_history_behaviour_is_preserved: [
      "原有抽题模式 · 保留原任务与历史行为。",
      "原有抽題模式 · 保留原任務與歷史行為。",
      "Original question mode · Existing task and history behaviour is preserved."
    ],
    coverage_cycle: ["覆盖轮次", "覆蓋輪次", "Coverage cycle"],
    cycle: ["第", "第", "Cycle"],
    brand_2: ["轮 ·", "輪 ·", "·"],
    covered_this_cycle: ["本轮已覆盖", "本輪已覆蓋", "Covered this cycle"],
    coverage_progress_this_cycle: [
      "本轮覆盖进度",
      "本輪覆蓋進度",
      "Coverage progress this cycle"
    ],
    covered: ["已覆盖", "已覆蓋", "Covered"],
    answerable: ["· 仍可答", "· 仍可答", "· Answerable"],
    unavailable_3: ["· 不可用", "· 不可用", "· Unavailable"],
    answered_today_v0_v1: [
      "今日已答 {{v0}}/{{v1}} 题",
      "今日已答 {{v0}}/{{v1}} 題",
      "Answered today: {{v0}}/{{v1}}"
    ],
    not_started_today_v0_questions_available: [
      "今日尚未开始，可答 {{v0}} 题",
      "今日尚未開始，可答 {{v0}} 題",
      "Not started today; {{v0}} questions available"
    ],
    cannot_start_today_yet: [
      "今日尚不可开始",
      "今日尚不可開始",
      "Cannot start today yet"
    ],
    v1_more_learning_days_from_v0: [
      "· 从 {{v0}} 起还需 {{v1}} 个学习日",
      "· 從 {{v0}} 起還需 {{v1}} 個學習日",
      "· {{v1}} more learning days from {{v0}}"
    ],
    first_learning_day: [
      "开始学习日：",
      "開始學習日：",
      "First learning day: "
    ],
    scheduled_dates: ["日期计划：", "日期計劃：", "Scheduled dates: "],
    to: ["至", "至", "to"],
    the_business_day_changes_at_04_00_beijing_time: [
      "，北京时间 04:00 换日。",
      "，北京時間 04:00 換日。",
      ". The business day changes at 04:00 Beijing time."
    ],
    today_s_remaining_allowance_may_be_insufficient_to_cover_all_content_bef: [
      "按今日实际剩余额度，可能无法在计划结束前覆盖全部内容。",
      "按今日實際剩餘額度，可能無法在計劃結束前覆蓋全部內容。",
      "Today's remaining allowance may be insufficient to cover all content before the plan ends."
    ],
    unavailable_questions_remain_in_the_cycle_total_other_valid_questions_ca: [
      "不可用题目仍保留在本轮总数中；其余合法题目可以继续。检查来源不会重置进度。",
      "不可用題目仍保留在本輪總數中；其餘合法題目可以繼續。檢查來源不會重置進度。",
      "Unavailable questions remain in the cycle total. Other valid questions can continue. Checking sources does not reset progress."
    ],
    check_sources: ["检查来源", "檢查來源", "Check sources"],
    abandon_this_cycle_and_regenerate: [
      "放弃本轮并重新生成",
      "放棄本輪並重新生成",
      "Abandon this cycle and regenerate"
    ],
    coverage_cycle_history: [
      "覆盖轮次历史",
      "覆蓋輪次歷史",
      "Coverage cycle history"
    ],
    could_not_load_cycle_history: [
      "轮次历史读取失败",
      "輪次歷史讀取失敗",
      "Could not load cycle history"
    ],
    completed: ["已完成", "已完成", "Completed"],
    cancelled: ["已取消", "已取消", "Cancelled"],
    in_progress: ["进行中", "進行中", "In progress"],
    coverage: ["· 覆盖", "· 覆蓋", "· Coverage"],
    source_unavailable: ["来源不可用", "來源不可用", "Source unavailable"],
    note_v0: ["备注：{{v0}} ·", "備註：{{v0}} ·", "Note: {{v0}} ·"],
    public: ["公开", "公開", "Public"],
    private: ["非公开", "非公開", "Private"],
    entries: ["个词条", "個詞條", "entries"],
    restart_date_selection: [
      "重选开始日期",
      "重選開始日期",
      "Choose a different start date"
    ],
    earliest_end_date: [
      "最早可选 {{v0}} 结束",
      "最早可選 {{v0}} 結束",
      "Earliest end date is {{v0}}"
    ],
    dates_needed: [
      "请选择每日任务的起止日期。",
      "請選擇每日任務的起止日期。",
      "Select start and end dates for the daily task."
    ],
    dates_prerequisites: [
      "先选择词表和题型，再填写有效的每日题量。",
      "先選擇詞表和題型，再填寫有效的每日題量。",
      "Choose word lists and question types, then enter a valid daily count."
    ],
    dates_short: [
      "任务时间不足，请延长日期范围或调整每日题量。",
      "任務時間不足，請延長日期範圍或調整每日題量。",
      "Extend the date range or adjust the daily count."
    ],
    dates_past: [
      "开始日期不能早于当前学习日。",
      "開始日期不能早於目前學習日。",
      "Choose a start date on or after the current learning day."
    ],
    days_unknown: [
      "请按学习计划选择起止日期，含首尾两天。",
      "請按學習計劃選擇起止日期，含首尾兩天。",
      "Choose dates that fit your schedule. Both dates are included."
    ],
    change: ["更改", "更改", "Change"],
    clear_dates: ["清除日期", "清除日期", "Clear dates"],
    choose_start_and_end_dates: [
      "选择起止日期",
      "選擇起止日期",
      "Choose start and end dates"
    ],
    choose_the_start_date_first: [
      "先选开始日期",
      "先選開始日期",
      "Choose the start date first"
    ],
    then_choose_the_end_date: [
      "再选结束日期",
      "再選結束日期",
      "Then choose the end date"
    ],
    previous_month: ["上个月", "上個月", "Previous month"],
    next_month: ["下个月", "下個月", "Next month"],
    mon: ["一", "一", "Mon"],
    tue: ["二", "二", "Tue"],
    wed: ["三", "三", "Wed"],
    thu: ["四", "四", "Thu"],
    fri: ["五", "五", "Fri"],
    sat: ["六", "六", "Sat"],
    sun: ["日", "日", "Sun"],
    choose_date: ["选择日期", "選擇日期", "Choose date"],
    next: ["未来", "未來", "Next"],
    days: ["天", "天", "days"],
    includes_both_dates_learning_days_change_at_04_00_beijing_time: [
      "含首尾两天；以北京时间 04:00 划分学习日。",
      "含首尾兩天；以北京時間 04:00 劃分學習日。",
      "Includes both dates. Learning days change at 04:00 Beijing time."
    ],
    apply_dates: ["应用日期", "應用日期", "Apply dates"],
    choose_an_english_answer: [
      "选择英文答案",
      "選擇英文答案",
      "Choose an English answer"
    ],
    chinese_definition_multiple_choice_and_spelling: [
      "中文释义单选与拼写",
      "中文釋義單選與拼寫",
      "Chinese definition: multiple choice and spelling"
    ],
    chinese_definition_multiple_choice: [
      "中文释义单选",
      "中文釋義單選",
      "Chinese definition: multiple choice"
    ],
    chinese_definition_spelling: [
      "中文释义拼写",
      "中文釋義拼寫",
      "Chinese definition: spelling"
    ],
    expired: ["已过期", "已過期", "Expired"],
    source_invalidated: ["来源已失效", "來源已失效", "Source invalidated"],
    learning_is_not_ready_or_the_record_does_not_exist_try_again_later: [
      "学习功能尚未就绪或该记录不存在，请稍后重试。",
      "學習功能尚未就緒或該記錄不存在，請稍後重試。",
      "Learning is not ready or the record does not exist. Try again later."
    ],
    request_failed_try_again: [
      "请求失败，请重试。",
      "請求失敗，請重試。",
      "Request failed. Try again."
    ],
    you_need_a_student_role_to_use_learning_tasks: [
      "需要学生身份才能使用学习任务。",
      "需要學生身份才能使用學習任務。",
      "You need a student role to use learning tasks."
    ],
    progress_rules: ["进度规则", "進度規則", "Progress rules"],
    task_list_progress_help: [
      "有效作答计入进度，正确率另计。北京时间 04:00 换日。",
      "有效作答計入進度，正確率另計。北京時間 04:00 換日。",
      "Valid answers count toward progress. Accuracy is tracked separately. The learning day resets at 04:00 Beijing time."
    ],
    create_task: ["创建任务", "建立任務", "Create task"],
    task_status: ["任务状态", "任務狀態", "Task status"],
    retry: ["重试", "重試", "Retry"],
    loading_tasks: ["正在读取任务…", "正在讀取任務…", "Loading tasks…"],
    no_personal_tasks: [
      "还没有个人任务",
      "還沒有個人任務",
      "No personal tasks yet"
    ],
    no_archived_tasks: [
      "没有已归档的任务",
      "沒有已歸檔的任務",
      "No archived tasks"
    ],
    daily_task: ["每日任务", "每日任務", "Daily task"],
    long_term_task: ["长期任务", "長期任務", "Long-term task"],
    word_lists: ["个词表", "個詞表", "word lists"],
    not_started_today: ["今日未开始", "今日未開始", "Not started today"],
    v0_coverage_progress_this_cycle: [
      "{{v0}} 本轮覆盖进度",
      "{{v0}} 本輪覆蓋進度",
      "{{v0}} coverage progress this cycle"
    ],
    confirmed_across_days_3: [
      "已跨天确认",
      "已跨天確認",
      "Confirmed across days"
    ],
    meanings: ["个词义", "個詞義", "meanings"],
    v0_unavailable_questions: [
      "· 不可用 {{v0}} 题",
      "· 不可用 {{v0}} 題",
      "· {{v0}} unavailable questions"
    ],
    answered_today: ["今日已答", "今日已答", "Answered today"],
    v0_progress_this_round: [
      "{{v0}} 本轮进度",
      "{{v0}} 本輪進度",
      "{{v0}} progress this round"
    ],
    daily: ["每日", "每日", "Daily"],
    my_tasks: ["我的任务", "我的任務", "My tasks"],
    learning_dates: [
      "学习日期：{{v0}} 至 {{v1}}",
      "學習日期：{{v0}} 至 {{v1}}",
      "Learning dates: {{v0}} to {{v1}}"
    ],
    mastery_schedule_summary: [
      "按单词掌握情况安排新学与复习，错题重练另计。",
      "按單詞掌握情況安排新學與複習，錯題重練另計。",
      "New words and reviews follow your mastery. Retries are extra."
    ],
    v0_questions_daily_day_changes_at_04_00_beijing_time: [
      "每日 {{v0}} 题 · 北京时间 04:00 换日",
      "每日 {{v0}} 題 · 北京時間 04:00 換日",
      "{{v0}} questions daily · Day changes at 04:00 Beijing time"
    ],
    long_term_task_each_cycle_covers_all_eligible_content: [
      "长期任务 · 每轮覆盖全部可出题内容",
      "長期任務 · 每輪覆蓋全部可出題內容",
      "Long-term task · Each cycle covers all eligible content"
    ],
    ends: ["结束时间：", "結束時間：", "Ends: "],
    beijing_time: ["（北京时间）", "（北京時間）", "(Beijing time)"],
    progress_this_round: ["本轮进度", "本輪進度", "Progress this round"],
    answered: ["已答", "已答", "Answered"],
    target: ["目标", "目標", "Target"],
    correct: ["答对", "答對", "Correct"],
    progress_this_practice: ["本次进度", "本次進度", "Progress this practice"],
    progress_and_accuracy_appear_here_after_you_start: [
      "开始后，进度和正确率会显示在这里。",
      "開始後，進度和正確率會顯示在這裡。",
      "Progress and accuracy appear here after you start."
    ],
    entry_or_word_list_sources_changed_so_this_round_cannot_continue_submitt: [
      "本轮词条或词表来源发生变化，无法继续。已提交的作答记录仍保留；请检查来源后重新开始一轮。恢复词条不会自动恢复旧轮次。",
      "本輪詞條或詞表來源發生變化，無法繼續。已提交的作答記錄仍保留；請檢查來源後重新開始一輪。恢復詞條不會自動恢復舊輪次。",
      "Entry or word list sources changed, so this round cannot continue. Submitted answers are preserved. Check sources and start a new round. Restoring an entry does not restore an old round automatically."
    ],
    continue_practice: ["继续练习", "繼續練習", "Continue practice"],
    view_records: ["查看记录", "檢視記錄", "View records"],
    start_next_practice: [
      "开始下次练习",
      "開始下次練習",
      "Start next practice"
    ],
    restart_a_round: ["重新开始一轮", "重新開始一輪", "Restart a round"],
    start_practice: ["开始练习", "開始練習", "Start practice"],
    manage_task: ["管理任务", "管理任務", "Manage task"],
    new_task_name: ["新任务名称", "新任務名稱", "New task name"],
    rename: ["重命名", "重新命名", "Rename"],
    archiving_cancels_unfinished_rounds_and_preserves_completed_history: [
      "归档会取消未完成轮次，已完成历史保留。",
      "歸檔會取消未完成輪次，已完成歷史保留。",
      "Archiving cancels unfinished rounds and preserves completed history."
    ],
    archive_task: ["归档任务", "歸檔任務", "Archive task"],
    learning_history: ["学习历史", "學習歷史", "Learning history"],
    could_not_load_history: [
      "历史读取失败",
      "歷史讀取失敗",
      "Could not load history"
    ],
    no_learning_records_yet: [
      "还没有学习记录。",
      "還沒有學習記錄。",
      "No learning records yet."
    ],
    mastery_practice: [
      "· 按掌握情况练习",
      "· 按掌握情況練習",
      "· Mastery practice"
    ],
    coverage_plan_batch: [
      "· 覆盖计划批次",
      "· 覆蓋計劃批次",
      "· Coverage plan batch"
    ],
    questions_correct: ["题，答对", "題，答對", "questions; correct: "],
    no_valid_unanswered_content_in_this_batch_progress_is_preserved_check_th: [
      "当前批次没有合法待答内容；已保留进度，请检查来源。",
      "當前批次沒有合法待答內容；已保留進度，請檢查來源。",
      "No valid unanswered content in this batch. Progress is preserved; check the sources."
    ],
    not_sure: ["不确定", "不確定", "Not sure"],
    restoring_progress_from_the_server: [
      "正在恢复服务器进度…",
      "正在恢復伺服器進度…",
      "Restoring progress from the server…"
    ],
    back_to_task_to_restart: [
      "返回任务重新开始",
      "返回任務重新開始",
      "Back to task to restart"
    ],
    task_and_history: ["任务与历史", "任務與歷史", "Task and history"],
    batch_completed: ["本批次已完成", "本批次已完成", "Batch completed"],
    up_to_30_questions_including_retries_per_practice_an_incorrect_question: [
      "每次含重练最多 30 题，错题隔至少 3 道其他题再出现。跨天复习才能确认掌握。",
      "每次含重練最多 30 題，錯題隔至少 3 道其他題再出現。跨天覆習才能確認掌握。",
      "Up to 30 questions including retries per practice. An incorrect question returns after at least three other questions. Reviews on later days confirm mastery."
    ],
    completion_counts_valid_answers: [
      "完成以有效作答数量为准。",
      "完成以有效作答數量為準。",
      "Completion counts valid answers."
    ],
    choose_an_english_option_and_submit_multiple_choice_results_do_not_affec: [
      "选择一个英文选项后提交，单选成绩不影响拼写掌握度。",
      "選擇一個英文選項後提交，單選成績不影響拼寫掌握度。",
      "Choose an English option and submit. Multiple-choice results do not affect spelling mastery."
    ],
    no_suitable_multiple_choice_options_for_this_question_it_has_switched_to: [
      "本题没有合适的单选选项，已自动改为拼写练习。",
      "本題沒有合適的單選選項，已自動改為拼寫練習。",
      "No suitable multiple-choice options for this question. It has switched to spelling practice."
    ],
    deadline: ["截止：", "截止：", "Deadline: "],
    current_task_cycle: ["任务当前第", "任務當前第", "Current task cycle"],
    covered_2: ["轮已覆盖", "輪已覆蓋", "covered"],
    questions_unavailable: [
      "题 · 不可用",
      "題 · 不可用",
      "questions · unavailable: "
    ],
    today_s_batch_and_cycle_coverage_are_tracked_separately_partial_valid_an: [
      "今日批次与本轮覆盖分开统计；部分有效作答会保留覆盖，奖励仅统计完成批次。",
      "今日批次與本輪覆蓋分開統計；部分有效作答會保留覆蓋，獎勵僅統計完成批次。",
      "Today's batch and cycle coverage are tracked separately. Partial valid answers can preserve coverage; rewards count only completed batches."
    ],
    questions_correct_2: ["题 · 答对", "題 · 答對", "questions · correct: "],
    up_to_30_questions_this_practice: [
      "· 本次最多 30 题",
      "· 本次最多 30 題",
      "· Up to 30 questions this practice"
    ],
    accuracy: ["正确率", "正確率", "Accuracy"],
    retry_incorrect_answer: [
      "· 错题重练",
      "· 錯題重練",
      "· Retry incorrect answer"
    ],
    due_review: ["· 到期复习", "· 到期複習", "· Due review"],
    english_spelling: ["英文拼写", "英文拼寫", "English spelling"],
    enter_the_english_spelling: [
      "输入英文拼写",
      "輸入英文拼寫",
      "Enter the English spelling"
    ],
    submitting: ["提交中…", "提交中…", "Submitting…"],
    submit_answer: ["提交答案", "提交答案", "Submit answer"],
    no_valid_unanswered_questions_on_this_page_locate_questions_on_other_pag: [
      "本页没有合法待答题；可定位其他页面的待答题，或检查来源。",
      "本頁沒有合法待答題；可定位其他頁面的待答題，或檢查來源。",
      "No valid unanswered questions on this page. Locate questions on other pages or check the sources."
    ],
    entry_or_word_list_sources_changed_so_this_round_cannot_continue_submitt_2:
      [
        "本轮词条或词表来源发生变化，无法继续。已提交的作答记录仍保留；返回任务页可检查来源后重新开始。恢复词条不会自动恢复旧轮次。",
        "本輪詞條或詞表來源發生變化，無法繼續。已提交的作答記錄仍保留；返回任務頁可檢查來源後重新開始。恢復詞條不會自動恢復舊輪次。",
        "Entry or word list sources changed, so this round cannot continue. Submitted answers are preserved. Return to the task to check sources and restart. Restoring an entry does not restore an old round automatically."
      ],
    this_round_cannot_continue_answer_history_is_available_return_to_the_tas: [
      "本轮无法继续。已答记录仍可查看；返回任务页可检查来源后重新开始。",
      "本輪無法繼續。已答記錄仍可檢視；返回任務頁可檢查來源後重新開始。",
      "This round cannot continue. Answer history is available. Return to the task to check sources and restart."
    ],
    practice_completed_correct_words_await_confirmation_on_later_days_unfini: [
      "本次练习已完成。正确词留待跨天确认，未完成的错题将在后续复习优先安排。",
      "本次練習已完成。正確詞留待跨天確認，未完成的錯題將在後續複習優先安排。",
      "Practice completed. Correct words await confirmation on later days; unfinished retries are prioritised in later reviews."
    ],
    round_completion_saved: [
      "已保存本轮完成记录。",
      "已儲存本輪完成記錄。",
      "Round completion saved."
    ],
    locating: ["正在定位…", "正在定位…", "Locating…"],
    locate_answerable_question: [
      "定位可答题",
      "定位可答題",
      "Locate answerable question"
    ],
    refresh: ["刷新", "重新整理", "Refresh"],
    reloading_discards_your_unsubmitted_answer_reload: [
      "刷新会丢弃未提交答案。确认刷新？",
      "重新整理會丟棄未提交答案。確認重新整理？",
      "Reloading discards your unsubmitted answer. Reload?"
    ],
    reload_page: ["刷新页面", "重新整理頁面", "Reload page"],
    retry_original_answer: [
      "重试原答案",
      "重試原答案",
      "Retry original answer"
    ],
    the_result_is_unconfirmed_your_original_answer_is_preserved_and_the_same: [
      "结果未确认，原答案已保留；重试将沿用原请求。",
      "結果未確認，原答案已保留；重試將沿用原請求。",
      "The result is unconfirmed. Your original answer is preserved and the same request will be retried."
    ],
    practice_records: ["本次记录", "本次記錄", "Practice records"],
    round_records: ["本轮记录", "本輪記錄", "Round records"],
    filter_page_records: [
      "筛选本页记录",
      "篩選本頁記錄",
      "Filter this page’s records"
    ],
    all_records: ["全部", "全部", "All"],
    no_matching_page_records: [
      "本页没有符合筛选条件的记录。",
      "本頁沒有符合篩選條件的記錄。",
      "No records on this page match the filter."
    ],
    next_question: ["下一题", "下一題", "Next question"],
    view_round_summary: ["查看本轮总结", "查看本輪總結", "View round summary"],
    no_answer_records_on_this_page_yet: [
      "本页还没有作答记录。",
      "本頁還沒有作答記錄。",
      "No answer records on this page yet."
    ],
    source_content_is_currently_inaccessible: [
      "来源内容当前不可访问",
      "來源內容當前不可訪問",
      "Source content is currently inaccessible"
    ],
    spelling_range_mastery: [
      "每次最多 20 题，重练另计。",
      "每次最多 20 題，重練另計。",
      "Up to 20 questions, plus retries."
    ],
    spelling_adjusted: [
      "本次从 {{v0}} 题调整为 {{v1}} 题。",
      "本次從 {{v0}} 題調整為 {{v1}} 題。",
      "This session changed from {{v0}} to {{v1}} questions."
    ],
    spell_missing_end: [
      "末尾漏写了 {{v0}}",
      "末尾漏寫了 {{v0}}",
      "Add {{v0}} at the end."
    ],
    spell_missing: [
      "漏写了 {{v0}}",
      "漏寫了 {{v0}}",
      "Missing letter: {{v0}}."
    ],
    spell_missing_one: [
      "少写了一个 {{v0}}",
      "少寫了一個 {{v0}}",
      "One {{v0}} is missing."
    ],
    spell_extra_one: [
      "多写了一个 {{v0}}",
      "多寫了一個 {{v0}}",
      "One extra {{v0}}."
    ],
    spell_extra: ["多写了 {{v0}}", "多寫了 {{v0}}", "Remove {{v0}}."],
    spell_replace: [
      "把 {{v0}} 改为 {{v1}}",
      "把 {{v0}} 改為 {{v1}}",
      "Change {{v0}} to {{v1}}."
    ],
    spell_swap: [
      "{{v0}} 和 {{v1}} 的顺序颠倒了",
      "{{v0}} 和 {{v1}} 的順序顛倒了",
      "Swap {{v0}} and {{v1}}."
    ],
    correct_2: ["正确", "正確", "Correct"],
    incorrect: ["回答有误", "回答有誤", "Incorrect"],
    your_answer: ["你的答案：", "你的答案：", "Your answer: "],
    correct_answer: ["正确答案：", "正確答案：", "Correct answer: "],
    accepted_spellings: [
      "可接受拼写：",
      "可接受拼寫：",
      "Accepted spellings: "
    ],
    loading_final_audio: [
      "正在读取正式音频…",
      "正在讀取正式音訊…",
      "Loading final audio…"
    ],
    could_not_load_published_audio: [
      "正式音频读取失败",
      "正式音訊讀取失敗",
      "Could not load published audio"
    ],
    retry_audio: ["重试音频", "重試音訊", "Retry audio"],
    no_published_audio_available: [
      "暂无可用的正式音频",
      "暫無可用的正式音訊",
      "No published audio available"
    ],
    british: ["英式", "英式", "British"],
    american: ["美式", "美式", "American"],
    pronunciation: ["发音", "發音", "Pronunciation"],
    play_answer_pronunciation: [
      "播放答案发音",
      "播放答案發音",
      "Play answer pronunciation"
    ],
    published_audio_is_unavailable: [
      "正式音频暂不可用",
      "正式音訊暫不可用",
      "Published audio is unavailable"
    ],
    back_to_word_list: ["返回词表", "返回詞表", "Back to word list"],
    the_word_list_does_not_exist_is_inaccessible_or_cannot_be_loaded: [
      "词表不存在、不可访问或暂时无法加载。",
      "詞表不存在、不可訪問或暫時無法載入。",
      "The word list does not exist, is inaccessible or cannot be loaded."
    ],
    choose_another_word_list: [
      "重新选择词表",
      "重新選擇詞表",
      "Choose another word list"
    ],
    loading_current_word_list: [
      "正在读取当前词表…",
      "正在讀取當前詞表…",
      "Loading current word list…"
    ],
    v0_practice: ["{{v0}}练习", "{{v0}}練習", "{{v0}} practice"],
    select_at_least_one_question_type: [
      "请至少选择一种练习题型。",
      "請至少選擇一種練習題型。",
      "Select at least one question type."
    ],
    enter_a_task_name_of_1_50_characters: [
      "请输入 1–50 字的任务名称。",
      "請輸入 1–50 字的任務名稱。",
      "Enter a task name of 1–50 characters."
    ],
    select_1_5_word_lists: [
      "请选择 1–5 份词表。",
      "請選擇 1–5 份詞表。",
      "Select 1–5 word lists."
    ],
    daily_question_count_must_be_an_integer_from_1_to_v0: [
      "每日题量须为 1–{{v0}} 的整数。",
      "每日題量須為 1–{{v0}} 的整數。",
      "Daily question count must be an integer from 1 to {{v0}}."
    ],
    wait_for_the_eligible_question_preview_before_starting: [
      "请等待有效题量预览后再开始。",
      "請等待有效題量預覽後再開始。",
      "Wait for the eligible question preview before starting."
    ],
    wait_for_the_eligible_question_preview_before_creating: [
      "请等待有效题量预览后再创建。",
      "請等待有效題量預覽後再建立。",
      "Wait for the eligible question preview before creating."
    ],
    check_unavailable_content_and_confirm_you_will_practise_only_available_c: [
      "请先核对暂不可用内容，并确认仅练习可用内容。",
      "請先核對暫不可用內容，並確認僅練習可用內容。",
      "Check unavailable content and confirm you will practise only available content."
    ],
    check_unavailable_content_and_confirm_the_task_will_use_only_available_c: [
      "请先核对暂不可用内容，并确认仅使用可用内容创建。",
      "請先核對暫不可用內容，並確認僅使用可用內容建立。",
      "Check unavailable content and confirm the task will use only available content."
    ],
    practice_is_not_available_yet_try_again_later: [
      "练习功能尚未就绪，请稍后重试。",
      "練習功能尚未就緒，請稍後重試。",
      "Practice is not available yet. Try again later."
    ],
    coverage_tasks_are_not_available_yet_your_draft_is_preserved_try_again_l: [
      "覆盖任务功能尚未就绪，草稿已保留。请稍后重试。",
      "覆蓋任務功能尚未就緒，草稿已保留。請稍後重試。",
      "Coverage tasks are not available yet. Your draft is preserved. Try again later."
    ],
    start_wait: [
      "开练人数较多，稍后自动重试。",
      "開始練習的人較多，稍後自動重試。",
      "Many learners are starting. Retrying shortly."
    ],
    cancel_wait: ["取消等待", "取消等待", "Cancel wait"],
    could_not_start_try_again: [
      "开始失败，请重试。",
      "開始失敗，請重試。",
      "Could not start. Try again."
    ],
    could_not_create_try_again: [
      "创建失败，请重试。",
      "建立失敗，請重試。",
      "Could not create. Try again."
    ],
    entry_unavailable: ["词条不可用", "詞條不可用", "Entry unavailable"],
    context_required: ["需要上下文", "需要上下文", "Context required"],
    missing_chinese_definition: [
      "缺少中文释义",
      "缺少中文釋義",
      "Missing Chinese definition"
    ],
    the_spelling_cannot_be_used_for_practice: [
      "词面无法用于拼写",
      "詞面無法用於拼寫",
      "The spelling cannot be used for practice"
    ],
    the_prompt_contains_the_answer: [
      "题干包含答案",
      "題幹包含答案",
      "The prompt contains the answer"
    ],
    could_not_load_practice_options_retry_before_starting: [
      "练习选项暂时无法加载，请重试后再开始。",
      "練習選項暫時無法載入，請重試後再開始。",
      "Could not load practice options. Retry before starting."
    ],
    reload_practice_options: [
      "重新加载练习选项",
      "重新載入練習選項",
      "Reload practice options"
    ],
    this_service_does_not_support_resuming_word_list_practice_yet_continue_e: [
      "当前服务尚未支持词表续练，请从我的任务继续已有练习。",
      "當前服務尚未支援詞表續練，請從我的任務繼續已有練習。",
      "This service does not support resuming word list practice yet. Continue existing practice from My tasks."
    ],
    this_service_does_not_support_multiple_choice_yet_choose_spelling_first: [
      "当前服务尚未支持单选题，请先选择拼写题。",
      "當前服務尚未支援單選題，請先選擇拼寫題。",
      "This service does not support multiple choice yet. Choose spelling first."
    ],
    this_service_does_not_support_combined_question_types_yet_choose_one_typ: [
      "当前服务尚未支持组合题型，请先单独选择一种题型。",
      "當前服務尚未支援組合題型，請先單獨選擇一種題型。",
      "This service does not support combined question types yet. Choose one type."
    ],
    could_not_confirm_word_list_availability_try_again: [
      "暂时无法确认词表是否可用，请重试。",
      "暫時無法確認詞表是否可用，請重試。",
      "Could not confirm word list availability. Try again."
    ],
    could_not_confirm_word_list_availability_your_draft_is_preserved_retry_o: [
      "暂时无法确认词表是否可用，草稿已保留。请重试或移除此词表后再创建。",
      "暫時無法確認詞表是否可用，草稿已保留。請重試或移除此詞表後再建立。",
      "Could not confirm word list availability. Your draft is preserved. Retry or remove this list before creating the task."
    ],
    word_lists_2: ["词表", "詞表", "Word lists"],
    note: ["备注：", "備註：", "Note: "],
    remove_v0: ["移除 {{v0}}", "移除 {{v0}}", "Remove {{v0}}"],
    change_word_lists_v0_5: [
      "更换词表（{{v0}}/5）",
      "更換詞表（{{v0}}/5）",
      "Change word lists ({{v0}}/5)"
    ],
    choose_word_lists: ["选择词表", "選擇詞表", "Choose word lists"],
    task_type: ["任务类型", "任務型別", "Task type"],
    no_daily_limit_continue_whenever_you_like: [
      "不设每日题量，随时接着练",
      "不設每日題量，隨時接著練",
      "No daily limit; continue whenever you like"
    ],
    choose_types: ["选择题型", "選擇題型", "Choose question types"],
    enter_practice: ["进入练习", "進入練習", "Start practice"],
    question_types: ["题型", "題型", "Question types"],
    select_one_or_more: ["可多选", "可多選", "Select one or more"],
    multiple_choice: ["单选", "單選", "Multiple choice"],
    read_english_choose_chinese: [
      "看英文，选中文释义",
      "看英文，選中文釋義",
      "Read English, choose the Chinese meaning"
    ],
    choose_correct_meaning: [
      "请选择正确词义",
      "請選擇正確詞義",
      "Choose the correct meaning"
    ],
    choice_hit: ["答对了！", "答對了！", "That's right!"],
    choice_miss: [
      "没关系，再记一次。",
      "沒關係，再記一次。",
      "Keep going, you've got this."
    ],
    choice_reveal: [
      "先看看正确答案吧",
      "先看看正確答案吧",
      "Here's the correct answer"
    ],
    choice_shortcut: ["快捷选择", "快速選擇", "to choose"],
    loading_explanation: [
      "正在加载解析…",
      "正在載入解析…",
      "Loading explanation…"
    ],
    explanation_failed: [
      "解析加载失败",
      "解析載入失敗",
      "Could not load the explanation"
    ],
    show_explanation: ["查看解析", "查看解析", "Explain"],
    hide_explanation: ["收起解析", "收起解析", "Hide"],
    english_meaning_choice: [
      "英文词义单选",
      "英文詞義單選",
      "English meaning choice"
    ],
    english_meaning_choice_and_spelling: [
      "英文词义单选与拼写",
      "英文詞義單選與拼寫",
      "English meaning choice and spelling"
    ],
    exit_practice: ["退出练习", "退出練習", "Exit practice"],
    play_word_pronunciation: [
      "播放单词发音",
      "播放單詞發音",
      "Play word pronunciation"
    ],
    write_answer_here: [
      "请在此处书写答案",
      "請在此處書寫答案",
      "Write your answer here"
    ],
    confirm_choice: ["提交", "提交", "Submit"],
    write_prompt: ["请写出", "請寫出", "Write"],
    practice_answer: [
      "写出正确单词或短语",
      "寫出正確單字或片語",
      "Write the correct word or phrase"
    ],
    write_sentence: [
      "写出正确的句子",
      "寫出正確的句子",
      "Write the correct sentence"
    ],
    sentence_instruction: [
      "请仔细揣摩，将英语原句写出来。",
      "請仔細揣摩，將英語原句寫出來。",
      "Think carefully and write the original English sentence."
    ],
    word_for_word: ["初阶 逐字直译", "初階 逐字直譯", "Basic · Literal"],
    balanced_fluency: [
      "中阶 语句通顺",
      "中階 語句通順",
      "Intermediate · Fluent"
    ],
    adapted_creation: ["高阶 深层重构", "高階 深層重構", "Advanced · Adapted"],
    read_chinese_choose_english: [
      "看中文，选英文",
      "看中文，選英文",
      "Read Chinese, choose English"
    ],
    spelling: ["拼写", "拼寫", "Spelling"],
    follow_along: ["跟读", "跟讀", "Read aloud"],
    translation: ["翻译", "翻譯", "Translation"],
    translate_chinese_into_english: [
      "把中文例句译成英文",
      "把中文例句譯成英文",
      "Translate a Chinese sentence into English"
    ],
    translation_question_count: [
      "其中翻译题 {{v0}} 道",
      "其中翻譯題 {{v0}} 道",
      "Includes {{v0}} translation questions"
    ],
    translation_unavailable: [
      "翻译题暂不可用，可取消选择后继续。",
      "翻譯題暫不可用，可取消選擇後繼續。",
      "Translation is temporarily unavailable. Deselect it to continue."
    ],
    translation_mixed: [
      "混合练习 · 含翻译",
      "混合練習 · 含翻譯",
      "Mixed practice with translation"
    ],
    translation_prompt: [
      "把这句话译成英文",
      "把這句話譯成英文",
      "Translate this sentence into English"
    ],
    translation_answer: ["英文译文", "英文譯文", "English translation"],
    translation_paste_warning: [
      "请独立完成翻译",
      "請獨立完成翻譯",
      "Please translate the sentence yourself."
    ],
    translation_rewrite_answer: [
      "改写后的英文",
      "改寫後的英文",
      "Rewritten English sentence"
    ],
    translation_try_word: [
      "用 {{v0}} 改写",
      "用 {{v0}} 改寫",
      "Rewrite with {{v0}}"
    ],
    translation_try_pos: [
      "用 {{v0}}（{{v1}}）改写",
      "用 {{v0}}（{{v1}}）改寫",
      "Rewrite with {{v0}} ({{v1}})"
    ],
    translation_original: ["查看原答案", "查看原答案", "Show original"],
    translation_hide_original: ["收起原答案", "收起原答案", "Hide original"],
    translation_unchanged: ["修改后可提交", "修改後可提交", "Edit to submit"],
    skill_translation_unsure: [
      "不会，看参考句",
      "不會，看參考句",
      "I don’t know. See reference"
    ],
    skill_translation_unsure_title: [
      "标记为不会？",
      "標記為不會？",
      "Mark this as incorrect?"
    ],
    skill_translation_discard: [
      "本题将计为未会并显示参考句，当前译文不会保存。",
      "本題將計為未會並顯示參考句，目前譯文不會儲存。",
      "This counts as an incorrect answer. You’ll see the reference sentence and lose your draft."
    ],
    skill_translation_missed: ["未会", "未會", "Not yet learned"],
    translation_skip: [
      "跳过并看参考句",
      "跳過並看參考句",
      "Skip and see reference"
    ],
    translation_end_rewrite: [
      "结束改写并看参考句",
      "結束改寫並看參考句",
      "End rewrite and see reference"
    ],
    translation_skip_title: ["跳过本题？", "跳過本題？", "Skip this question?"],
    translation_end_title: ["结束改写？", "結束改寫？", "End this rewrite?"],
    translation_skip_action: ["跳过本题", "跳過本題", "Skip question"],
    translation_end_action: ["结束改写", "結束改寫", "End rewrite"],
    translation_keep_editing: ["继续编辑", "繼續編輯", "Keep editing"],
    translation_discard: [
      "跳过后会显示参考句，当前译文不会保存。",
      "跳過後會顯示參考句，目前的譯文不會儲存。",
      "You’ll see the reference sentence and lose your draft."
    ],
    translation_discard_rewrite: [
      "本次修改不会保存，首答成绩不变。",
      "本次修改不會儲存，首答成績不變。",
      "You’ll lose your edits. Your first score won’t change."
    ],
    translation_rewritten: ["改写：", "改寫：", "Rewrite: "],
    translation_matches_reference: [
      "改写与参考句一致",
      "改寫與參考句一致",
      "Your rewrite matches the reference"
    ],
    translation_checking: [
      "正在判定译文…",
      "正在判定譯文…",
      "Checking your translation…"
    ],
    translation_submit_rewrite: ["提交改写", "提交改寫", "Submit rewrite"],
    translation_correct: ["译意正确", "譯意正確", "Meaning is correct"],
    translation_needs_work: ["译意有偏差", "譯意有偏差", "Meaning needs work"],
    translation_uncertain: [
      "这次暂未判定",
      "這次暫未判定",
      "Could not assess this answer"
    ],
    translation_skipped: ["已跳过", "已跳過", "Skipped"],
    translation_show_reference: [
      "结束本题并看参考句",
      "結束本題並看參考句",
      "End question and see reference"
    ],
    translation_reference: ["参考句", "參考句", "Reference sentence"],
    translation_independent: [
      "目标词用对了",
      "目標詞用對了",
      "Used the target word correctly"
    ],
    translation_assisted: [
      "改写后用词正确",
      "改寫後用詞正確",
      "Used target word after a hint"
    ],
    translation_rewrite_needs_work: [
      "改写仍有偏差",
      "改寫仍有偏差",
      "The rewrite still needs work"
    ],
    translation_retry_assessment: ["重试判定", "重試判定", "Retry assessment"],
    translation_unscored: ["暂未计分", "暫未計分", "No graded answers"],
    translation_review_schedule: [
      "按词义安排新学和到期复习。翻译题可在反馈后改写一次。",
      "按詞義安排新學和到期複習。翻譯題可在回饋後改寫一次。",
      "Study and review by word meaning. Translation questions allow one rewrite after feedback."
    ],
    translation_meaning_rate: [
      "首答达意 {{v0}} / {{v1}}",
      "首答達意 {{v0}} / {{v1}}",
      "Meaning correct on first try {{v0}} / {{v1}}"
    ],
    translation_summary: [
      "翻译 · 独立用词 {{v0}} · 提示后用词 {{v1}} · 暂未判定 {{v2}} · 跳过 {{v3}}",
      "翻譯 · 獨立用詞 {{v0}} · 提示後用詞 {{v1}} · 暫未判定 {{v2}} · 跳過 {{v3}}",
      "Translation · Independent {{v0}} · With a hint {{v1}} · Unassessed {{v2}} · Skipped {{v3}}"
    ],
    listen_and_read_aloud: [
      "听示范，读英文",
      "聽示範，讀英文",
      "Listen and read aloud"
    ],
    follow_along_unavailable: [
      "跟读暂不可用，请取消勾选跟读后再创建任务。",
      "跟讀暫不可用，請取消勾選跟讀後再建立任務。",
      "Reading aloud is unavailable. Uncheck it before creating a task."
    ],
    choice_and_follow_along: [
      "单选与跟读",
      "單選與跟讀",
      "Choice and read aloud"
    ],
    spelling_and_follow_along: [
      "拼写与跟读",
      "拼寫與跟讀",
      "Spelling and read aloud"
    ],
    choice_spelling_and_follow_along: [
      "单选、拼写与跟读",
      "單選、拼寫與跟讀",
      "Choice, spelling and read aloud"
    ],
    correct_or_confirmed: [
      "答对或已确认",
      "答對或已確認",
      "Correct or confirmed"
    ],
    correct_share: ["答对占比", "答對占比", "Share correct"],
    correct_or_confirmed_rate: [
      "答对或已确认占比",
      "答對或已確認占比",
      "Share correct or confirmed"
    ],
    other_results: ["其他结果", "其他結果", "Other results"],
    read_chinese_write_english: [
      "看中文，写英文",
      "看中文，寫英文",
      "Read Chinese, write English"
    ],
    checking_multiple_choice_availability: [
      "正在确认单选题是否可用…",
      "正在確認單選題是否可用…",
      "Checking multiple-choice availability…"
    ],
    multiple_choice_is_not_ready_yet_you_can_practise_spelling: [
      "当前单选题功能尚未就绪，可先进行拼写练习。",
      "當前單選題功能尚未就緒，可先進行拼寫練習。",
      "Multiple choice is not ready yet. You can practise spelling."
    ],
    multiple_choice_is_not_ready_yet_you_can_create_a_spelling_task: [
      "当前单选题功能尚未就绪，可先创建拼写任务。",
      "當前單選題功能尚未就緒，可先建立拼寫任務。",
      "Multiple choice is not ready yet. You can create a spelling task."
    ],
    daily_questions: ["每日题量", "每日題量", "Daily questions"],
    reduce_daily_questions: [
      "减少每日题量",
      "減少每日題量",
      "Reduce daily questions"
    ],
    increase_daily_questions: [
      "增加每日题量",
      "增加每日題量",
      "Increase daily questions"
    ],
    questions_day: ["题 / 天", "題 / 天", "questions / day"],
    retries_of_incorrect_answers_are_additional: [
      "错题重练另计",
      "錯題重練另計",
      "Retries of incorrect answers are additional"
    ],
    "1_200_questions_per_day_if_fewer_remain_in_a_cycle_complete_only_those": [
      "每天 1–200 题；本轮不足一天时只做剩余题量。",
      "每天 1–200 題；本輪不足一天時只做剩餘題量。",
      "1–200 questions per day. If fewer remain in a cycle, complete only those."
    ],
    start_and_end_dates: ["起止日期", "起止日期", "Start and end dates"],
    required: ["必填", "必填", "Required"],
    task_name: ["任务名称", "任務名稱", "Task name"],
    enter_a_task_name: ["填写任务名称", "填寫任務名稱", "Enter a task name"],
    done: ["完成", "完成", "Done"],
    edit: ["编辑", "編輯", "Edit"],
    v0_50_characters: ["{{v0}}/50 字", "{{v0}}/50 字", "{{v0}}/50 characters"],
    question_preview: ["题量预览", "題量預覽", "Question preview"],
    practice_readiness: [
      "分题型预览",
      "分題型預覽",
      "Preview by question type"
    ],
    readiness_single_choice: ["单选", "單選", "Single choice"],
    readiness_source_and_batch: [
      "{{v0}} 项题源 · 首批 {{v1}} 题",
      "{{v0}} 項題源 · 首批 {{v1}} 題",
      "{{v0}} eligible items · {{v1}} in the first batch"
    ],
    readiness_no_eligible_source: [
      "没有符合当前设置的词义",
      "沒有符合目前設定的詞義",
      "No meanings match the current settings"
    ],
    readiness_missing_structure: [
      "缺少合适的语法结构",
      "缺少合適的語法結構",
      "No suitable grammatical pattern"
    ],
    readiness_insufficient_correct_options: [
      "同一结构下可确认的正确词义不足",
      "同一結構下可確認的正確詞義不足",
      "Too few verified meanings for the same pattern"
    ],
    readiness_evidence_incomplete: [
      "词义资料不足",
      "詞義資料不足",
      "Incomplete evidence for the meaning"
    ],
    multi_select_dictionary_evidence_incomplete: [
      "词义缺少可核对的词典证据",
      "詞義缺少可核對的詞典證據",
      "The meanings lack verifiable dictionary evidence"
    ],
    readiness_overlapping_correct_options: [
      "这个用法的正确词义有重叠",
      "這個用法的正確詞義有重疊",
      "The correct meanings overlap for this usage"
    ],
    readiness_preparing_distractors: [
      "错项正在审核",
      "錯項正在審核",
      "Distractors are being reviewed"
    ],
    readiness_target_unaligned: [
      "词义无法与题源词典准确对应",
      "詞義無法與題源詞典準確對應",
      "The meaning could not be matched to the source dictionary"
    ],
    readiness_insufficient_distractors: [
      "缺少安全的干扰项",
      "缺少安全的干擾項",
      "Too few unambiguous distractors"
    ],
    readiness_missing_spelling_clue: [
      "缺少能明确指向词形的中文线索",
      "缺少能明確指向詞形的中文線索",
      "No Chinese clue that identifies a specific form"
    ],
    readiness_missing_official_audio: [
      "缺少当前口音和词形的正式示范音",
      "缺少目前口音和詞形的正式示範音",
      "No published audio for the selected accent and form"
    ],
    readiness_missing_translation_example: [
      "缺少符合设置的已发布中英例句",
      "缺少符合設定的已發布中英例句",
      "No suitable published bilingual example"
    ],
    readiness_not_in_first_batch: [
      "有题源，本批未排入",
      "有題源，本批未排入",
      "Eligible items are available but none are in the first batch"
    ],
    preparing_practice: [
      "正在准备练习…",
      "正在準備練習…",
      "Preparing practice…"
    ],
    calculating_eligible_questions: [
      "正在计算可出题数量…",
      "正在計算可出題數量…",
      "Calculating eligible questions…"
    ],
    coverage_tasks_are_not_ready_yet_your_draft_is_preserved: [
      "覆盖任务功能尚未就绪，草稿已保留。",
      "覆蓋任務功能尚未就緒，草稿已保留。",
      "Coverage tasks are not ready yet. Your draft is preserved."
    ],
    recalculate: ["重新计算", "重新計算", "Recalculate"],
    available_for_practice: ["可练习", "可練習", "Available for practice"],
    items: ["项内容", "項內容", "items"],
    view_excluded_content_and_rules: [
      "查看未纳入内容与规则",
      "檢視未納入內容與規則",
      "View excluded content and rules"
    ],
    including: ["· 含", "· 含", "· Including"],
    custom_words: ["个自定义词", "個自定義詞", "custom words"],
    multiple_choice_is_preferred_content_without_reliable_options_uses_spell: [
      "优先出单选题，无法可靠出单选的内容使用拼写题。",
      "優先出單選題，無法可靠出單選的內容使用拼寫題。",
      "Multiple choice is preferred. Content without reliable options uses spelling."
    ],
    practise_only_content_with_reliable_multiple_choice_options_without_swit: [
      "仅练习可出单选的内容，不改为拼写。单选成绩不影响拼写掌握度。",
      "僅練習可出單選的內容，不改為拼寫。單選成績不影響拼寫掌握度。",
      "Practise only content with reliable multiple-choice options, without switching to spelling. Results do not affect spelling mastery."
    ],
    new_words_reviews_and_retries_follow_mastery_each_practice_starts_with_u: [
      "按掌握情况安排新学、复习和错题重练；每次先安排最多 20 题，含重练最多 30 题。",
      "按掌握情況安排新學、複習和錯題重練；每次先安排最多 20 題，含重練最多 30 題。",
      "New words, reviews and retries follow mastery. Each practice starts with up to 20 questions and includes up to 30 with retries."
    ],
    cover_a_cycle_using_the_daily_question_count_the_final_day_covers_only_t: [
      "按每日题量覆盖一轮，最后一天只练剩余内容。",
      "按每日題量覆蓋一輪，最後一天只練剩餘內容。",
      "Cover a cycle using the daily question count. The final day covers only the remaining content."
    ],
    cover_a_full_cycle_continue_across_days: [
      "完整覆盖一轮，可跨天继续。",
      "完整覆蓋一輪，可跨天繼續。",
      "Cover a full cycle; continue across days."
    ],
    at_the_planned_daily_rate_this_cycle_takes_about: [
      "按每天完成计划量，预计",
      "按每天完成計劃量，預計",
      "At the planned daily rate, this cycle takes about"
    ],
    learning_days: [
      "个学习日完成本轮。",
      "個學習日完成本輪。",
      "learning days."
    ],
    use_only_these: ["仅使用这", "僅使用這", "Use only these"],
    items_eligible_for_multiple_choice: [
      "项可出单选的内容",
      "項可出單選的內容",
      "items eligible for multiple choice"
    ],
    the_start_result_is_unconfirmed_retry_no_duplicate_practice_will_be_crea: [
      "开始结果尚未确认，请重试，不会重复创建练习。",
      "開始結果尚未確認，請重試，不會重複建立練習。",
      "The start result is unconfirmed. Retry; no duplicate practice will be created."
    ],
    the_creation_result_is_unconfirmed_your_draft_is_locked_retrying_uses_th: [
      "创建结果尚未确认，草稿已锁定；重试沿用同一请求，不会重复创建。",
      "建立結果尚未確認，草稿已鎖定；重試沿用同一請求，不會重複建立。",
      "The creation result is unconfirmed. Your draft is locked; retrying uses the same request without creating duplicates."
    ],
    view_saved_practice: [
      "查看已保存的练习",
      "檢視已儲存的練習",
      "View saved practice"
    ],
    starting: ["正在开始…", "正在開始…", "Starting…"],
    retry_starting_practice: [
      "重试开始练习",
      "重試開始練習",
      "Retry starting practice"
    ],
    retry_original_creation_request: [
      "重试原创建请求",
      "重試原建立請求",
      "Retry original creation request"
    ],
    original_question_mode: [
      "原有抽题模式",
      "原有抽題模式",
      "Original question mode"
    ],
    folder_over_limit: [
      "选中后共 {{n}} 份词表，最多可选 {{limit}} 份。请进入文件夹逐份选择。",
      "選取後共 {{n}} 份詞表，最多可選 {{limit}} 份。請進入資料夾逐份選擇。",
      "This would select {{n}} lists. The limit is {{limit}}. Open the folder to choose individual lists."
    ],
    picker_limit: [
      "本次最多选择 5 份词表",
      "本次最多選擇 5 份詞表",
      "Select up to 5 word lists"
    ],
    empty_folder: ["暂无词表", "暫無詞表", "No word lists"],
    unavailable_folder: [
      "文件夹包含空词表或不可用词表，请进入目录逐份选择。",
      "資料夾包含空詞表或無法使用的詞表，請進入目錄逐份選擇。",
      "This folder contains empty or unavailable lists. Select lists individually."
    ],
    already_included: ["已全部添加", "已全部新增", "Already added"],
    back_to_lists: ["返回选择", "返回選擇", "Back to selection"],
    search_with_limit: [
      "{{v0}}（最多 100 字）",
      "{{v0}}（最多 100 字）",
      "{{v0}} (max 100 characters)"
    ],
    search_lists: ["搜索词表", "搜尋詞表", "Search word lists"],
    could_not_select_try_again: [
      "选择失败，请重试。",
      "選擇失敗，請重試。",
      "Could not select. Try again."
    ],
    word_list_sources: ["词表来源", "詞表來源", "Word list sources"],
    created_by_me: ["我创建的", "我建立的", "Created by me"],
    my_favourites: ["我收藏的", "我收藏的", "My favourites"],
    public_word_lists: ["公开词表", "公開詞表", "Public word lists"],
    search_word_lists_or_folders: [
      "搜索词表或文件夹",
      "搜尋詞表或資料夾",
      "Search word lists or folders"
    ],
    word_list_directory: ["词表目录", "詞表目錄", "Word list directory"],
    root_folder: ["根目录", "根目錄", "Root folder"],
    could_not_load: ["读取失败", "讀取失敗", "Could not load"],
    no_matching_sources: [
      "没有匹配的词表或文件夹",
      "沒有符合的詞表或資料夾",
      "No matching word lists or folders"
    ],
    no_sources_here: [
      "这里还没有可选词表",
      "這裡還沒有可選詞表",
      "No word lists here yet"
    ],
    loading_word_lists: [
      "正在读取词表…",
      "正在讀取詞表…",
      "Loading word lists…"
    ],
    select_folder_v0: [
      "选择文件夹 {{v0}}",
      "選擇資料夾 {{v0}}",
      "Select folder {{v0}}"
    ],
    folder: ["文件夹 ·", "資料夾 ·", "Folder ·"],
    source_unavailable_2: [
      "· 来源不可用",
      "· 來源不可用",
      "· Source unavailable"
    ],
    word_lists_to_confirm: [
      "待确认词表",
      "待確認詞表",
      "Word lists to confirm"
    ],
    deselect_v0: ["取消选择 {{v0}}", "取消選擇 {{v0}}", "Deselect {{v0}}"],
    remove: ["移除", "移除", "Remove"],
    selected: ["已选", "已選", "Selected"],
    word_lists_3: ["份词表", "份詞表", "word lists"],
    expanding: ["正在展开…", "正在展開…", "Expanding…"],
    confirm_selection: ["确认选择", "確認選擇", "Confirm selection"],
    v0_target_meanings_v1_available_for_multiple_choice_v2_unavailable: [
      "{{v0}} 个目标词义 ·{{v1}} 个可出单选 · {{v2}} 个暂不可用",
      "{{v0}} 個目標詞義 ·{{v1}} 個可出單選 · {{v2}} 個暫不可用",
      "{{v0}} target meanings · {{v1}} available for multiple choice · {{v2}} unavailable"
    ],
    showing_the_first_v0_items_v1_unavailable_in_total: [
      "当前列出前 {{v0}} 项，共 {{v1}} 项暂不可用。",
      "當前列出前{{v0}} 項，共 {{v1}} 項暫不可用。",
      "Showing the first {{v0}} items; {{v1}} unavailable in total."
    ],
    v0_v1_with_v2_unavailable_questions: [
      "{{v0}}/{{v1}}，不可用 {{v2}} 题。",
      "{{v0}}/{{v1}}，不可用{{v2}} 題。",
      "{{v0}}/{{v1}}, with {{v2}} unavailable questions."
    ],
    v0_meanings_can_be_reconfirmed_including_v1_with_changed_content_v2_rema: [
      "可重新确认 {{v0}} 个词义，其中 {{v1}} 个内容有变；仍不可用 {{v2}} 个，继续保留原进度。",
      "可重新確認{{v0}} 個詞義，其中 {{v1}} 個內容有變；仍不可用{{v2}} 個，繼續保留原進度。",
      "{{v0}} meanings can be reconfirmed, including {{v1}} with changed content. {{v2}} remain unavailable; existing progress is preserved."
    ],
    new_cycle_v0_questions_starting_no_earlier_than_v1: [
      "新轮共 {{v0}} 题，最早从 {{v1}} 开始。",
      "新輪共{{v0}} 題，最早從 {{v1}} 開始。",
      "New cycle: {{v0}} questions, starting no earlier than {{v1}}."
    ],
    unstudied_v0_needs_consolidation_v1_confirmed_across_days_v2: [
      "未学词义 {{v0}} · 待巩固 {{v1}} · 已跨天确认 {{v2}}",
      "未學詞義{{v0}} · 待鞏固 {{v1}} · 已跨天確認 {{v2}}",
      "Unstudied: {{v0}} · Needs consolidation: {{v1}} · Confirmed across days: {{v2}}"
    ],
    due_for_review_v0: [
      "到期复习 {{v0}} 题",
      "到期複習{{v0}} 題",
      "Due for review: {{v0}}"
    ],
    v0_questions_have_unavailable_sources_mastery_progress_is_preserved: [
      "有 {{v0}} 题来源不可用，掌握进度已保留。",
      "有{{v0}} 題來源不可用，掌握進度已保留。",
      "{{v0}} questions have unavailable sources. Mastery progress is preserved."
    ],
    cycle_v0_v1: [
      "第 {{v0}} 轮 ·{{v1}}",
      "第{{v0}} 輪 ·{{v1}}",
      "Cycle {{v0}} · {{v1}}"
    ],
    covered_this_cycle_v0_v1: [
      "本轮已覆盖 {{v0}}/{{v1}} 题",
      "本輪已覆蓋{{v0}}/{{v1}} 題",
      "Covered this cycle: {{v0}}/{{v1}}"
    ],
    covered_v0_answerable_v1_unavailable_v2: [
      "已覆盖 {{v0}} · 仍可答 {{v1}} · 不可用 {{v2}}",
      "已覆蓋{{v0}} · 仍可答{{v1}} · 不可用 {{v2}}",
      "Covered: {{v0}} · Answerable: {{v1}} · Unavailable: {{v2}}"
    ],
    scheduled_dates_v0_to_v1_the_business_day_changes_at_04_00_beijing_time: [
      "日期计划：{{v0}} 至 {{v1}}，北京时间 04:00 换日。",
      "日期計劃：{{v0}} 至{{v1}}，北京時間 04:00 換日。",
      "Scheduled dates: {{v0}} to {{v1}}. The business day changes at 04:00 Beijing time."
    ],
    cycle_v0: ["第 {{v0}} 轮 · ", "第{{v0}} 輪 · ", "Cycle {{v0}} · "],
    coverage_v0_v1: [
      " · 覆盖 {{v0}}/{{v1}} 题",
      " · 覆蓋{{v0}}/{{v1}} 題",
      " · Coverage: {{v0}}/{{v1}}"
    ],
    next_v0_days: ["未来 {{v0}} 天", "未來 {{v0}} 天", "Next {{v0}} days"],
    daily_v0_questions: [
      "每日 {{v0}} 题",
      "每日{{v0}} 題",
      "Daily: {{v0}} questions"
    ],
    v0_v1_answered_v2_correct: [
      "{{v0}}/{{v1}} 题，答对 {{v2}} 题",
      "{{v0}}/{{v1}} 題，答對 {{v2}} 題",
      "{{v0}}/{{v1}} answered; {{v2}} correct"
    ],
    task_cycle_v0_v1_v2_covered_v3_unavailable: [
      "任务当前第 {{v0}} 轮已覆盖 {{v1}}/{{v2}} 题 · 不可用 {{v3}} 题",
      "任務當前第{{v0}} 輪已覆蓋 {{v1}}/{{v2}} 題 · 不可用 {{v3}} 題",
      "Task cycle {{v0}}: {{v1}}/{{v2}} covered · {{v3}} unavailable"
    ],
    answered_v0_v1_correct_v2: [
      "已答 {{v0}}/{{v1}} 题 · 答对 {{v2}} 题",
      "已答{{v0}}/{{v1}} 題 · 答對 {{v2}} 題",
      "Answered: {{v0}}/{{v1}} · Correct: {{v2}}"
    ],
    question_v0: ["第 {{v0}} 题", "第{{v0}} 題", "Question {{v0}}"],
    single_choice_meanings: [
      "{{v0}} 个释义可练",
      "{{v0}} 個釋義可練",
      "{{v0}} meanings to practise"
    ],
    single_choice_meanings_with_batch_limit: [
      "{{v0}} 个释义可练，首批最多 20 题",
      "{{v0}} 個釋義可練，首批最多 20 題",
      "{{v0}} meanings to practise, up to 20 questions to start"
    ],
    no_single_choice_meanings: [
      "这份词表暂时没有能出单选题的释义，可以试试其他题型。",
      "這份詞表暫時沒有能出單選題的釋義，可以試試其他題型。",
      "No meanings in this list are ready for single-choice practice yet. Try another question type."
    ],
    skip_meanings_without_single_choice_questions: [
      "暂时出不了单选题的释义会跳过，不会改成拼写题。",
      "暫時出不了單選題的釋義會跳過，不會改成拼寫題。",
      "Meanings without a single-choice question are skipped, not tested as spelling."
    ],
    view_skipped_meanings: [
      "查看跳过的释义",
      "查看跳過的釋義",
      "See skipped meanings"
    ],
    available_for_practice_v0: [
      "可练习 {{v0}} 项内容",
      "可練習{{v0}} 項內容",
      "Available for practice: {{v0}}"
    ],
    v0_v1_includes_v2_custom_words: [
      "{{v0}}/ {{v1}} · 含 {{v2}} 个自定义词",
      "{{v0}}/ {{v1}} · 含 {{v2}} 個自定義詞",
      "{{v0}} / {{v1}} · Includes {{v2}} custom words"
    ],
    at_the_planned_daily_rate_this_cycle_takes_about_v0_learning_days: [
      "按每天完成计划量，预计 {{v0}} 个学习日完成本轮。",
      "按每天完成計劃量，預計 {{v0}} 個學習日完成本輪。",
      "At the planned daily rate, this cycle takes about {{v0}} learning days."
    ],
    use_only_these_v0_items_eligible_for_multiple_choice: [
      "仅使用这 {{v0}} 项可出单选的内容",
      "僅使用這{{v0}} 項可出單選的內容",
      "Use only these {{v0}} items eligible for multiple choice"
    ],
    selected_word_lists_v0: [
      "已选 {{v0}} 份词表",
      "已選{{v0}} 份詞表",
      "Selected word lists: {{v0}}"
    ],
    first_learning_day_v0: [
      "开始学习日：{{v0}}",
      "開始學習日：{{v0}}",
      "First learning day: {{v0}}"
    ],
    v0_entries: [" · {{v0}} 个词条", " · {{v0}} 個詞條", " · {{v0}} entries"],
    v0_v1_word_lists: [
      " · {{v0}} · {{v1}} 个词表",
      " · {{v0}} · {{v1}} 個詞表",
      " · {{v0}} · {{v1}} word lists"
    ],
    v0_v1_questions: [
      "{{v0}}/{{v1}} 题",
      "{{v0}}/{{v1}} 題",
      "{{v0}}/{{v1}} questions"
    ],
    note_v0_2: ["备注：{{v0}}", "備註：{{v0}}", "Note: {{v0}}"],
    v0_entries_2: ["{{v0}} 个词条", "{{v0}} 個詞條", "{{v0}} entries"],
    v0_source_unavailable: [
      "{{v0}} · 来源不可用",
      "{{v0}} · 來源不可用",
      "{{v0}} · Source unavailable"
    ],
    v0_v1_entries: [
      "{{v0}}· {{v1}} 个词条",
      "{{v0}}· {{v1}} 個詞條",
      "{{v0}} · {{v1}} entries"
    ],
    v0_entries_3: ["· {{v0}} 个词条", "· {{v0}} 個詞條", "· {{v0}} entries"]
  } as const,
  {
    organise_my_word_lists: "Organize my word lists",
    original_question_mode_existing_task_and_history_behaviour_is_preserved:
      "Original question mode · Existing task and history behavior is preserved.",
    cancelled: "Canceled",
    practice_completed_correct_words_await_confirmation_on_later_days_unfini:
      "Practice completed. Correct words await confirmation on later days; unfinished retries are prioritized in later reviews.",
    check_unavailable_content_and_confirm_you_will_practise_only_available_c:
      "Check unavailable content and confirm you will practice only available content.",
    multiple_choice_is_not_ready_yet_you_can_practise_spelling:
      "Multiple choice is not ready yet. You can practice spelling.",
    practise_only_content_with_reliable_multiple_choice_options_without_swit:
      "Practice only content with reliable multiple-choice options, without switching to spelling. Results do not affect spelling mastery.",
    my_favourites: "My favorites"
  },
  {
    not_started_today_v0_questions_available: {
      parameter: "v0",
      one: "Not started today; {{v0}} question available"
    },
    v0_questions_daily_day_changes_at_04_00_beijing_time: {
      parameter: "v0",
      one: "{{v0}} question daily · Day changes at 04:00 Beijing time"
    },
    showing_the_first_v0_items_v1_unavailable_in_total: {
      parameter: "v0",
      one: "Showing the first {{v0}} item; {{v1}} unavailable in total."
    },
    v0_meanings_can_be_reconfirmed_including_v1_with_changed_content_v2_rema: {
      parameter: "v0",
      one: "{{v0}} meaning can be reconfirmed, including {{v1}} with changed content. {{v2}} remain unavailable; existing progress is preserved."
    },
    new_cycle_v0_questions_starting_no_earlier_than_v1: {
      parameter: "v0",
      one: "New cycle: {{v0}} question, starting no earlier than {{v1}}."
    },
    v0_questions_have_unavailable_sources_mastery_progress_is_preserved: {
      parameter: "v0",
      one: "{{v0}} question has an unavailable source. Mastery progress is preserved."
    },
    next_v0_days: {
      parameter: "v0",
      one: "Next {{v0}} day"
    },
    daily_v0_questions: {
      parameter: "v0",
      one: "Daily: {{v0}} question"
    },
    single_choice_meanings: {
      parameter: "v0",
      one: "{{v0}} meaning to practise"
    },
    v0_v1_includes_v2_custom_words: {
      parameter: "v2",
      one: "{{v0}} / {{v1}} · Includes {{v2}} custom word"
    },
    at_the_planned_daily_rate_this_cycle_takes_about_v0_learning_days: {
      parameter: "v0",
      one: "At the planned daily rate, this cycle takes about {{v0}} learning day."
    },
    use_only_these_v0_items_eligible_for_multiple_choice: {
      parameter: "v0",
      one: "Use only these {{v0}} item eligible for multiple choice"
    },
    v0_entries: {
      parameter: "v0",
      one: " · {{v0}} entry"
    },
    v0_v1_word_lists: {
      parameter: "v1",
      one: " · {{v0}} · {{v1}} word list"
    },
    v0_v1_questions: {
      parameter: "v1",
      one: "{{v0}}/{{v1}} question"
    },
    v0_entries_2: {
      parameter: "v0",
      one: "{{v0}} entry"
    },
    v0_v1_entries: {
      parameter: "v1",
      one: "{{v0}} · {{v1}} entry"
    },
    v0_entries_3: {
      parameter: "v0",
      one: "· {{v0}} entry"
    },
    v1_more_learning_days_from_v0: {
      parameter: "v1",
      one: "· {{v1}} more learning day from {{v0}}"
    },
    v0_unavailable_questions: {
      parameter: "v0",
      one: "· {{v0}} unavailable question"
    }
  }
);
