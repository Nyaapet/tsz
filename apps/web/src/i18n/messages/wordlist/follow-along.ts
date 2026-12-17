import { defineWebMessages } from "../../catalog";

export const webFollowAlong = /* @__PURE__ */ defineWebMessages(
  "webFollowAlong",
  {
    title: ["跟读练习", "跟讀練習", "Read aloud"],
    start_practice: ["开始跟读", "開始跟讀", "Start practice"],
    resume_practice: ["继续跟读", "繼續跟讀", "Resume practice"],
    preferences: ["学习偏好", "學習偏好", "Learning preferences"],
    accent_us: ["美式", "美式", "American English"],
    accent_uk: ["英式", "英式", "British English"],
    round_accent: [
      "本轮口音：{{accent}}",
      "本輪口音：{{accent}}",
      "Pronunciation: {{accent}}"
    ],
    empty_accent: [
      "这张词表暂时没有可跟读的{{accent}}示范音。",
      "這份詞表暫時沒有可跟讀的{{accent}}示範音。",
      "This list has no practice audio in {{accent}} yet."
    ],
    eligible: [
      "本轮有 {{count}} 个词条可跟读。",
      "本輪有 {{count}} 個詞條可跟讀。",
      "{{count}} items are available this round."
    ],
    unavailable: [
      "这张词表暂时无法进行跟读练习。",
      "這份詞表暫時無法進行跟讀練習。",
      "Read-aloud practice is currently unavailable for this word list."
    ],
    student_required: [
      "请使用学生账号进行跟读练习。",
      "請使用學生帳號進行跟讀練習。",
      "Use a student account for read-aloud practice."
    ],
    loading: [
      "正在加载跟读练习…",
      "正在載入跟讀練習…",
      "Loading read-aloud practice…"
    ],
    load_failed: [
      "暂时无法加载跟读练习，请重试。",
      "暫時無法載入跟讀練習，請重試。",
      "Could not load read-aloud practice. Try again."
    ],
    no_eligible_words: [
      "当前口音没有可跟读的词条。",
      "目前口音沒有可跟讀的詞條。",
      "No items are available for your selected pronunciation."
    ],
    start_failed: [
      "暂时无法开始练习，请重试。",
      "暫時無法開始練習，請重試。",
      "Could not start the round. Try again."
    ],
    back_to_word_list: ["返回词表", "返回詞表", "Back to word list"],
    retry: ["重试", "重試", "Try again"],
    progress: [
      "本轮已处理题目",
      "本輪已處理題目",
      "Questions handled this round"
    ],
    position: [
      "第 {{current}} 题，共 {{total}} 题",
      "第 {{current}} 題，共 {{total}} 題",
      "Question {{current}} of {{total}}"
    ],
    end_practice: ["结束练习", "結束練習", "End practice"],
    end_title: ["结束本轮练习？", "結束本輪練習？", "End this round?"],
    end_description: [
      "还没推进的题目将计为未练习。",
      "還沒推進的題目將計為未練習。",
      "Questions you haven’t moved past will count as unpractised."
    ],
    keep_practising: ["继续练习", "繼續練習", "Keep practising"],
    read_aloud: ["请朗读", "請朗讀", "Read aloud"],
    american: ["美音", "美式發音", "American"],
    british: ["英音", "英式發音", "British"],
    play_american: [
      "播放美音示范",
      "播放美式示範",
      "Play the American pronunciation"
    ],
    play_british: [
      "播放英音示范",
      "播放英式示範",
      "Play the British pronunciation"
    ],
    more_meanings: ["更多释义", "更多釋義", "More meanings"],
    fewer_meanings: ["收起释义", "收起釋義", "Show fewer meanings"],
    microphone_notice: [
      "需使用麦克风，录音将用于语音评测。",
      "需使用麥克風，錄音將用於語音評估。",
      "A microphone is required. Recordings are sent for assessment."
    ],
    practice_rule: [
      "每次最多 20 题。未确认和跳过的词可在结束后单独练习。",
      "每次最多 20 題。未確認和跳過的詞可在結束後單獨練習。",
      "Up to 20 questions per session. Practise unconfirmed and skipped items separately afterwards."
    ],
    autoplay: ["自动播放示范", "自動播放示範", "Auto-play examples"],
    autoplay_short: ["自动播放", "自動播放", "Auto-play"],
    compare: [
      "对比示范和自己的录音，再试一次。",
      "對比示範和自己的錄音，再試一次。",
      "Compare your recording with the example and try again."
    ],
    replay_failed: [
      "无法回放，请重试。",
      "無法回放，請重試。",
      "Could not play your recording. Try again."
    ],
    finish: ["完成练习", "完成練習", "Finish practice"],
    finish_records_result: [
      "点「完成练习」记录最后一题。",
      "點「完成練習」記錄最後一題。",
      "Choose Finish practice to save the last result."
    ],
    review: [
      "重练 {{count}} 个词条",
      "重練 {{count}} 個詞條",
      "Practise again ({{count}})"
    ],
    review_title: ["跟读自练", "跟讀自練", "Self-practice"],
    review_note: [
      "仅在本机录音回听，不计入成绩。",
      "僅在本機錄音回聽，不計入成績。",
      "Record and listen on this device only. No grades are changed."
    ],
    review_done: ["完成自练", "完成自練", "Finish self-practice"],
    review_back: ["返回结果", "返回結果", "Back to results"],
    recorded: [
      "已录好，听听自己的发音",
      "已錄好，聽聽自己的發音",
      "Listen to your pronunciation"
    ],
    start_recording: ["开始录音", "開始錄音", "Start recording"],
    stop_recording: ["停止录音", "停止錄音", "Stop recording"],
    record_again: ["重新录音", "重新錄音", "Record again"],
    play_my_recording: ["听我的录音", "聽我的錄音", "Play my recording"],
    stop_playback: ["停止回放", "停止播放", "Stop playback"],
    requesting_microphone: [
      "正在请求麦克风权限…",
      "正在要求麥克風權限…",
      "Requesting microphone access…"
    ],
    recording: ["正在录音", "正在錄音", "Recording"],
    recording_time: [
      "{{elapsed}} / {{limit}} 秒",
      "{{elapsed}} / {{limit}} 秒",
      "{{elapsed}} / {{limit}} sec"
    ],
    assessing: ["正在评测…", "正在評估…", "Assessing your recording…"],
    cancel_recording: ["取消录音", "取消錄音", "Cancel recording"],
    cancel_assessment: ["取消评测", "取消評估", "Cancel assessment"],
    cancelling_assessment: [
      "正在取消评测…",
      "正在取消評估…",
      "Cancelling assessment…"
    ],
    cancel_assessment_failed: [
      "暂时无法确认是否已取消评测，请重试。",
      "暫時無法確認是否已取消評估，請重試。",
      "Could not confirm cancellation. Try cancelling again."
    ],
    processing: ["正在处理录音…", "正在處理錄音…", "Processing recording…"],
    confirmed: [
      "已识别到 {{word}}",
      "已辨識到 {{word}}",
      "Recognised {{word}}"
    ],
    uncertain: [
      "这次跟读未确认",
      "這次跟讀未確認",
      "This attempt was not confirmed"
    ],
    advance_records_result: [
      "点「下一题」记录本题结果。",
      "選取「下一題」記錄本題結果。",
      "Choose Next question to save this result."
    ],
    no_speech: [
      "没有听清，请重新录音",
      "沒有聽清，請重新錄音",
      "No clear speech heard. Try recording again."
    ],
    microphone_unsupported: [
      "请在支持录音的浏览器中通过 HTTPS 打开练习。",
      "請在支援錄音的瀏覽器中透過 HTTPS 開啟練習。",
      "Open this practice over HTTPS in a browser that supports recording."
    ],
    microphone_denied: [
      "请在浏览器的站点设置中允许使用麦克风，然后重试。",
      "請在瀏覽器的網站設定中允許使用麥克風，然後重試。",
      "Allow microphone access in your browser’s site settings, then try again."
    ],
    microphone_unavailable: [
      "无法使用麦克风，请检查设备连接，然后重试。",
      "無法使用麥克風，請檢查裝置連線，然後重試。",
      "The microphone is unavailable. Check your device and try again."
    ],
    recording_failed: [
      "录音未能读取，请重新录音。",
      "無法讀取錄音，請重新錄音。",
      "Could not read the recording. Try recording again."
    ],
    assessment_pending: [
      "评测仍在进行，请稍后重试。",
      "評估仍在進行，請稍後重試。",
      "Assessment is still in progress. Try again shortly."
    ],
    assessment_failed: [
      "评测暂不可用，可重试或重新录音。",
      "暫時無法評估，可重試或重新錄音。",
      "Assessment is unavailable. Try again or make a new recording."
    ],
    assessment_rate_limited: [
      "刚刚评测次数较多，请稍后重试。",
      "剛剛評估次數較多，請稍後重試。",
      "Too many assessments just now. Try again shortly."
    ],
    retry_assessment: ["重试评测", "重試評估", "Retry assessment"],
    question_unavailable: [
      "这道题已不可用。",
      "這道題已無法作答。",
      "This question is no longer available."
    ],
    skip: ["跳过本题", "跳過本題", "Skip question"],
    next: ["下一题", "下一題", "Next question"],
    saving: ["正在保存进度…", "正在儲存進度…", "Saving progress…"],
    save_failed: [
      "暂时无法确认进度是否已保存。",
      "暫時無法確認進度是否已儲存。",
      "Could not confirm that your progress was saved."
    ],
    retry_progress: ["重试加载进度", "重試載入進度", "Retry loading progress"],
    completed: ["本轮练习结束", "本輪練習結束", "Round finished"],
    back_to_task: ["返回任务", "返回任務", "Back to task"],
    count_confirmed: ["已确认", "已確認", "Confirmed"],
    count_uncertain: ["未确认", "未確認", "Unconfirmed"],
    confirmation_rate: ["确认率", "確認率", "Confirmation rate"],
    incomplete_results: [
      "本轮已确认 {{count}} 题。部分结果不可见，无法计算确认率。下方分类只统计可见结果。",
      "本輪已確認 {{count}} 題。部分結果無法查看，無法計算確認率。下方分類只統計可見結果。",
      "Confirmed this round: {{count}}. Some results are unavailable, so the rate cannot be calculated. Categories below count visible results only."
    ],
    rate_basis: [
      "确认率只统计已评测的录音。自练不会更改本轮结果。",
      "確認率只統計已評估的錄音。自練不會更改本輪結果。",
      "Only assessed recordings count towards this rate. Self-practice does not change your results."
    ],
    count_skipped: ["已跳过", "已跳過", "Skipped"],
    count_unpracticed: ["未练习", "未練習", "Unpractised"],
    restart: ["再练一轮", "再練一輪", "Practise again"],
    noun: ["名词", "名詞", "Noun"],
    verb: ["动词", "動詞", "Verb"],
    adjective: ["形容词", "形容詞", "Adjective"],
    adverb: ["副词", "副詞", "Adverb"],
    pronoun: ["代词", "代詞", "Pronoun"],
    determiner: ["限定词", "限定詞", "Determiner"],
    preposition: ["介词", "介詞", "Preposition"],
    conjunction: ["连词", "連詞", "Conjunction"],
    interjection: ["感叹词", "感嘆詞", "Interjection"],
    numeral: ["数词", "數詞", "Numeral"],
    particle: ["小品词", "小品詞", "Particle"]
  } as const,
  {
    end_description:
      "Questions you haven’t moved past will count as unpracticed.",
    keep_practising: "Keep practicing",
    count_unpracticed: "Unpracticed",
    restart: "Practice again"
  }
);
