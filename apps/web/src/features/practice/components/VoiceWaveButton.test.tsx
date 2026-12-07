import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { VoiceWaveButton } from "./VoiceWaveButton";

it("keeps the busy button disabled and exposes its accessible name", () => {
  render(
    <div>
      <VoiceWaveButton
        mode="busy"
        level={0.8}
        progress={0}
        disabled
        labelId="rec-label"
        onClick={() => {}}
      />
      <span id="rec-label">取消评测</span>
    </div>
  );

  const button = screen.getByRole("button", { name: "取消评测" });
  expect(button).toBeDisabled();
});

it("links the recording button to its status description", () => {
  render(
    <div>
      <VoiceWaveButton
        mode="recording"
        level={0.05}
        progress={0.2}
        labelId="rec-label"
        describedById="rec-desc"
        onClick={() => {}}
      />
      <span id="rec-label">停止录音</span>
      <span id="rec-desc">正在录音</span>
    </div>
  );

  expect(
    screen.getByRole("button", { name: "停止录音" })
  ).toHaveAccessibleDescription("正在录音");
});
