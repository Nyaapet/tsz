import type { LiaisonBowl } from "@tsz/types";
import type { LiaisonAnchorGeometry } from "./liaisonPath";

export type BowlTarget = keyof LiaisonBowl;
export interface BowlTip {
  x: number;
  y: number;
  travelX: number;
  delta: number;
  down: number;
  up: number;
  touchesInk: boolean;
  touching: boolean;
}
export interface BowlView {
  left: BowlTip;
  right: BowlTip;
  apex: { x: number; y: number; left: number; right: number };
  blocked: boolean;
}
export interface InkZone {
  left: number;
  right: number;
  maxY: number;
}
interface Anchor extends LiaisonAnchorGeometry {
  contactY?: number;
  travelX?: number;
  contactAt?: (x: number) => number | undefined;
}

const CROWN = 0.64,
  SIDE = 0.58,
  MAX_SIDE = 0.78;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// Invert the quarter oval's x(t) so each ink box is tested at its real x.
function weights(u: number) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 20; i++) {
    const t = (lo + hi) / 2;
    if (t * t * (3 * (1 - t) * (1 - CROWN) + t) < u) lo = t;
    else hi = t;
  }
  const t = u === 0 ? 0 : u === 1 ? 1 : hi;
  return { s: 3 * (1 - t) ** 2 * t, p: t * t * (3 - 2 * t) };
}

/** 用当前落点重测字形，另一端移动或调高度时复用已有测量。 */
function movableAnchor(anchor: Anchor, travelX: number, gap: number) {
  const centered = { ...anchor, travelX };
  let last = centered;
  return (pct = 0) => {
    if (!pct || !travelX) return centered;
    const x = anchor.x + travelX * (pct / 100);
    if (x !== last.x) {
      const contactY = anchor.contactAt?.(x);
      // 多字符锚点移到较高的笔画时，先抬高基准再换算纵向位移。
      const tipY =
        contactY === undefined
          ? anchor.tipY
          : Math.min(anchor.tipY, contactY - gap);
      last = { x, tipY, contactY, travelX };
    }
    return last;
  };
}

/** 横移改变跨度和落点。一次拖动中只有落点变化才重新测量字形和避让范围。 */
export function prepareBowl(
  left: Anchor,
  right: Anchor,
  em: number,
  cap: number,
  zones: InkZone[],
  gap: number,
  stroke: number
) {
  const span = right.x - left.x;
  // 单端最多移动半个跨度。两端共用固定缩放系数，极限内移仍保留 20% 跨度。
  const leftTravel = Math.min(left.travelX ?? 0, span / 2);
  const rightTravel = Math.min(right.travelX ?? 0, span / 2);
  const total = leftTravel + rightTravel;
  const scale = total > span * 0.8 ? (span * 0.8) / total : 1;
  const leftAt = movableAnchor(left, leftTravel * scale, gap - stroke / 2);
  const rightAt = movableAnchor(right, rightTravel * scale, gap - stroke / 2);
  const up = Math.min(em * 0.4, span * 0.45, cap * 0.5);
  const limits = { em, cap, zones, gap, stroke, up };
  const centered = prepareAt(leftAt(), rightAt(), limits);
  let last: { left: Anchor; right: Anchor; pose: typeof centered } | undefined;
  return (bowl: LiaisonBowl) => {
    if (!bowl.left_tip_x_pct && !bowl.right_tip_x_pct) return centered(bowl);
    const start = leftAt(bowl.left_tip_x_pct);
    const end = rightAt(bowl.right_tip_x_pct);
    if (last?.left !== start || last.right !== end) {
      last = { left: start, right: end, pose: prepareAt(start, end, limits) };
    }
    return last.pose(bowl);
  };
}

interface BowlLimits {
  em: number;
  cap: number;
  zones: InkZone[];
  gap: number;
  stroke: number;
  up: number;
}

function prepareAt(left: Anchor, right: Anchor, limits: BowlLimits) {
  const { em, cap, zones, gap, stroke, up } = limits;
  const span = right.x - left.x,
    midpoint = (left.x + right.x) / 2;
  // 两侧各留至少 20% 的跨度，避免极值处一侧曲线退化。
  const travel = span * 0.3;
  const base = (x: number) =>
    left.tipY + ((right.tipY - left.tipY) * (x - left.x)) / span;
  const midY = base(midpoint);
  // 原居中弧沿两端连线起拱。偏移后以水平线为基准，使两段在弧顶水平相切。
  const pointsAt = (center: number, horizontal = true) =>
    [left, right].map((_, side) =>
      zones.flatMap((zone) => {
        const lo = Math.max(zone.left, side ? center : left.x),
          hi = Math.min(zone.right, side ? right.x : center);
        if (hi <= lo) return [];
        const u = side
          ? (right.x - hi) / (right.x - center)
          : (lo - left.x) / (center - left.x);
        return [
          {
            ...weights(clamp(u, 0, 1)),
            rise: (horizontal ? midY : Math.max(base(lo), base(hi))) - zone.maxY
          }
        ];
      })
    );
  // 端点的可调范围固定在居中时，横移弧顶不能带动端点。
  const centered = pointsAt(midpoint, false);
  const bounds = [left, right].map((tip, i) => {
    const contact = Math.max(
      0,
      tip.contactY === undefined ? gap - stroke / 2 : tip.contactY - tip.tipY
    );
    let down = contact;
    for (const o of centered[i]!) {
      const w = o.p + MAX_SIDE * o.s;
      if (w < 1)
        down = Math.min(down, Math.max(0, (cap * w - o.rise) / (1 - w)));
    }
    return {
      down,
      up,
      touchesInk: tip.contactY !== undefined && down === contact
    };
  });
  return (bowl: LiaisonBowl): { d: string; view: BowlView } => {
    const tips = [left, right].map((point, i) => {
      const value = (i ? bowl.right_tip_pct : bowl.left_tip_pct) ?? 0;
      const range = bounds[i]!;
      const delta = (value / 100) * (value < 0 ? range.down : range.up);
      return {
        ...range,
        x: point.x,
        travelX: point.travelX ?? 0,
        y: point.tipY - delta,
        delta,
        touching: value === -100 && range.touchesInk
      };
    });
    const minimum =
      Math.max(0, ...tips.map((t) => t.delta)) +
      clamp(span * 0.075, em * 0.11, em * 0.36);
    const shifts = tips.map((t) => midY - t.y);
    function requiredRise(points: typeof centered, deltas: number[]) {
      let floor = Math.max(minimum, ...deltas);
      for (const [side, pts] of points.entries())
        for (const o of pts) {
          const w = o.p + MAX_SIDE * o.s,
            shift = deltas[side]!;
          if (w > 0) floor = Math.max(floor, (o.rise - shift * (1 - w)) / w);
          else if (o.rise > shift) floor = Infinity;
        }
      return floor;
    }
    // 用居中布局确定整弧高度，横移只改变可用行程和两侧的弯曲程度。
    const original = tips.map((t) => t.delta);
    const floor = requiredRise(centered, original);
    const flat = Math.min(cap, floor),
      high = Math.min(cap, Math.max(flat + em * 0.34, em * 0.24 + span * 0.62)),
      room = high - flat;
    const recommended = clamp(
        em * 0.13 + span * 0.24,
        flat + room * 0.24,
        flat + room * 0.74
      ),
      amount = (bowl.curve_pct ?? 0) / 100;
    const peak =
      recommended +
      amount * (amount < 0 ? recommended - flat : high - recommended);
    const centerFits = requiredRise(pointsAt(midpoint), shifts) <= peak + 0.001;
    // 分别求左右可用行程。百分比始终覆盖可用范围，碰到字形后反向拖动无需空走。
    function available(direction: number) {
      const fits = (distance: number) =>
        requiredRise(pointsAt(midpoint + direction * distance), shifts) <=
        peak + 0.001;
      if (!centerFits) return 0;
      if (fits(travel)) return travel;
      let lo = 0,
        hi = travel;
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
      return lo;
    }
    const leftRoom = available(-1),
      rightRoom = available(1);
    const pct = bowl.apex_pct ?? 0;
    const center = midpoint + (pct / 100) * (pct < 0 ? leftRoom : rightRoom);
    const moved = center !== midpoint;
    const points = moved ? pointsAt(center) : centered;
    const deltas = moved ? shifts : original;
    const shoulderBase = moved
      ? Math.min(peak, requiredRise(points, deltas))
      : flat;
    const shoulders = deltas.map((delta, i) => {
      let height = SIDE * (shoulderBase - delta);
      for (const o of points[i]!)
        if (o.s > 0)
          height = Math.max(
            height,
            (o.rise - delta * (1 - o.p) - shoulderBase * o.p) / o.s
          );
      return (
        delta +
        Math.min(height, MAX_SIDE * (shoulderBase - delta)) +
        SIDE * (peak - shoulderBase)
      );
    });
    const round = (n: number) => Math.round(n * 100) / 100;
    const at = (x: number, rise: number) =>
      `${round(x)} ${round((moved ? midY : base(x)) - rise)}`;
    const d = `M ${at(left.x, deltas[0]!)} C ${at(left.x, shoulders[0]!)}, ${at(center - CROWN * (center - left.x), peak)}, ${at(center, peak)} C ${at(center + CROWN * (right.x - center), peak)}, ${at(right.x, shoulders[1]!)}, ${at(right.x, deltas[1]!)}`;
    return {
      d,
      view: {
        left: tips[0]!,
        right: tips[1]!,
        apex: { x: center, y: midY - peak, left: leftRoom, right: rightRoom },
        blocked: floor > cap + 0.01 || room < 0.35
      }
    };
  };
}

/** First contact between the round stroke cap and actual ink at the fixed x. */
export function contactOffset(
  canvas: CanvasRenderingContext2D,
  font: string,
  text: string,
  offsetX: number,
  ascent: number,
  descent: number,
  radius: number
) {
  const scale = 8,
    cx = Math.ceil((radius + 1) * scale) / scale,
    baseline = Math.ceil(ascent + 2);
  canvas.canvas.width = Math.ceil(2 * cx * scale);
  canvas.canvas.height = Math.max(
    1,
    Math.ceil((baseline + Math.max(0, descent) + 2) * scale)
  );
  canvas.scale(scale, scale);
  canvas.font = font;
  canvas.fillText(text, cx - offsetX, baseline);
  const { width, height, data } = canvas.getImageData(
    0,
    0,
    canvas.canvas.width,
    canvas.canvas.height
  );
  let contact = Infinity;
  for (let x = 0; x < width; x++) {
    const dx = (x + 0.5) / scale - cx;
    if (Math.abs(dx) > radius) continue;
    for (let y = 0; y < height; y++)
      if (data[(y * width + x) * 4 + 3]! >= 128) {
        contact = Math.min(
          contact,
          y / scale - baseline - Math.sqrt(radius * radius - dx * dx)
        );
        break;
      }
  }
  return Number.isFinite(contact) ? contact : undefined;
}
