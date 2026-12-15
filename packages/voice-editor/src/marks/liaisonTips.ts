import type { LiaisonBowl } from "@tsz/types";
import type { InkZone } from "./liaisonBowl";

export type RecommendedTips = Pick<
  LiaisonBowl,
  "left_tip_x_pct" | "right_tip_x_pct"
>;
interface Candidate {
  x: number;
  y: number;
}
interface End {
  x: number;
  travelX: number;
  points: Candidate[];
}

// 推荐只在新建、微调时使用。一次读取整行字形上沿，拖动与只读仍只测最终落点。
export function inkCandidates(
  canvas: CanvasRenderingContext2D,
  font: string,
  text: string,
  left: number,
  width: number,
  baseline: number,
  ascent: number,
  descent: number
): Candidate[] {
  if (/^[ˈˌːʲʷ]$/u.test(text) || width <= 0) return [];
  const scale = 8,
    origin = Math.ceil(ascent + 2);
  canvas.canvas.width = Math.ceil(width * scale);
  canvas.canvas.height = Math.max(
    1,
    Math.ceil((origin + Math.max(0, descent) + 2) * scale)
  );
  canvas.scale(scale, scale);
  canvas.font = font;
  canvas.fillText(text, 0, origin);
  const pixels = canvas.getImageData(
    0,
    0,
    canvas.canvas.width,
    canvas.canvas.height
  );
  const points: Candidate[] = [];
  for (let pct = 10; pct <= 90; pct++) {
    const x = (width * pct) / 100;
    const column = Math.floor(x * scale);
    for (let row = 0; row < pixels.height; row++) {
      if (pixels.data[4 * (row * pixels.width + column) + 3]! >= 128) {
        points.push({ x: left + x, y: baseline + row / scale - origin });
        break;
      }
    }
  }
  return points;
}

export function recommendTips(
  left: End,
  right: End,
  em: number,
  zones: InkZone[]
): RecommendedTips {
  if (!left.points.length || !right.points.length) return {};
  // 先在靠近中心的位置找上沿。ʊ、u、ɹ 等中间是凹槽，不能沿中线落到字底。
  function choose(end: End, direction: number, spread: number) {
    const top = Math.min(...end.points.map((p) => p.y));
    let best = Infinity,
      point = { x: end.x, y: top };
    for (const p of end.points) {
      const offset = p.x - end.x;
      if (Math.abs(offset) > end.travelX + 0.001) continue;
      const depth = p.y - top;
      const score =
        Math.abs(offset - direction * spread) +
        0.6 * depth +
        3.5 * Math.max(0, depth - 0.036 * em) -
        0.015 * direction * offset;
      if (score < best) {
        best = score;
        point = p;
      }
    }
    return point;
  }
  const start = choose(left, -1, 0),
    end = choose(right, 1, 0);
  const obstacle = Math.min(
    Infinity,
    ...zones.map((z) => z.maxY - (z.stress ? 0.04 * em : 0))
  );
  const rise = (start.y + end.y) / 2 - 0.035 * em - obstacle;
  const desired = Math.max(
    0.355 * em,
    1.9 * Math.abs(start.y - end.y),
    rise / 0.48
  );
  // 过窄的弧向两边稍展，跨度已足够时保留中心。落点换回现有的整数百分比。
  const span = end.x - start.x;
  // 重音增加的是弧高，不应把两端一直推到字形外侧。只有高差过大的短弧才需要更多横向空间。
  const spread =
    desired <= span
      ? 0
      : 1.9 * Math.abs(start.y - end.y) > span
        ? 0.12 * em
        : 0.06 * em;
  function pct(anchor: End, dir: number) {
    if (!anchor.travelX) return 0;
    const point = choose(anchor, dir, spread);
    return Math.round((100 * (point.x - anchor.x)) / anchor.travelX);
  }
  const left_tip_x_pct = pct(left, -1),
    right_tip_x_pct = pct(right, 1);
  return {
    ...(left_tip_x_pct && { left_tip_x_pct }),
    ...(right_tip_x_pct && { right_tip_x_pct })
  };
}
