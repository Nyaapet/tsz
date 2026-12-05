import { defineWebMessages } from "../catalog";
export const webAudio = /* @__PURE__ */ defineWebMessages(
  "webAudio",
  {
    playing: ["正在播放示范", "正在播放示範", "Playing the pronunciation"],
    playback_failed_try_again: [
      "播放失败，请重试",
      "播放失敗，請重試",
      "Playback failed. Try again."
    ]
  } as const,
  {},
  {}
);
