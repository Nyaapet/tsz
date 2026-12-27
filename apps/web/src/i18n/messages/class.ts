import { defineWebMessages } from "../catalog";
export const webClass = /* @__PURE__ */ defineWebMessages("webClass", {
  audience: ["布置对象", "佈置對象", "Recipients"],
  whole: ["整班", "整班", "Whole classes"],
  individual: ["指定学生", "指定學生", "Selected students"],
  pick_class: ["选择班级", "選擇班級", "Select classes"],
  pick_students: ["选择学生", "選擇學生", "Select students"],
  pick_confirm: ["确认选择", "確認選擇", "Confirm selection"],
  pick_other: ["切换班级", "切換班級", "Change class"],
  pick_required: [
    "请选择班级或学生。",
    "請選擇班級或學生。",
    "Choose classes or students."
  ],
  list_required: ["请选择词表。", "請選擇詞表。", "Choose a word list."],
  not_set: ["学习设置未完成", "學習設定未完成", "Study settings incomplete"],
  none_available: [
    "没有可练习的题目",
    "沒有可練習的題目",
    "No eligible questions"
  ],
  expand_items: [
    "查看全部 {{n}} 项",
    "檢視全部 {{n}} 項",
    "Show all {{n}} selections"
  ],
  undo: ["撤销", "復原", "Undo"],
  omitted: ["已移出本次任务", "已移出本次任務", "Removed from this task"],
  dictation_hint: ["听录音填空", "聽錄音填空", "Fill the gap by ear"],
  one_round: [
    "不限时，做完一轮结束。完成后可再补练 7 个完整学习日。",
    "不限時，做完一輪結束。完成後可再補練 7 個完整學習日。",
    "One round with no deadline. Extra practice stays open for seven full study days after completion."
  ],
  all_formats: ["全选可用题型", "全選可用題型", "Select all available formats"],
  formats_hint: [
    "勾选的题型可组合使用。跟读需要麦克风。",
    "勾選的題型可組合使用。跟讀需要麥克風。",
    "Selected formats may be combined. Reading aloud requires a microphone."
  ],
  minima: [
    "设置每人最低题数",
    "設定每人最低題數",
    "Minimum questions per student"
  ],
  minimum_label: [
    "{{type}}最低题数",
    "{{type}}最低題數",
    "Minimum for {{type}}"
  ],
  minimum_hint: [
    "按整份任务计算，留空表示不设最低数。跟读最低数需要有效录音。",
    "按整份任務計算，留空表示不設最低數。跟讀最低數需要有效錄音。",
    "Minimums apply to the whole task. Leave blank for none. Reading aloud requires that many valid recordings."
  ],
  bad_minimum: [
    "最低题数须为非负整数。",
    "最低題數須為非負整數。",
    "Enter a non-negative whole number."
  ],
  minimum_value: ["至少 {{n}} 题", "至少 {{n}} 題", "Minimum {{n}}"],
  daily_schedule: ["每日安排", "每日安排", "Daily schedule"],
  dates_required: [
    "请选择起止日期。",
    "請選擇起止日期。",
    "Select both dates."
  ],
  past_date: [
    "开始日期已过，请重新选择。",
    "開始日期已過，請重新選擇。",
    "The start date has passed. Choose new dates."
  ],
  bad_name: [
    "请填写 1–50 字的任务名称，不可含控制字符。",
    "請填寫 1–50 字的任務名稱，不可含控制字元。",
    "Use 1–50 characters without control characters."
  ],
  no_buffer: [
    "没有缓冲日，漏做可能无法按时完成。",
    "沒有緩衝日，漏做可能無法按時完成。",
    "There are no spare days. Missing a day may prevent completion."
  ],
  gap_count: [
    "按当前进度还差 {{n}} 题",
    "按目前進度還差 {{n}} 題",
    "Short by {{n}} questions at this pace"
  ],
  extend_day: ["延至 {{date}}", "延至 {{date}}", "Extend to {{date}}"],
  raise_count: [
    "改为每天 {{n}} 题",
    "改為每天 {{n}} 題",
    "Set {{n}} questions per day"
  ],
  due_time: [
    "北京时间 {{date}} 04:00 截止",
    "北京時間 {{date}} 04:00 截止",
    "Due {{date}} at 04:00 Beijing time"
  ],
  daily_summary: [
    "每天最多 {{count}} 题，按计划需 {{days}} 个学习日",
    "每天最多 {{count}} 題，按計畫需 {{days}} 個學習日",
    "Up to {{count}} questions per day over {{days}} study days"
  ],
  today_remaining: [
    "发布后即可开始，首日还剩约 {{n}} 分钟。",
    "發佈後即可開始，首日還剩約 {{n}} 分鐘。",
    "Available on publication, with about {{n}} minutes left on the first day."
  ],
  future_start: [
    "开始日北京时间 04:00 开放作答。",
    "開始日北京時間 04:00 開放作答。",
    "Available from 04:00 Beijing time on the start date."
  ],
  days_span: ["共 {{n}} 天", "共 {{n}} 天", "{{n}} days"],
  estimating: ["正在计算题量…", "正在計算題量…", "Calculating questions…"],
  not_ready: [
    "要求未满足，请调整对象、词表或题型。",
    "要求未滿足，請調整對象、詞表或題型。",
    "Change recipients, word lists or formats to meet the requirements."
  ],
  coverage_summary: [
    "每人 {{n}} 题",
    "每人 {{n}} 題",
    "{{n}} questions per student"
  ],
  type_coverage: [
    "{{n}}/{{total}} 人有题",
    "{{n}}/{{total}} 人有題",
    "Available to {{n}}/{{total}} students"
  ],
  group_summary: [
    "按等级和口音查看",
    "按等級和口音檢視",
    "By level and accent"
  ],
  group_size: ["{{n}} 人", "{{n}} 人", "{{n}} students"],
  gap_audio: ["缺少匹配的录音", "缺少符合的錄音", "Matching audio unavailable"],
  gap_used: [
    "目标已用于其他题型",
    "目標已用於其他題型",
    "Targets used by other formats"
  ],
  gap_minimum: [
    "每人还缺 {{n}} 题",
    "每人還缺 {{n}} 題",
    "Short by {{n}} per student"
  ],
  remove_format: ["移除{{name}}", "移除{{name}}", "Remove {{name}}"],
  unique_count: ["去重 {{n}} 人", "去重 {{n}} 人", "{{n}} unique students"],
  roster: ["查看名单", "檢視名單", "View recipients"],
  excluded_roster: [
    "查看 {{n}} 人原因",
    "檢視 {{n}} 人原因",
    "Why {{n}} students are excluded"
  ],
  send_count: ["预计发给 {{n}} 人", "預計發給 {{n}} 人", "For {{n}} students"],
  partial_confirm: [
    "仅向符合条件的 {{n}} 人发布",
    "僅向符合條件的 {{n}} 人發佈",
    "Assign only to the {{n}} eligible students"
  ],
  grant_confirm: [
    "仅在本次任务中向{{name}}的 {{n}} 名接收学生开放私密词表",
    "僅在本次任務中向{{name}}的 {{n}} 名接收學生開放私密詞表",
    "Share private lists with the {{n}} recipients in {{name}} for this task only"
  ],
  publication_conflict: [
    "本次发布与已有任务的提交记录冲突。请先查看教学任务，避免重复发布。",
    "本次發佈與已有任務的提交記錄衝突。請先檢視教學任務，避免重複發佈。",
    "This submission conflicts with an earlier assignment. Check your tasks before trying again."
  ],
  existing_tasks: ["查看已有任务", "檢視已有任務", "View existing tasks"],
  publish_count: [
    "确认发布给 {{n}} 人",
    "確認發佈給 {{n}} 人",
    "Assign to {{n}} students"
  ],
  not_published: ["该班不发布", "該班不發佈", "No recipients in this class"],
  ended: ["老师已结束", "老師已結束", "Ended by teacher"],
  partial_done: [
    "部分完成 · 题源失效",
    "部分完成 · 題源失效",
    "Partially completed · content unavailable"
  ],
  unavailable_count: [
    "{{n}} 题已失效",
    "{{n}} 題已失效",
    "{{n}} questions unavailable"
  ],
  end_task: ["提前结束", "提前結束", "End early"],
  end_confirm: ["确认结束", "確認結束", "End task"],
  end_impact: [
    "影响 {{n}} 人，其中 {{unfinished}} 人未完成。",
    "影響 {{n}} 人，其中 {{unfinished}} 人未完成。",
    "Affects {{n}} students, including {{unfinished}} who have not finished."
  ],
  end_note: [
    "停止整份任务的作答和补练，保留已交成绩。结束后不能恢复。",
    "停止整份任務的作答和補練，保留已交成績。結束後不能恢復。",
    "Stops answers and extra practice in all classes. Submitted results are kept. This cannot be undone."
  ],
  published_count: ["发布时接收", "發佈時接收", "Assigned at publication"],
  active_count: ["当前有效", "目前有效", "Currently eligible"],
  paused_count: ["受限人数", "受限人數", "Affected students"],
  first_answers: ["首答成绩", "首答成績", "First attempts"],
  first_total: ["总题数", "總題數", "Questions"],
  first_submitted: ["首答", "首答", "Answered"],
  first_correct: ["独立正确", "獨立正確", "Correct unaided"],
  graded: ["可判", "可判", "Graded"],
  ungraded: ["未评测", "未評測", "Ungraded"],
  skipped: ["跳过", "跳過", "Skipped"],
  batch: ["本批进度", "本批進度", "Batch progress"],
  batch_done: ["本批已完成", "本批已完成", "Batch complete"],
  next_batch: ["继续下一批", "繼續下一批", "Next batch"],
  required_audio: [
    "本题需要提交有效录音，请允许麦克风访问后跟读。",
    "本題需要提交有效錄音，請允許麥克風存取後跟讀。",
    "This question requires a valid recording. Allow microphone access and read aloud."
  ],
  remedy: ["开始补练", "開始補練", "Start extra practice"],
  remedy_note: [
    "补练不会改变首答成绩。",
    "補練不會改變首答成績。",
    "Extra practice does not change your first score."
  ],
  remedy_remaining: [
    "还可补练 {{n}} 个学习日",
    "還可補練 {{n}} 個學習日",
    "{{n}} study days left for extra practice"
  ],
  remedy_wait: [
    "补练需间隔 10 分钟，请稍后再试。",
    "補練需間隔 10 分鐘，請稍後再試。",
    "Allow 10 minutes between attempts. Try again later."
  ],
  remedy_done: [
    "暂无待补练的题目。",
    "暫無待補練的題目。",
    "No questions left for extra practice."
  ],
  remedy_back: ["返回主练", "返回主練", "Back to task"],
  day_changed: [
    "已进入新的学习日，请重新核对日期和接收名单。",
    "已進入新的學習日，請重新核對日期和接收名單。",
    "A new study day has started. Check the dates and recipients again."
  ],
  daily_carry: [
    "漏做的题目顺延，每天仍受上限限制。截止后停止作答和补练。",
    "漏做的題目順延，每天仍受上限限制。截止後停止作答和補練。",
    "Unfinished questions carry over within the daily limit. All practice ends at the deadline."
  ],
  not_enough: ["可用题目不足", "可用題目不足", "Not enough questions"],
  dictation_disabled: [
    "暂无可用听写材料",
    "暫無可用聽寫材料",
    "No dictation recordings available"
  ],
  target_count: [
    "已选 {{n}} 个班级",
    "已選 {{n}} 個班級",
    "Selected classes · {{n}}"
  ],
  member_count: [
    "已选 {{n}} 条成员关系",
    "已選 {{n}} 條成員關係",
    "Selected memberships · {{n}}"
  ],
  class_count_limit: [
    "最多选择 {{n}} 个班级",
    "最多選擇 {{n}} 個班級",
    "Select up to {{n}} classes"
  ],
  source_expired: [
    "该词表已不可用，请移除后重新选择。",
    "該詞表已無法使用，請移除後重新選擇。",
    "This list is unavailable. Remove it and choose another."
  ],
  title: ["我的班级", "我的班級", "My classes"],
  review: ["去处理", "去處理", "Review"],
  joined_classes: ["已加入的班级", "已加入的班級", "Joined classes"],
  left_class: ["已离班", "已離班", "Left class"],
  declined: ["未通过", "未通過", "Declined"],
  reapply: ["重新申请", "重新申請", "Apply again"],
  view_tasks: ["查看任务", "查看任務", "View tasks"],
  workspace: ["教学工作台", "教學工作臺", "Teaching workspace"],
  detail: ["班级详情", "班級詳情", "Class details"],
  search: [
    "搜索班级名称、班级码或学校",
    "搜尋班級名稱、班級碼或學校",
    "Search by class, code or school"
  ],
  create: ["创建班级", "建立班級", "Create class"],
  created: ["班级已创建", "班級已建立", "Class created"],
  creating: ["正在创建…", "正在建立…", "Creating…"],
  created_at: ["创建时间", "建立時間", "Created"],
  cancel: ["取消", "取消", "Cancel"],
  name: ["班级名称", "班級名稱", "Class name"],
  example: ["例如 四年级一班", "例如 四年級一班", "e.g. Year 4, Class A"],
  campus_optional: [
    "学校名称（选填）",
    "學校名稱（選填）",
    "School name (optional)"
  ],
  edit_campus: ["编辑学校名称", "編輯學校名稱", "Edit school name"],
  save_campus: ["保存", "儲存", "Save"],
  campus_length_error: [
    "学校名称最多 50 个字符。",
    "學校名稱最多 50 個字元。",
    "Use up to 50 characters for the school name."
  ],
  campus_save_error: [
    "学校保存失败，请重试。",
    "學校儲存失敗，請重試。",
    "Could not save the school name. Try again."
  ],
  code: ["班级码", "班級碼", "Class code"],
  copy: ["复制班级码", "複製班級碼", "Copy class code"],
  copied: ["已复制", "已複製", "Copied"],
  manual: [
    "复制失败，请手动复制班级码。",
    "複製失敗，請手動複製班級碼。",
    "Select and copy the class code manually."
  ],
  join_hint: [
    "输入老师提供的班级码，即可申请加入。",
    "輸入老師提供的班級碼，即可申請加入。",
    "Use the class code from your teacher to request to join."
  ],
  empty: ["还没有班级", "還沒有班級", "No classes yet"],
  missing: ["没有匹配的班级", "沒有符合的班級", "No matching classes"],
  clear: ["清除搜索", "清除搜尋", "Clear search"],
  loading: ["正在加载…", "正在載入…", "Loading…"],
  error: [
    "加载失败，请重试。",
    "載入失敗，請重試。",
    "Could not load. Please try again."
  ],
  not_found: [
    "班级不存在或你没有查看权限。",
    "班級不存在或你沒有檢視權限。",
    "Class not found or access denied."
  ],
  save_error: [
    "未能确认创建结果，请先回到列表检查。",
    "無法確認建立結果，請先回到清單檢查。",
    "Check your class list before trying again."
  ],
  retry: ["重试", "重試", "Try again"],
  members: ["成员", "成員", "Members"],
  sources: ["词表", "詞表", "Word lists"],
  tasks: ["任务", "任務", "Tasks"],
  teaching_tasks: ["教学任务", "教學任務", "Teaching tasks"],
  class_tasks: ["班级任务", "班級任務", "Class tasks"],
  invite: ["邀请学生", "邀請學生", "Invite students"],
  copy_invite: ["复制邀请信息", "複製邀請資訊", "Copy invitation"],
  invitation: [
    "请在学生工作台的「我的班级」中点「加入班级」，输入班级码 {{code}}。",
    "請在學生工作臺的「我的班級」中點「加入班級」，輸入班級碼 {{code}}。",
    "In My classes, choose Join class and enter {{code}}."
  ],
  pending_count: [
    "{{n}} 份入班申请待处理",
    "{{n}} 份入班申請待處理",
    "Pending requests · {{n}}"
  ],
  applications: ["入班申请", "入班申請", "Join requests"],
  no_requests: ["没有待处理的申请", "沒有待處理的申請", "No pending requests"],
  approve: ["通过", "通過", "Approve"],
  reject: ["拒绝", "拒絕", "Decline"],
  posting: ["正在提交…", "正在提交…", "Submitting…"],
  conflict: [
    "数据已变化，请重新加载后确认。",
    "資料已變更，請重新載入後確認。",
    "The data changed. Reload and confirm again."
  ],
  invalid: [
    "请检查填写内容和词表可用性后重试。",
    "請檢查填寫內容及詞表可用性後重試。",
    "Check your entries and list availability, then try again."
  ],
  slow: [
    "尝试次数过多，请稍后重试。",
    "嘗試次數過多，請稍後再試。",
    "Too many attempts. Please try again later."
  ],
  lost: [
    "内容不存在或你已无权访问。",
    "內容不存在或你已無權存取。",
    "Content unavailable or access lost."
  ],
  uncertain: [
    "未能确认结果，请重试。",
    "無法確認結果，請重試。",
    "Could not confirm the result. Try again."
  ],
  no_match: ["没有匹配的结果", "沒有符合的結果", "No matches"],
  refresh: ["刷新", "重新整理", "Refresh"],
  member_query: ["搜索学生姓名", "搜尋學生姓名", "Search by student name"],
  source_query: ["搜索词表名称", "搜尋詞表名稱", "Search by list name"],
  task_query: ["搜索任务名称", "搜尋任務名稱", "Search by task name"],
  no_members: ["还没有成员", "還沒有成員", "No members yet"],
  join_with_class_code: [
    "学生可以用班级码申请加入。",
    "學生可以用班級碼申請加入。",
    "Students can request to join with the class code."
  ],
  offline_leave: [
    "当前离线，未发送退班请求。请联网后重试。",
    "目前離線，未傳送退班請求。請連線後重試。",
    "You’re offline. Your request wasn’t sent. Reconnect and try again."
  ],
  unavailable_lists: [
    "暂时无法查看本班词表，请联系老师。",
    "暫時無法檢視本班詞表，請聯絡老師。",
    "You can’t view these class lists yet. Contact your teacher."
  ],
  no_sources: ["未添加班级词表", "未新增班級詞表", "No class word lists yet"],
  no_tasks: ["还没有任务", "還沒有任務", "No tasks yet"],
  task_period: ["任务范围", "任務範圍", "Task scope"],
  current_tasks: ["当前任务", "目前任務", "Current tasks"],
  history_tasks: ["历史任务", "歷史任務", "Task history"],
  no_history_tasks: [
    "还没有历史任务",
    "還沒有歷史任務",
    "No historical tasks yet"
  ],
  sort: ["成员排序", "成員排序", "Sort members"],
  member_ranking: ["成员排名", "成員排名", "Member rankings"],
  sorting_members: ["正在更新排名…", "正在更新排名…", "Updating rankings…"],
  by_progress: ["学习进度从高到低", "學習進度從高到低", "Highest progress"],
  by_accuracy: ["正确率从高到低", "正確率從高到低", "Highest accuracy"],
  by_answered: ["答题数从多到少", "答題數從多到少", "Most answers"],
  by_joined: ["最早加入在前", "最早加入在前", "Earliest join date"],
  student: ["学生", "學生", "Student"],
  coverage: ["学习进度", "學習進度", "Progress"],
  long_progress: ["长期学习进度", "長期學習進度", "Ongoing progress"],
  accuracy: ["正确率", "正確率", "Accuracy"],
  answered: ["已答题数", "已答題數", "Answers"],
  correct: ["答对了", "答對了", "Correct"],
  wrong: ["正确答案", "正確答案", "Correct answer"],
  more: ["更多", "更多", "More"],
  remove: ["移出班级", "移出班級", "Remove from class"],
  remove_warning: [
    "将{{student}}移出{{name}}？移出后，该学生将无法继续仅由本班分配的任务。已保存的学习记录会保留。",
    "將{{student}}移出{{name}}？移出後，該學生將無法繼續僅由本班分配的任務。已儲存的學習記錄會保留。",
    "Remove {{student}} from {{name}}? They will lose access to tasks assigned only through this class. Saved records will remain."
  ],
  removed_member: [
    "已移出{{student}}",
    "已移出{{student}}",
    "Removed {{student}}"
  ],
  british: ["英式", "英式", "British"],
  american: ["美式", "美式", "American"],
  missing_prefs: ["待设置", "待設定", "Setup pending"],
  missing_count: [
    "{{n}} 名成员待设置，请提醒他们完成学习引导。",
    "{{n}} 名成員待設定，請提醒他們完成學習引導。",
    "{{n}} students still need to complete learning setup."
  ],
  study: ["本班长期学习", "本班長期學習", "Ongoing class study"],
  shared: [
    "相同平台词义可同时计入多份词表，总进度按词义去重。",
    "相同平台詞義可同時計入多份詞表，總進度按詞義去重。",
    "Shared meanings count in each list, but only once in the total."
  ],
  unavailable_source: [
    "来源不可用，请移除或更换词表。",
    "來源無法使用，請移除或更換詞表。",
    "Source unavailable. Remove or replace this list."
  ],
  add_to_classes: ["添加到班级", "新增到班級", "Add to classes"],
  next_step: ["下一步", "下一步", "Continue"],
  list_count: ["共 {{n}} 份词表", "共 {{n}} 份詞表", "{{n}} word lists"],
  all_added: ["已全部添加", "已全部新增", "Already added"],
  add_missing: [
    "已有 {{matched}} 份，本次新增 {{add}} 份",
    "已有 {{matched}} 份，本次新增 {{add}} 份",
    "Already added: {{matched}} · To add: {{add}}"
  ],
  no_capacity: [
    "添加后将超过 100 份，请减少选择。",
    "新增後將超過 100 份，請減少選擇。",
    "This would exceed 100 lists. Select fewer lists."
  ],
  add_impact: [
    "新增 {{n}} 份词表，涉及 {{members}} 名成员。",
    "新增 {{n}} 份詞表，涉及 {{members}} 名成員。",
    "Adding {{n}} lists for {{members}} members."
  ],
  confirm_add: ["确认添加", "確認新增", "Confirm addition"],
  add_success: ["添加成功", "新增成功", "Added"],
  finish_adding: ["关闭", "關閉", "Close"],
  add: ["添加词表", "新增詞表", "Add word lists"],
  reader_back: ["返回班级词表", "返回班級詞表", "Back to class lists"],
  reader_stats: ["作答统计", "作答統計", "Answer statistics"],
  reader_progress: ["词汇练习记录", "詞彙練習記錄", "Word practice history"],
  reader_changed: [
    "词表版本已变化，请重新打开。若仍无法阅读，请联系教师同步词表。",
    "詞表版本已變更，請重新開啟。若仍無法閱讀，請聯絡教師同步詞表。",
    "Reopen this list. If it remains unavailable, ask the teacher to sync it."
  ],
  source_actions: ["词表操作", "詞表操作", "List actions"],
  source_author: ["作者 {{name}}", "作者 {{name}}", "By {{name}}"],
  view_source: ["查看词表", "檢視詞表", "View list"],
  sync: ["同步更新", "同步更新", "Sync changes"],
  sync_notice: [
    "原词表有更新，确认后才会调整学习范围。",
    "原詞表有更新，確認後才會調整學習範圍。",
    "The original has changed. Confirm to update the study scope."
  ],
  drop: ["移除词表", "移除詞表", "Remove list"],
  confirm_drop: ["确认移除", "確認移除", "Confirm removal"],
  confirm_edit: ["确认更新", "確認更新", "Confirm update"],
  pause: [
    "移除最后一份词表后，班级常规学习将暂停。",
    "移除最後一份詞表後，班級常規學習將暫停。",
    "Removing the last list pauses ongoing study."
  ],
  drop_hint: [
    "只从本班长期学习移除，保留历史记录。原词表和另行引用它的 {{n}} 项作业不受影响。",
    "只從本班長期學習移除，保留歷史記錄。原詞表和另行引用它的 {{n}} 項作業不受影響。",
    "Only ongoing class study changes. History, the original list and {{n}} other assignments stay intact."
  ],
  starter_check: ["检查启蒙题目", "檢查啟蒙題目", "Check starter questions"],
  starter_blocked: [
    "{{n}} 名启蒙学生没有可练题目，请调整词表。",
    "{{n}} 名啟蒙學生沒有可練題目，請調整詞表。",
    "No questions for {{n}} starter students. Adjust the word lists."
  ],
  starter_choose: [
    "启蒙学生没有可练题目，请更换词表或调整接收对象。",
    "啟蒙學生沒有可練題目，請更換詞表或調整接收對象。",
    "Choose another list or change the recipients so starter students can practise."
  ],
  starter_wait: [
    "请等老师补充适合你的题目。",
    "請等老師補充適合你的題目。",
    "Your teacher needs to add questions for your level."
  ],
  starter_ready: [
    "只为缺少题目的启蒙组补题，保留已有进度。",
    "只為缺少題目的啟蒙組補題，保留已有進度。",
    "Add missing starter questions and keep existing progress."
  ],
  starter_confirm: ["确认补题", "確認補題", "Add questions"],
  starter_unchanged: [
    "当前没有需要补充的启蒙题目。",
    "目前沒有需要補充的啟蒙題目。",
    "No starter questions need to be added."
  ],
  source_impact: [
    "涉及 {{n}} 名成员，新增 {{add}} 个目标，移除 {{drop}} 个目标。",
    "涉及 {{n}} 名成員，新增 {{add}} 個目標，移除 {{drop}} 個目標。",
    "Members affected · {{n}}. Targets added · {{add}}. Targets removed · {{drop}}."
  ],
  private_grant: [
    "同意仅向「{{name}}」的在班学生开放所选的 {{n}} 份私密词表内容。",
    "同意僅向「{{name}}」的在班學生開放所選的 {{n}} 份私密詞表內容。",
    "Share the selected private lists ({{n}}) with current members of {{name}} for this task only."
  ],
  private: ["私密", "私密", "Private"],
  public: ["公开", "公開", "Public"],
  words: ["词汇数", "詞彙數", "Words"],
  custom: ["自定义词", "自訂詞", "Custom words"],
  questions: ["可出题数", "可出題數", "Questions"],
  varies: ["因学习设置而异", "依學習設定而異", "Varies by settings"],
  likes: ["点赞", "按讚", "Likes"],
  favourites: ["收藏", "收藏", "Favourites"],
  coins: ["投币", "投幣", "Tips"],
  already: ["已添加", "已新增", "Already added"],
  unshareable: [
    "无法分享，请选择有内容的公开词表或自己的可用草稿。",
    "無法分享，請選擇有內容的公開詞表或自己的可用草稿。",
    "Choose a non-empty public list or your own eligible draft."
  ],
  limit: [
    "本次最多选择 {{n}} 份词表",
    "本次最多選擇 {{n}} 份詞表",
    "Select up to {{n}} lists"
  ],
  fixed: ["班级常规学习", "班級常規學習", "Regular class study"],
  daily: ["每日任务", "每日任務", "Daily task"],
  longterm: ["长期任务", "長期任務", "Long-term task"],
  fixed_note: ["随班级词表更新", "隨班級詞表更新", "Updates with class lists"],
  ready: ["进行中", "進行中", "In progress"],
  scheduled: ["未开始", "未開始", "Not started"],
  completed: ["已完成", "已完成", "Completed"],
  expired: ["已失效", "已失效", "Expired"],
  expired_hint: [
    "已到期或分配已结束",
    "已到期或分配已結束",
    "Deadline passed or assignment ended"
  ],
  paused: ["已暂停", "已暫停", "Paused"],
  no_participants: ["暂无成员", "暫無成員", "No participants"],
  blocked: [
    "部分学习内容不可用",
    "部分學習內容無法使用",
    "Some content is unavailable"
  ],
  average: ["平均总进度", "平均總進度", "Mean progress"],
  median: ["中位进度", "中位進度", "Median progress"],
  today: ["今日进度", "今日進度", "Today"],
  today_mean: ["今日平均进度", "今日平均進度", "Mean today"],
  class_accuracy: ["班级正确率", "班級正確率", "Class accuracy"],
  completion_rate: ["完成率", "完成率", "Completion rate"],
  completion_summary: [
    "{{completed}} / {{total}} 人完成",
    "{{completed}} / {{total}} 人完成",
    "{{completed}} / {{total}} completed"
  ],
  task_information: ["任务信息", "任務資訊", "Task information"],
  daily_count: ["每日题量", "每日題量", "Questions per day"],
  starts: ["开始日期", "開始日期", "Start date"],
  ends: ["截止日期", "截止日期", "End date"],
  other_classes: ["另 {{n}} 班", "另 {{n}} 班", "{{n}} more classes"],
  view_task: ["查看任务", "檢視任務", "View task"],
  view_named_task: [
    "查看任务：{{name}}",
    "檢視任務：{{name}}",
    "View task: {{name}}"
  ],
  manage: ["管理词表", "管理詞表", "Manage lists"],
  assign: ["布置任务", "佈置任務", "Assign task"],
  task_name: ["任务名称", "任務名稱", "Task name"],
  kind: ["任务类型", "任務類型", "Task type"],
  format: ["题型", "題型", "Question format"],
  format_unavailable: [
    "当前未启用评阅服务",
    "目前未啟用評閱服務",
    "Assessment is not available"
  ],
  choose_formats: [
    "至少选择一种题型。",
    "至少選擇一種題型。",
    "Select at least one question type."
  ],
  missing_formats: [
    "以下题型无法出题：{{formats}}",
    "以下題型無法出題：{{formats}}",
    "No questions are available for: {{formats}}"
  ],
  configured_formats: ["组合题型", "組合題型", "Mixed question types"],
  format_separator: ["、", "、", ", "],
  spelling: ["看中文写英文", "看中文寫英文", "English spelling"],
  mixed: ["单选和拼写", "單選和拼寫", "Choice and spelling"],
  choice: ["单选", "單選", "Multiple choice"],
  all: ["全部班级", "全部班級", "All classes"],
  targets: ["目标班级", "目標班級", "Target classes"],
  excluded: ["不可参与", "無法參與", "Ineligible"],
  participating: ["参与人数", "參與人數", "Participants"],
  preview: ["发布前预览", "發佈前預覽", "Preview assignment"],
  publish: ["确认发布", "確認發佈", "Publish"],
  no_eligible: [
    "没有可参与的学生，请调整班级或词表。",
    "沒有可參與的學生，請調整班級或詞表。",
    "No eligible students. Change the classes or lists."
  ],
  short: [
    "计划天数不足，请延长日期或增加每日题量。",
    "計畫天數不足，請延長日期或增加每日題量。",
    "Extend the schedule or increase the daily target."
  ],
  task_dates: ["任务日期（选填）", "任務日期（選填）", "Task dates (optional)"],
  date_help: [
    "学习日按北京时间 04:00 换日。",
    "學習日按北京時間 04:00 換日。",
    "Learning days start at 04:00 Beijing time."
  ],
  count_help: [
    "每天 1–{{max}} 题",
    "每天 1–{{max}} 題",
    "1–{{max}} questions per day"
  ],
  count_invalid: [
    "请输入 1–{{max}} 的整数。",
    "請輸入 1–{{max}} 的整數。",
    "Enter a whole number from 1 to {{max}}."
  ],
  partial: [
    "确认仅向符合条件的学生布置任务",
    "確認僅向符合條件的學生佈置任務",
    "Assign only to eligible students"
  ],
  exclude_reasons: [
    "{{settings}} 人待设置，{{empty}} 人无可练目标",
    "{{settings}} 人待設定，{{empty}} 人無可練目標",
    "Setup pending · {{settings}}. No eligible questions · {{empty}}."
  ],
  task_lists: [
    "选择 1–5 份词表。另选词表不改变班级常规学习。",
    "選擇 1–5 份詞表。另選詞表不改變班級常規學習。",
    "Choose 1–5 lists. This will not change ongoing study."
  ],
  choose: ["选择词表", "選擇詞表", "Choose word lists"],
  join: ["加入班级", "加入班級", "Join class"],
  verify: ["核对班级", "核對班級", "Check class"],
  enter_class: ["进入班级", "進入班級", "Open class"],
  class_teacher: ["创建老师", "建立老師", "Teacher"],
  joined_at: ["加入时间", "加入時間", "Joined"],
  inactive: [
    "教学已暂停，暂时无法查看班级内容。",
    "教學已暫停，暫時無法檢視班級內容。",
    "Teaching is paused. Class content is temporarily unavailable."
  ],
  leave: ["退出班级", "退出班級", "Leave class"],
  leave_title: ["退出「{{name}}」？", "退出「{{name}}」？", "Leave {{name}}?"],
  leave_text: [
    "退出后，你将无法查看本班详情，也不能继续仅由本班分配的任务。已保存的学习记录会保留。重新加入需要老师再次审核。",
    "退出後，你將無法檢視本班詳情，也不能繼續僅由本班分配的任務。已儲存的學習記錄會保留。重新加入需要老師再次審核。",
    "You’ll lose access to this class and assignments available only through it. Your study history will be kept. Rejoining requires teacher approval."
  ],
  unassigned: ["未分配给我", "未分配給我", "Not assigned to me"],
  intro: ["查看简介", "檢視簡介", "View summary"],
  published_at: ["发布时间", "發佈時間", "Published"],
  total_progress: ["总进度", "總進度", "Overall progress"],
  custom_tag: ["有自定义词汇", "有自訂詞彙", "Includes custom words"],
  questions_total: ["总题量", "總題量", "Total questions"],
  covered: ["已练", "已練", "Practised"],
  not_covered: ["未练", "未練", "Not practised"],
  class_count: ["（{{n}} 个班级）", "（{{n}} 個班級）", " ({{n}} classes)"],
  class_only: ["仅限班内学习", "僅限班內學習", "Class access only"],
  unavailable: ["暂不可用", "暫不可用", "Unavailable"],
  my_place: ["我的进度排名", "我的進度排名", "My progress rank"],
  accuracy_place: ["我的正确率排名", "我的正確率排名", "My accuracy rank"],
  rank: ["名次", "名次", "Rank"],
  position: ["第 {{n}} 名", "第 {{n}} 名", "#{{n}}"],
  tied: ["并列第 {{n}} 名", "並列第 {{n}} 名", "Tied for #{{n}}"],
  me: ["我", "我", "Me"],
  locate: ["定位到我", "定位到我", "Find me"],
  no_fixed: [
    "暂无班级常规学习",
    "暫無班級常規學習",
    "No ongoing class task yet"
  ],
  classmates: [
    "同班同学可以看到你的头像、昵称、学习等级、英美偏好和本班长期任务的进度、正确率及排名。",
    "同班同學可以看到你的頭像、暱稱、學習等級、英美偏好和本班長期任務的進度、正確率及排名。",
    "Classmates can see your avatar, name, level, English variant and your progress, accuracy and rank in the ongoing class task."
  ],
  privacy: [
    "入班后，老师能查看你在本班的学习进度、答题数和正确率。",
    "入班後，老師能檢視你在本班的學習進度、答題數和正確率。",
    "Your teacher can see your progress, number of answers and accuracy in this class."
  ],
  apply: ["提交申请", "提交申請", "Send request"],
  pending: ["等待审核", "等待審核", "Pending approval"],
  approved: ["已加入", "已加入", "Joined"],
  rejected: [
    "未通过，可重新申请",
    "未通過，可重新申請",
    "Declined. You can reapply."
  ],
  removed: [
    "已离班，可重新申请",
    "已離班，可重新申請",
    "No longer a member. You can reapply."
  ],
  code_help: [
    "6 位英文字母或数字，不区分大小写。",
    "6 位英文字母或數字，不分大小寫。",
    "Enter 6 letters (A–Z) or digits. Letters are case-insensitive."
  ],
  bad_code: [
    "班级码无效或无法申请该班级，请核对。",
    "班級碼無效或無法申請該班級，請核對。",
    "Check the class code. You cannot join this class."
  ],
  updated: [
    "学习范围已更新，新增 {{added}} 个目标，移除 {{removed}} 个目标。",
    "學習範圍已更新，新增 {{added}} 個目標，移除 {{removed}} 個目標。",
    "Study scope updated. Added · {{added}}. Removed · {{removed}}."
  ],
  resume: ["继续学习", "繼續學習", "Continue"],
  start: ["开始学习", "開始學習", "Start"],
  answer: ["英文答案", "英文答案", "English answer"],
  submit: ["提交答案", "提交答案", "Submit answer"],
  next: ["下一题", "下一題", "Next question"],
  done_today: ["已完成今日学习", "已完成今日學習", "Done for today"],
  no_goals: [
    "当前没有可练目标，请检查学习设置或联系老师。",
    "目前沒有可練目標，請檢查學習設定或聯絡老師。",
    "No questions available. Check your study settings or ask your teacher."
  ],
  my_tasks: ["我的任务", "我的任務", "My tasks"],
  repeat_preview: ["重新预览", "重新預覽", "Preview again"],
  schedule_ok: [
    "每日计划可覆盖本轮目标。",
    "每日計畫可涵蓋本輪目標。",
    "The daily plan covers all targets."
  ],
  change: ["调整内容", "調整內容", "Edit assignment"],
  selected_classes: ["已选班级", "已選班級", "Selected classes"],
  selected_sources: ["已选词表", "已選詞表", "Selected lists"],
  deselect: ["取消选择{{name}}", "取消選擇{{name}}", "Deselect {{name}}"],
  personal: ["个人任务", "個人任務", "Personal tasks"],
  max_sources: [
    "已达 100 份上限，移除词表后可继续添加。",
    "已達 100 份上限，移除詞表後可繼續新增。",
    "The 100-list limit has been reached. Remove a list to add another."
  ],
  answer_invalid: [
    "无法提交当前答案，请刷新题目后再试。",
    "無法提交目前答案，請重新整理題目後再試。",
    "Reload the question and try again."
  ],
  teacher_limit: [
    "需要学生身份才能练习班级任务。",
    "需要學生身分才能練習班級任務。",
    "A student account is required."
  ]
});
