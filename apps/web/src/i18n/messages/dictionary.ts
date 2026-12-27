import { defineWebMessages } from "../catalog";
export const webDictionary = /* @__PURE__ */ defineWebMessages(
  "webDictionary",
  {
    lookup_audio_scope: [
      "反馈会标记这段发音内容，编辑将核对它的所有音色和口音。",
      "回報會標記這段發音內容，編輯將核對它的所有音色和口音。",
      "This flags the pronunciation for review across all available voices and accents."
    ],
    lookup_refresh: ["刷新词条", "重新整理詞條", "Refresh entry"],
    lookup_report_target: [
      "选择具体内容",
      "選擇具體內容",
      "Select the affected item"
    ],
    lookup_pending_create: [
      "上次新建《{{name}}》的结果尚未确认，请重试核对。",
      "上次建立《{{name}}》的結果尚未確認，請重試核對。",
      "Retry to verify your previous request to create “{{name}}”."
    ],
    lookup_no_storage: [
      "无法暂存新建请求，请允许本机存储后重试。",
      "無法暫存建立請求，請允許本機儲存後重試。",
      "Enable session storage to create this list safely."
    ],
    lookup_select_again: [
      "词条版本已变化，请刷新后重新确认。",
      "詞條版本已變更，請重新整理後再次確認。",
      "This version changed. Refresh and confirm again."
    ],
    lookup_missing: [
      "暂未收录“{{term}}”",
      "暫未收錄「{{term}}」",
      "No exact match for “{{term}}”"
    ],
    lookup_english: [
      "目前支持英文单词和短语，请输入英文查询。",
      "目前支援英文單字與片語，請輸入英文查詢。",
      "Enter an English word or phrase."
    ],
    lookup_empty_hint: [
      "检查拼写，或申请补充这个词。",
      "檢查拼字，或申請補充這個詞。",
      "Check the spelling or request this entry."
    ],
    lookup_correct: ["你想查的是", "你想查的是", "Did you mean"],
    lookup_prefix: ["拼写建议", "拼字建議", "Spelling suggestions"],
    lookup_contains: [
      "包含这些字母的其他词条",
      "包含這些字母的其他詞條",
      "Other entries containing these letters"
    ],
    lookup_choose: [
      "请选择符合原句的用法",
      "請選擇符合原句的用法",
      "Choose the use that fits your sentence"
    ],
    lookup_open: [
      "选择词条查看详情",
      "選擇詞條查看詳情",
      "Select an entry to see details"
    ],
    lookup_clear: ["清空本机记录", "清空本機紀錄", "Clear local history"],
    lookup_version: [
      "词条已更新，以下为最新内容，请重新核对词义。",
      "詞條已更新，以下為最新內容，請重新核對詞義。",
      "This entry has changed. Review the latest meanings."
    ],
    lookup_regional: ["地区拼写", "地區拼法", "Regional spelling"],
    lookup_form: ["词形", "詞形", "Word form"],
    lookup_phrase: ["短语", "片語", "Phrase"],
    lookup_past: ["过去式", "過去式", "Past tense"],
    lookup_past_participle: ["过去分词", "過去分詞", "Past participle"],
    lookup_present_participle: ["现在分词", "現在分詞", "Present participle"],
    lookup_gerund: ["动名词", "動名詞", "Gerund"],
    lookup_plural: ["复数", "複數", "Plural"],
    lookup_third: ["第三人称单数", "第三人稱單數", "Third-person singular"],
    lookup_comparative: ["比较级", "比較級", "Comparative"],
    lookup_superlative: ["最高级", "最高級", "Superlative"],
    lookup_forms: ["词形与读音", "詞形與讀音", "Forms and pronunciation"],
    lookup_more: ["其他用法", "其他用法", "Other uses"],
    lookup_alt: ["查看其他释义", "查看其他釋義", "More definitions"],
    lookup_feedback: ["报告问题", "回報問題", "Report an issue"],
    lookup_request: ["申请补词", "申請補詞", "Request an entry"],
    lookup_missing_meaning: [
      "没找到需要的词义",
      "沒找到需要的詞義",
      "Missing meaning"
    ],
    lookup_definition: ["释义有误", "釋義有誤", "Incorrect definition"],
    lookup_example: ["例句有误", "例句有誤", "Incorrect example"],
    lookup_audio: ["发音有误", "發音有誤", "Incorrect pronunciation"],
    lookup_confirm: ["确认提交", "確認提交", "Submit"],
    lookup_report_term: [
      "仅向编辑提交这个英文单词或短语，请勿填写姓名或联系方式。",
      "僅向編輯提交這個英文單字或片語，請勿填寫姓名或聯絡方式。",
      "Send only this word or phrase to the editor. Do not include names or contact details."
    ],
    lookup_report_entry: [
      "将提交以下词条的位置、版本和问题类别。",
      "將提交以下詞條的位置、版本和問題類別。",
      "Send the entry location, version and issue type."
    ],
    lookup_received: [
      "已收到，待编辑核对。",
      "已收到，待編輯核對。",
      "Received for editorial review."
    ],
    lookup_limited: [
      "提交过于频繁，请稍后再试。",
      "提交過於頻繁，請稍後再試。",
      "Too many reports. Try again later."
    ],
    lookup_invalid: [
      "请只提交英文单词或短语。",
      "請只提交英文單字或片語。",
      "Submit only an English word or phrase."
    ],
    lookup_retry: [
      "暂未确认提交结果，请重试。",
      "暫未確認提交結果，請重試。",
      "Could not confirm your report. Try again."
    ],
    lookup_unavailable: [
      "当前版本暂不支持反馈。",
      "目前版本暫不支援回報。",
      "Feedback is unavailable in this version."
    ],
    lookup_wait: ["提交中…", "提交中…", "Submitting…"],
    lookup_no_entry: [
      "此词条已下架或不存在，请重新查询。",
      "此詞條已下架或不存在，請重新查詢。",
      "This entry is no longer available. Search again."
    ],
    lookup_variant: [
      "切换为{{variant}}",
      "切換為{{variant}}",
      "Switch to {{variant}}"
    ],

    add_meaning: ["加入词表", "加入詞表", "Add to word list"],
    add_unavailable: [
      "这个意思暂无可加入的中文释义",
      "這個意思暫無可加入的中文釋義",
      "No Chinese definition available to add"
    ],
    choose_definition: [
      "选择要练习的中文释义",
      "選擇要練習的中文釋義",
      "Choose a Chinese definition to practise"
    ],
    choose_list: [
      "选择我的草稿词表",
      "選擇我的草稿詞表",
      "Choose a draft word list"
    ],
    list_name: ["词表名称", "詞表名稱", "List name"],
    new_list: ["新建词表", "新建詞表", "New list"],
    create_and_add: ["创建并加入", "建立並加入", "Create and add"],
    confirm_add: ["确认加入", "確認加入", "Confirm"],
    existing: ["原有选择", "原有選擇", "Current selection"],
    will_select: ["确认后的练习释义", "確認後的練習釋義", "New selection"],
    no_selected: [
      "未指定练习释义",
      "未指定練習釋義",
      "No definitions selected"
    ],
    cancel: ["取消", "取消", "Cancel"],
    no_drafts: [
      "此页没有可用草稿，可新建词表。",
      "此頁沒有可用草稿，可建立詞表。",
      "No editable drafts on this page. Create a list instead."
    ],
    more_lists: ["更多词表", "更多詞表", "More lists"],
    list_busy: ["正在核对词表…", "正在核對詞表…", "Checking your list…"],
    list_failed: [
      "词表暂时无法读取，请重试。",
      "詞表暫時無法讀取，請重試。",
      "Could not load your list. Try again."
    ],
    list_invalid: [
      "词表不完整、已满或不可编辑，请检查词表或换一张。",
      "詞表不完整、已滿或無法編輯，請檢查詞表或改選其他詞表。",
      "This list is incomplete, full or read-only. Check it or choose another."
    ],
    list_stale: [
      "词条或词表已变化，请刷新后重新选择。",
      "詞條或詞表已變更，請重新整理後再選擇。",
      "The entry or list changed. Refresh and select again."
    ],
    list_full: [
      "最多选择三个独立词义，请先到词表调整。",
      "最多選擇三個獨立詞義，請先到詞表調整。",
      "Choose up to three distinct meanings. Edit your list first."
    ],
    list_conflict: [
      "请检查释义是否重复、重叠或已不可用。",
      "請檢查釋義是否重複、重疊或已不可用。",
      "Check for overlapping, duplicate or unavailable definitions."
    ],
    list_unknown: [
      "未能确认保存结果。重试会核对同一次请求。",
      "無法確認儲存結果。重試會核對同一次請求。",
      "Save status unknown. Retry to verify the same request."
    ],
    list_readback: [
      "已提交，暂时无法核对词表。",
      "已提交，暫時無法核對詞表。",
      "Submitted. Could not verify the list yet."
    ],
    list_verify: ["重新核对", "重新核對", "Check again"],
    list_saved: [
      "已加入《{{name}}》",
      "已加入《{{name}}》",
      "Added to {{name}}"
    ],
    list_duplicate: [
      "这个意思已在《{{name}}》中",
      "這個意思已在《{{name}}》中",
      "This meaning is already in {{name}}"
    ],
    view_list: ["查看词表", "查看詞表", "View list"],
    practice_list: ["练这张词表", "練這張詞表", "Practise this list"],
    practice_note: [
      "练习范围是整张词表。拼写等题型可能考到同一词的其他意思。",
      "練習範圍是整張詞表。拼字等題型可能考到同一個詞的其他意思。",
      "Practice covers the entire list. Spelling and other exercises may include other meanings of this word."
    ],
    continue_lookup: ["继续查词", "繼續查詞", "Keep looking up words"],
    audio_provenance_for_this_content_is_unconfirmed_playback_is_unavailable: [
      "当前正文的音频来源未确认，暂不可播放",
      "當前正文的音訊來源未確認，暫不可播放",
      "Audio provenance for this content is unconfirmed; playback is unavailable"
    ],
    no_published_audio_for_this_accent: [
      "当前口音暂无正式音频",
      "當前口音暫無正式音訊",
      "No published audio for this accent"
    ],
    browser_voice_hint: [
      "暂无正式音频，点击使用浏览器朗读",
      "暫無正式音訊，點擊使用瀏覽器朗讀",
      "No published audio. Click to use browser speech"
    ],
    play_v0_with_browser_voice: [
      "用浏览器朗读 {{v0}}",
      "用瀏覽器朗讀 {{v0}}",
      "Read {{v0}} with the browser"
    ],
    browser_voice_unavailable: [
      "当前设备没有可用的英语浏览器语音",
      "目前裝置沒有可用的英語瀏覽器語音",
      "No English browser voice is available on this device"
    ],
    browser_voice_playing: ["朗读中", "朗讀中", "Reading"],
    other_voice: ["其他音色", "其他音色", "Other voice"],
    v0_v1_additional_voice_v2: [
      "{{v0}}（{{v1}}补充音色 {{v2}}）",
      "{{v0}}（{{v1}}補充音色 {{v2}}）",
      "{{v0}} ({{v1}} additional voice {{v2}})"
    ],
    search_history: ["搜索历史", "搜尋歷史", "Search history"],
    delete_history_item_v0: [
      "删除历史 {{v0}}",
      "刪除歷史 {{v0}}",
      "Delete history item {{v0}}"
    ],
    recent: ["最近查过", "最近查過", "Recent searches"],
    suggestions: ["查词建议", "查詞建議", "Suggestions"],
    dictionary: ["词典", "詞典", "Dictionary"],
    find_english_entries: [
      "查找英文词条",
      "查詢英文詞條",
      "Find English entries"
    ],
    enter_a_keyword_to_look_up_a_word: [
      "输入英文单词或短语",
      "輸入英文單字或片語",
      "Enter an English word or phrase"
    ],
    search: ["查询", "查詢", "Search"],
    enter_an_entry_keyword_of_1_100_characters: [
      "请输入 1–100 个字符的词条关键词",
      "請輸入 1–100 個字元的詞條關鍵詞",
      "Enter an entry keyword of 1–100 characters"
    ],
    search_results: ["查询结果", "查詢結果", "Search results"],
    searching: ["查询中…", "查詢中…", "Searching…"],
    search_failed_try_again: [
      "查询暂时失败，请重试。",
      "查詢暫時失敗，請重試。",
      "Search failed. Try again."
    ],
    search_again: ["重新查询", "重新查詢", "Search again"],
    v0_entries_found: [
      "找到 {{v0}} 条词条",
      "找到 {{v0}} 條詞條",
      "{{v0}} entries found"
    ],
    no_results_for_v0_try_another_spelling_or_a_shorter_keyword: [
      "没有找到“{{v0}}”，试试其他拼写或更短的关键词。",
      "沒有找到“{{v0}}”，試試其他拼寫或更短的關鍵詞。",
      "No results for “{{v0}}”. Try another spelling or a shorter keyword."
    ],
    grammar_structures: ["语法结构", "語法結構", "Grammar structures"],
    load_more: ["加载更多词条", "載入更多詞條", "Load more entries"],
    loading_more: [
      "正在加载更多词条…",
      "正在載入更多詞條…",
      "Loading more entries…"
    ],
    load_more_failed: [
      "更多词条加载失败",
      "更多詞條載入失敗",
      "Could not load more entries"
    ],
    end_of_results: [
      "已显示全部 {{v0}} 条",
      "已顯示全部 {{v0}} 條",
      "All {{v0}} entries shown"
    ],
    from_start: ["从头查看结果", "從頭查看結果", "View results from the start"],
    view_entry_details: [
      "，查看词条详情",
      "，檢視詞條詳情",
      ", view entry details"
    ],
    no_level_definition: [
      "暂无适合当前等级的释义",
      "暫無適合目前等級的釋義",
      "No definitions at your level yet"
    ],
    no_definitions_yet: ["暂无释义", "暫無釋義", "No definitions yet"],
    play_grammar_structure: [
      "播放语法结构",
      "播放語法結構",
      "Play grammar structure"
    ],
    back_to_search_results: [
      "返回查询结果",
      "返回查詢結果",
      "Back to search results"
    ],
    loading_entry_details: [
      "加载词条详情…",
      "載入詞條詳情…",
      "Loading entry details…"
    ],
    entry_details_unavailable: [
      "词条详情暂不可用",
      "詞條詳情暫不可用",
      "Entry details unavailable"
    ],
    the_entry_may_have_been_withdrawn_or_the_network_is_unavailable: [
      "词条可能已撤回，或网络暂时不可用。",
      "詞條可能已撤回，或網路暫時不可用。",
      "The entry may have been withdrawn, or the network is unavailable."
    ],
    retry: ["重试", "重試", "Retry"],
    other_spellings_2: ["其他拼写：", "其他拼寫：", "Other spellings: "],
    british: ["英式", "英式", "British"],
    american: ["美式", "美式", "American"],
    common: ["通用", "通用", "Common"],
    play_v0_spelling: [
      "播放 {{v0}} 拼写",
      "播放 {{v0}} 拼寫",
      "Play {{v0}} spelling"
    ],
    play_v0_pronunciation: [
      "播放 {{v0}} 发音",
      "播放 {{v0}} 發音",
      "Play {{v0}} pronunciation"
    ],
    meaning: ["词义", "詞義", "Meaning"],
    play_english_definition: [
      "播放英文释义",
      "播放英文釋義",
      "Play English definition"
    ],
    sentences: ["例句", "例句", "Sentences"],
    play_example: ["播放例句", "播放例句", "Play example"],
    other_spellings_v0: [
      "其他拼写：{{v0}}",
      "其他拼寫：{{v0}}",
      "Other spellings: {{v0}}"
    ],
    meaning_v0: ["词义 {{v0}}", "詞義 {{v0}}", "Meaning {{v0}}"]
  } as const,
  {},
  {
    v0_entries_found: {
      parameter: "v0",
      one: "{{v0}} entry found"
    }
  }
);
