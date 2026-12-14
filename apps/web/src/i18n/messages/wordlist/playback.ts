import { defineWebMessages } from "../../catalog";
export const webPlayback = defineWebMessages(
  "webPlayback",
  {
    play: ["全文播放", "全文播放", "Play full list"],
    pause: ["暂停播放", "暫停播放", "Pause"],
    resume: ["继续播放", "繼續播放", "Resume"],
    replay: ["重新播放", "重新播放", "Replay"],
    previous: ["上一词", "上一詞", "Previous word"],
    next: ["下一词", "下一詞", "Next word"],
    close: ["关闭播放", "關閉播放", "Close player"],
    locate: ["定位到 {{word}}", "定位到 {{word}}", "Show {{word}} in list"],
    finished: ["播放完毕", "播放完畢", "Playback complete"],
    loading: ["正在加载词条…", "正在載入詞條…", "Loading entries…"],
    no_voice: [
      "请在系统中安装本地英语语音，或换用支持朗读的浏览器。",
      "請在系統中安裝本機英語語音，或改用支援朗讀的瀏覽器。",
      "Install a local English voice or use a browser with speech support."
    ],
    no_chinese: [
      "未检测到本地中文语音，仅播放英文。",
      "未偵測到本機中文語音，僅播放英文。",
      "No local Chinese voice. Playing English only."
    ],
    failed: [
      "播放中断，请重试。",
      "播放中斷，請重試。",
      "Playback interrupted. Try again."
    ],
    changed: [
      "词表已更新，请重新加载后播放。",
      "詞表已更新，請重新載入後播放。",
      "The list changed. Reload before playing."
    ],
    unavailable: ["暂无可播放词条", "暫無可播放詞條", "No playable entries"],
    retry: ["重试", "重試", "Retry"],
    full_list: [
      "按开始时的顺序播放整张词表",
      "按開始時的順序播放整張詞表",
      "Playing the full list in the original order"
    ]
  },
  {},
  {}
);
