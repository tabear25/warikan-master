/**
 * テーマ切り替えの「日食」演出で使う計算。DOM には触らない。
 *
 * 画面の見た目は次の 3 つの値だけで決まる。どれも途中から逆向きに動かせるので、
 * アニメーションの最中にもう一度押されても、その場から自然に引き返せる。
 *
 * - p … 月の位置。0 = 太陽から離れている（ライト）、1 = 完全に重なった皆既（ダーク）
 * - n … 周囲の暗さ。0 = 昼、1 = 夜。p を少し遅れて追いかける
 * - q … 火花の進行度。0 = 太陽の縁、1 = 画面全体に散って消えた状態。
 *       ライトへ戻るときは 1 → 0 と逆再生し、火花が太陽へ吸い込まれる
 */

export type Theme = "light" | "dark";
export type Rgb = readonly [number, number, number];
type Stop = readonly [at: number, color: Rgb];

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** from → to で 0 → 1 になめらかに変わる。from > to なら下り坂になる */
export function smoothstep(from: number, to: number, v: number): number {
  const t = clamp01((v - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** フレームレートに依存しない指数追従 */
export const approach = (current: number, goal: number, tau: number, dt: number) =>
  goal + (current - goal) * Math.exp(-dt / tau);

/** クリティカルダンピングのスプリングを dt 秒進める（厳密解なので dt が粗くても発散しない） */
export function springStep(
  x: number,
  v: number,
  goal: number,
  omega: number,
  dt: number,
): { x: number; v: number } {
  const c1 = x - goal;
  const c2 = v + omega * c1;
  const decay = Math.exp(-omega * dt);
  return {
    x: goal + (c1 + c2 * dt) * decay,
    v: (c2 - omega * (c1 + c2 * dt)) * decay,
  };
}

function sampleStops(stops: readonly Stop[], at: number): Rgb {
  const t = clamp01(at);
  for (let i = 1; i < stops.length; i++) {
    const [to, b] = stops[i];
    if (t > to) continue;
    const [from, a] = stops[i - 1];
    return mixRgb(a, b, (t - from) / (to - from));
  }
  return stops[stops.length - 1][1];
}

export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const rgba = ([r, g, b]: Rgb, alpha: number) =>
  `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha.toFixed(3)})`;

// ---------------------------------------------------------------------------
// 周囲の暗さ
// ---------------------------------------------------------------------------

/** 皆既とみなして画面をダークに差し替える月の位置 */
export const TOTALITY = 0.97;
/** ライトへ戻るとき、画面をライトに差し替える明るさ */
export const DAYBREAK = 0.5;

const TWILIGHT: readonly Stop[] = [
  [0, [226, 226, 234]],
  [0.25, [168, 175, 201]],
  [0.5, [106, 116, 151]],
  [0.75, [60, 68, 97]],
  [1, [26, 29, 43]],
];

const MAX_TINT = 0.95;

/** 月の位置から決まる暗さ。重なり始めるまではほとんど暗くならない */
export const nightFor = (p: number) => smoothstep(0.12, 1, p);

export const twilightColor = (n: number) => sampleStops(TWILIGHT, n);

/**
 * 画面にかぶせる薄暮色の濃さ。
 * テーマを差し替える瞬間（ライト→ダークは n=1、ダーク→ライトは n=0.5）に最も濃くなり、
 * 配色が切り替わる継ぎ目を隠す。
 */
export const twilightAlpha = (n: number, applied: Theme) =>
  MAX_TINT * (applied === "light" ? smoothstep(0, 0.45, n) : smoothstep(1, DAYBREAK + 0.05, n));

/** 太陽側から差す夕焼け色の強さ。薄暮のあいだだけ現れる */
export const sunsetAlpha = (n: number) => 4 * n * (1 - n);

// ---------------------------------------------------------------------------
// 火花
// ---------------------------------------------------------------------------

/** 同じタイミングで飛び出す火花の束。束ごとに 1 回の stroke で描く */
export interface SparkGroup {
  delay: number;
  width: number;
  sparks: Spark[];
}

interface Spark {
  /** 飛び出す角度 */
  angle: number;
  /** 届く距離（画面の端までを 1 とする） */
  reach: number;
  /** 渦の巻きの強さ */
  twist: number;
}

const MAX_DELAY = 0.22;
const GROUP_COUNT = 28;

export function createSparks(count: number, random: () => number = Math.random): SparkGroup[] {
  const perGroup = Math.ceil(count / GROUP_COUNT);
  return Array.from({ length: GROUP_COUNT }, (_, g) => ({
    delay: (g / (GROUP_COUNT - 1)) * MAX_DELAY,
    width: 1 + random() * 0.9,
    sparks: Array.from({ length: perGroup }, () => {
      const angle = random() * Math.PI * 2;
      // 角度によって勢いにむらをつけ、均一な円ではなく渦の「腕」に見せる
      const arm = 0.72 + 0.2 * Math.sin(angle * 3 + 0.6) + 0.12 * Math.sin(angle * 5 + 2.1);
      const reach = (0.08 + 0.92 * random()) * arm;
      return { angle, reach, twist: 0.95 + random() * 0.2 };
    }),
  }));
}

/** 束の遅延を差し引いた、その束だけの進行度（0〜1） */
export const groupProgress = (q: number, delay: number) => clamp01(q * (1 + MAX_DELAY) - delay);

/**
 * 火花の位置（太陽の中心からの距離と角度）。
 * 距離の対数に比例して角度を回す対数らせんなので、太陽のすぐそばでも画面の端でも
 * 同じ傾きで反時計回りに渦を巻く。
 */
export function sparkAt(spark: Spark, u: number, rim: number, span: number) {
  const r = rim + spark.reach * span * (1 - Math.pow(1 - u, 2.2));
  return { r, angle: spark.angle - spark.twist * (Math.log(r / rim) + 0.7 * u) };
}

/** 両端で 0 になるので、始まりと終わりで急に現れたり消えたりしない */
export const sparkAlpha = (u: number) => smoothstep(0, 0.04, u) * smoothstep(1, 0.55, u);

const SPARKS_AT_NIGHT: readonly Stop[] = [
  [0, [255, 246, 214]],
  [0.12, [255, 216, 134]],
  [0.3, [255, 160, 92]],
  [0.48, [242, 106, 106]],
  [0.66, [228, 94, 164]],
  [0.85, [154, 122, 248]],
  [1, [202, 198, 255]],
];

// 白い画面の上では淡い色が見えなくなるため、昼は濃いめの別パレットを使う
const SPARKS_BY_DAY: readonly Stop[] = [
  [0, [240, 150, 48]],
  [0.2, [236, 112, 60]],
  [0.45, [230, 74, 86]],
  [0.7, [220, 84, 152]],
  [1, [140, 112, 226]],
];

export const sparkColor = (u: number, n: number) =>
  mixRgb(sampleStops(SPARKS_BY_DAY, u), sampleStops(SPARKS_AT_NIGHT, u), n);
