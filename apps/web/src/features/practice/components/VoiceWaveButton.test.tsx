import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { VoiceWaveButton } from "./VoiceWaveButton";

function heightsOf(container: HTMLElement, kind: "inner" | "wing") {
  return Array.from(
    container.querySelectorAll<HTMLElement>(`[data-wave-bar="${kind}"]`)
  ).map((el) => parseFloat(el.style.height));
}

it("renders idle 5-bar inner wave and flanking wing bars with accessible label", () => {
  const onClick = vi.fn();
  const { container } = render(
    <div>
      <VoiceWaveButton
        mode="idle"
        level={0}
        progress={0}
        labelId="rec-label"
        onClick={onClick}
      />
      <span id="rec-label">开始录音</span>
    </div>
  );

  const button = screen.getByRole("button", { name: "开始录音" });
  expect(button).not.toHaveAttribute("aria-describedby");
  expect(heightsOf(container, "inner")).toHaveLength(5);
  expect(heightsOf(container, "wing")).toHaveLength(8);
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledOnce();
});

it("scales wave bar heights with live audio level while recording", () => {
  const { container, rerender } = render(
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

  expect(screen.getByRole("button", { name: "停止录音" })).toHaveAttribute(
    "aria-describedby",
    "rec-desc"
  );
  const lowInner = heightsOf(container, "inner");
  const lowWing = heightsOf(container, "wing");
  const ring = container.querySelector<SVGCircleElement>(
    "[data-progress-ring]"
  )!;
  const lowOffset = parseFloat(ring.getAttribute("stroke-dashoffset") ?? "0");

  rerender(
    <div>
      <VoiceWaveButton
        mode="recording"
        level={0.9}
        progress={0.75}
        labelId="rec-label"
        describedById="rec-desc"
        onClick={() => {}}
      />
      <span id="rec-label">停止录音</span>
      <span id="rec-desc">正在录音</span>
    </div>
  );

  const highInner = heightsOf(container, "inner");
  const highWing = heightsOf(container, "wing");
  const highOffset = parseFloat(ring.getAttribute("stroke-dashoffset") ?? "0");
  const avg = (values: number[]) =>
    values.reduce((sum, v) => sum + v, 0) / values.length;

  expect(avg(highInner)).toBeGreaterThan(avg(lowInner) + 6);
  expect(avg(highWing)).toBeGreaterThan(avg(lowWing) + 8);
  expect(
    Math.max(...highInner) - Math.min(...highInner)
  ).toBeGreaterThanOrEqual(10);
  expect(new Set(highInner.slice(1, 4)).size).toBeGreaterThanOrEqual(2);
  expect(highOffset).toBeLessThan(lowOffset);
});

it("renders cancel icon when busy and keeps button disabled state", () => {
  const { container } = render(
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
  expect(heightsOf(container, "inner")).toHaveLength(0);
  expect(button.querySelector("svg")).toBeInTheDocument();
});
