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
  stress?: boolean;
  /** 多字素锚点内，只有跨过的字素才需要避让。 */
  anchor?: { left: number; right: number };
}
interface Anchor extends LiaisonAnchorGeometry {
  contactY?: number;
  travelX?: number;
  contactAt?: (x: number) => number | undefined;
  tipYAt?: (x: number) => number | undefined;
}

// 四分之一圆的三次贝塞尔控制杆。障碍物限制下，允许两肩向外撑开。
const QUARTER = (4 * (Math.SQRT2 - 1)) / 3;
const MAX_CROWN = 0.82;
const MAX_SIDE = 0.78;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

function parameter(value: number, coordinate: (t: number) => number) {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (coordinate(mid) < value) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const blend = (t: number) => t * t * (3 - 2 * t);
const sideWeight = (t: number) => 3 * t * (1 - t) ** 2;
const crownWeight = (t: number) => 3 * t * t * (1 - t);

interface Obstacle {
  distance: number;
  maxY: number;
  side: number;
  base: number;
}

// 每半弧从端点走向顶点，高度和横坐标都单调，检查墨迹靠端点的边界即可。
function obstacles(zones: InkZone[], tipX: number, center: number): Obstacle[] {
  const width = Math.abs(center - tipX);
  const left = tipX < center;
  const result: Obstacle[] = [];
  for (const zone of zones) {
    if (
      left
        ? zone.right <= tipX || zone.left >= center
        : zone.left >= tipX || zone.right <= center
    )
      continue;
    const distance = Math.max(0, left ? zone.left - tipX : tipX - zone.right);
    const t = parameter(
      distance / width,
      (t) => blend(t) - MAX_CROWN * crownWeight(t)
    );
    result.push({
      distance,
      maxY: zone.maxY,
      side: sideWeight(t),
      base: blend(t)
    });
  }
  return result;
}

function shoulder(
  tip: BowlTip,
  width: number,
  peakY: number,
  bias: number,
  points: Obstacle[]
) {
  const height = Math.max(0, tip.y - peakY);
  let side = QUARTER + bias;
  // 先保证最大水平控制杆足以避字，再反求实际所需的最短控制杆。
  for (const o of points) {
    if (o.side > 0 && height > 0)
      side = Math.max(side, ((tip.y - o.maxY) / height - o.base) / o.side);
  }
  side = Math.min(side, MAX_SIDE);
  let required = 0;
  for (const o of points) {
    if (o.maxY >= tip.y || !height) continue;
    const t = parameter(
      (tip.y - o.maxY) / height,
      (t) => blend(t) + side * sideWeight(t)
    );
    if (t > 0 && t < 1)
      required = Math.max(
        required,
        (width * blend(t) - o.distance) / crownWeight(t)
      );
  }
  return {
    y: tip.y - side * height,
    weight: Math.sqrt((1 - side) * height),
    min: Math.min(required, MAX_CROWN * width),
    max: MAX_CROWN * width
  };
}

function point(x: number, y: number) {
  const round = (n: number) => Math.round(n * 1e4) / 1e4;
  return `${round(x)} ${round(y)}`;
}

// 上一行与当前墨迹之间连一个笔画都放不下时，留出中段。两端仍能点选、删除。
function interruptedPath(
  left: BowlTip,
  right: BowlTip,
  y: number,
  zones: InkZone[],
  radius: number
) {
  const x1 = Math.max(left.x, Math.min(...zones.map((z) => z.left)) - radius);
  const x2 = Math.min(right.x, Math.max(...zones.map((z) => z.right)) + radius);
  const start = point(left.x, left.y);
  const end = point(right.x, right.y);
  const lift = (tip: BowlTip) => point(tip.x, tip.y - QUARTER * (tip.y - y));
  const l = point(x1 - QUARTER * (x1 - left.x), y);
  const r = point(x2 + QUARTER * (right.x - x2), y);
  return `M ${start} C ${lift(left)}, ${l}, ${point(x1, y)} M ${point(x2, y)} C ${r}, ${lift(right)}, ${end}`;
}

function roundedPath(
  left: BowlTip,
  right: BowlTip,
  x: number,
  y: number,
  points: Obstacle[][]
) {
  const span = right.x - left.x;
  const totalHeight = left.y + right.y - 2 * y;
  const bias = totalHeight > 0 ? (0.12 * (right.y - left.y)) / totalHeight : 0;
  const l = shoulder(left, x - left.x, y, bias, points[0]!);
  const r = shoulder(right, right.x - x, y, -bias, points[1]!);
  // 顶点曲率 = 2/3 × (控制点高差 / 水平杆长²)。共用比例即可让两侧曲率相等。
  const ratio = (a: number, b: number) => (b > 0 ? a / b : 0);
  const scale = clamp(
    ratio(QUARTER * span, l.weight + r.weight),
    Math.max(ratio(l.min, l.weight), ratio(r.min, r.weight)),
    Math.min(l.max / l.weight, r.max / r.weight)
  );
  const length = (s: typeof l) =>
    s.weight ? clamp(scale * s.weight, s.min, s.max) : s.max * QUARTER;
  const leftLength = length(l),
    rightLength = length(r);
  // 两边水平杆的可用区间不相交时，只把曲率较大的一侧肩部抬高。
  // 这样既不侵入已留出的字形空间，又能在同一个水平顶点圆滑衔接。
  const curvature = Math.min(
    (l.y - y) / leftLength ** 2,
    (r.y - y) / rightLength ** 2
  );
  const leftY = y + curvature * leftLength ** 2;
  const rightY = y + curvature * rightLength ** 2;

  return `M ${point(left.x, left.y)} C ${point(left.x, leftY)}, ${point(x - leftLength, y)}, ${point(x, y)} C ${point(x + rightLength, y)}, ${point(right.x, rightY)}, ${point(right.x, right.y)}`;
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
      // 切换字素后按该字素的上沿换算纵向行程，兼顾伸出字框的邻接笔画。
      const top = anchor.tipYAt?.(x) ?? anchor.tipY;
      const tipY = contactY === undefined ? top : Math.min(top, contactY - gap);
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
  stroke: number,
  phonetic = false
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
  const limits = {
    em,
    cap,
    zones,
    gap,
    stroke,
    up,
    phonetic,
    top: Math.min(left.tipY, right.tipY) - cap
  };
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
  top: number;
  phonetic: boolean;
  em: number;
  cap: number;
  zones: InkZone[];
  gap: number;
  stroke: number;
  up: number;
}

function prepareAt(left: Anchor, right: Anchor, limits: BowlLimits) {
  const { em, gap, stroke, up, phonetic } = limits;
  const zones = limits.zones.filter(
    (z) => !z.anchor || (z.anchor.left >= left.x && z.anchor.right <= right.x)
  );
  const span = right.x - left.x,
    midpoint = (left.x + right.x) / 2;
  const travel = span * 0.3;
  const midY = (left.tipY + right.tipY) / 2;
  const ceiling = Math.max(limits.top, midY - limits.cap);
  const cap = midY - ceiling;
  const pointsAt = (x: number) => [
    obstacles(zones, left.x, x),
    obstacles(zones, right.x, x)
  ];
  const centered = pointsAt(midpoint);
  const bounds = [left, right].map((tip, i) => {
    const contact = Math.max(
      0,
      tip.contactY === undefined ? gap - stroke / 2 : tip.contactY - tip.tipY
    );
    // 音标中心可能是 ʊ 的凹槽。保存的居中值仍有效，但线帽最多落到字形上沿。
    let down = phonetic ? Math.min(contact, gap) : contact;
    for (const o of centered[i]!) {
      const w = o.base + MAX_SIDE * o.side;
      if (w < 1)
        down = Math.min(
          down,
          Math.max(0, (o.maxY - ceiling * w) / (1 - w) - tip.tipY)
        );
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
    const start = tips[0]!,
      end = tips[1]!;
    const higher = Math.min(start.y, end.y);
    // 拼写贴到凹槽底部时仍需越过两侧竖笔。音标已限制下移深度，按实际端点计高。
    const baseline = phonetic
      ? higher
      : Math.min(higher, left.tipY, right.tipY);
    const minimum = midY - baseline + clamp(span * 0.075, em * 0.11, em * 0.36);
    function requiredRise(points: Obstacle[][]) {
      let floor = minimum;
      for (const [side, pts] of points.entries()) {
        const tipY = tips[side]!.y;
        for (const o of pts) {
          if (tipY <= o.maxY) continue;
          const w = o.base + MAX_SIDE * o.side;
          floor = Math.max(floor, midY - tipY + (tipY - o.maxY) / w);
        }
      }
      return floor;
    }
    const floor = requiredRise(centered);
    const flat = Math.min(cap, floor);
    const high = Math.min(
      cap,
      Math.max(flat + em * 0.34, em * 0.24 + span * 0.62)
    );
    const room = high - flat;
    // 音标从实际落点计高，避免把端点下移量叠加到弧高。主重音上方额外留出圆肩的余量。
    const stress = zones.some((z) => z.stress);
    const natural = phonetic
      ? Math.max(
          midY -
            (start.y + end.y) / 2 +
            clamp(span * (stress ? 0.335 : 0.4), em * 0.145, em * 0.7),
          ...zones.map(
            (z) => midY - z.maxY + (z.stress ? (stroke * 2) / 3 : em * 0.008)
          )
        )
      : clamp(em * 0.13 + span * 0.24, flat + room * 0.24, flat + room * 0.74);
    // 为整弧的正负方向都保留可见行程，避免滑杆可动但路径不动。
    const reserve = Math.min(room * 0.1, stroke * 0.35);
    const recommended = clamp(
      Math.max(natural, midY - higher + Math.min(0.35 * span, 0.4 * em)),
      flat + reserve,
      high - reserve
    );
    const amount = (bowl.curve_pct ?? 0) / 100;
    const peak =
      recommended +
      amount * (amount < 0 ? recommended - flat : high - recommended);
    function available(direction: number) {
      if (floor > peak + 0.001) return 0;
      const fits = (distance: number) =>
        requiredRise(pointsAt(midpoint + direction * distance)) <= peak + 0.001;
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
    const peakY = Math.min(higher, midY - peak);
    const interrupted =
      floor > cap &&
      centered.some((points, i) =>
        points.some((o) => {
          const w = o.base + MAX_SIDE * o.side;
          return tips[i]!.y * (1 - w) + peakY * w > o.maxY + gap - stroke / 2;
        })
      );
    return {
      d: interrupted
        ? interruptedPath(start, end, peakY, zones, stroke / 2)
        : roundedPath(
            start,
            end,
            center,
            peakY,
            center === midpoint ? centered : pointsAt(center)
          ),
      view: {
        left: start,
        right: end,
        apex: { x: center, y: peakY, left: leftRoom, right: rightRoom },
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
