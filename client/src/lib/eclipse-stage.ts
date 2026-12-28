import {
  approach,
  clamp01,
  createSparks,
  DAYBREAK,
  groupProgress,
  nightFor,
  rgba,
  smoothstep,
  sparkAlpha,
  sparkAt,
  sparkColor,
  type SparkGroup,
  springStep,
  sunsetAlpha,
  type Theme,
  TOTALITY,
  twilightAlpha,
  twilightColor,
} from "./eclipse";

/** スプリングの固有角振動数。皆既まで約 0.5 秒 */
const MOON_OMEGA = 11;
const BURST_SECONDS = 2.2;
const ABSORB_SECONDS = 1.6;
/** 火花の尾の長さ（進行度の差で表す） */
const TRAIL = 0.022;
/** 4K などで塗りつぶし面積が膨らみすぎないための上限 */
const MAX_CANVAS_PIXELS = 3_500_000;

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Layers {
  root: HTMLDivElement;
  shade: HTMLDivElement;
  twilight: HTMLDivElement;
  sunset: HTMLDivElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  sparks: SparkGroup[];
}

/** スイッチの位置。ページ遷移でヘッダーが一瞬消えても、最後の位置で演出を続ける */
interface Place {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * テーマ切り替えの「日食」演出を動かす。ThemeProvider が 1 つだけ持つ。
 *
 * スイッチの見た目は CSS 変数（--p / --n / --ember）で、画面全体の演出は body 直下に
 * 一時的に足すレイヤーで描く。レイヤーは操作を妨げず、動き終わったら取り除く。
 */
export class EclipseStage {
  target: Theme;

  private applied: Theme;
  private p: number;
  private velocity = 0;
  private n: number;
  private q: number;
  private tint = 0;
  private flash = 0;
  private dragging = false;

  private track: HTMLElement | null = null;
  private place: Place | null = null;
  private layers: Layers | null = null;
  private frame = 0;
  private lastTime = 0;

  constructor(
    initial: Theme,
    /** 画面の配色を実際に差し替える。戻った時点で DOM に反映済みであること */
    private readonly applyTheme: (theme: Theme) => void,
  ) {
    this.target = initial;
    this.applied = initial;
    this.p = this.n = this.q = initial === "dark" ? 1 : 0;
  }

  /** スイッチのトラック要素を登録する。戻り値で解除する */
  attach(track: HTMLElement): () => void {
    this.track = track;
    this.paintSwitch();
    return () => {
      if (this.track === track) this.track = null;
    };
  }

  turn(target: Theme): void {
    this.target = target;
    this.dragging = false;
    if (prefersReducedMotion() || (!this.track && !this.place)) {
      this.settle();
      return;
    }
    this.start();
  }

  /** ドラッグ中の月の位置を直接指定する。画面の暗さもこれに連動する */
  drag(p: number): void {
    this.dragging = true;
    this.velocity = 0;
    this.p = clamp01(p);
    this.start();
  }

  get position(): number {
    return this.p;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.removeLayers();
  }

  // -------------------------------------------------------------------------

  private start(): void {
    if (this.frame) return;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    // 配色の差し替えで 1 フレーム詰まっても、演出が飛ばないように刻みを抑える
    const dt = Math.min(Math.max(now - this.lastTime, 0) / 1000, 0.05);
    this.lastTime = now;

    this.advance(dt);
    if (this.isAtRest()) {
      this.settle();
      return;
    }
    this.paintSwitch();
    this.paintLayers();
    this.frame = requestAnimationFrame(this.tick);
  };

  private advance(dt: number): void {
    const toDark = this.target === "dark";

    if (!this.dragging) {
      const next = springStep(this.p, this.velocity, toDark ? 1 : 0, MOON_OMEGA, dt);
      this.p = clamp01(next.x);
      this.velocity = next.v;
    }

    // 暗くなるのは月の動きに即座に、明るくなるのは夜明けのようにゆっくり
    const night = nightFor(this.p);
    this.n = approach(this.n, night, night > this.n ? 0.05 : 0.2, dt);

    if (!this.dragging) {
      if (toDark) {
        if (this.q > 0 || this.p > 0.45) this.q = clamp01(this.q + dt / BURST_SECONDS);
      } else {
        // 散りきった終端は何も見えないので、早送りで抜ける
        const speed = this.q > 0.8 ? 2.5 : 1;
        this.q = clamp01(this.q - (dt * speed) / ABSORB_SECONDS);
      }

      if (toDark && this.applied === "light" && this.p >= TOTALITY) {
        this.commit("dark");
        this.flash = 1;
      } else if (!toDark && this.applied === "dark" && this.n <= DAYBREAK) {
        this.commit("light");
      }
    }

    this.tint = approach(this.tint, twilightAlpha(this.n, this.applied), 0.06, dt);
    this.flash = approach(this.flash, 0, 0.55, dt);
  }

  private commit(theme: Theme): void {
    this.applied = theme;
    this.applyTheme(theme);
  }

  private isAtRest(): boolean {
    const goal = this.target === "dark" ? 1 : 0;
    return (
      !this.dragging &&
      this.applied === this.target &&
      Math.abs(this.p - goal) < 0.002 &&
      Math.abs(this.n - goal) < 0.004 &&
      this.q === goal &&
      this.tint < 0.004 &&
      this.flash < 0.02
    );
  }

  /** 途中経過を捨てて、目標のテーマで静止させる */
  private settle(): void {
    this.destroy();
    this.velocity = 0;
    this.tint = 0;
    this.flash = 0;
    this.p = this.n = this.q = this.target === "dark" ? 1 : 0;
    if (this.applied !== this.target) this.commit(this.target);
    this.paintSwitch();
  }

  // -------------------------------------------------------------------------

  private paintSwitch(): void {
    const style = this.track?.style;
    if (!style) return;
    style.setProperty("--p", this.p.toFixed(4));
    style.setProperty("--n", this.n.toFixed(4));
    // 太陽は、昼から隠れるあいだは白く輝いたまま、夜から現れるときは赤く燃え始める
    style.setProperty("--ember", (this.applied === "dark" ? this.n : 0).toFixed(4));
  }

  private paintLayers(): void {
    if (this.track) {
      const rect = this.track.getBoundingClientRect();
      if (rect.width > 0) this.place = rect;
    }
    const place = this.place;
    if (!place) return;

    const layers = (this.layers ??= this.createLayers());
    const width = layers.root.clientWidth;
    const height = layers.root.clientHeight;
    const radius = place.height / 2;
    const sunX = place.left + place.width - radius;
    const sunY = place.top + radius;

    // スイッチの部分だけ切り抜き、月と太陽が薄暮色に埋もれないようにする
    layers.shade.style.clipPath = `path(evenodd, "M0 0H${width}V${height}H0Z ${pillPath(place)}")`;
    layers.twilight.style.backgroundColor = rgba(twilightColor(this.n), 1);
    layers.twilight.style.opacity = this.tint.toFixed(3);
    layers.sunset.style.background =
      `radial-gradient(circle at ${sunX}px ${sunY}px, ` +
      "rgba(255, 176, 96, 0.7) 0, rgba(240, 138, 84, 0.34) 32vmin, rgba(214, 120, 96, 0) 95vmin)";
    layers.sunset.style.opacity = sunsetAlpha(this.n).toFixed(3);

    this.paintSparks(layers, width, height, sunX, sunY, radius);
  }

  private paintSparks(
    { canvas, ctx, sparks }: Layers,
    width: number,
    height: number,
    sunX: number,
    sunY: number,
    radius: number,
  ): void {
    if (!ctx) return;

    const scale = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, width * height)),
    );
    const pixelWidth = Math.round(width * scale);
    const pixelHeight = Math.round(height * scale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = this.n > 0.55 ? "lighter" : "source-over";
    ctx.lineCap = "round";

    // 画面のいちばん遠い角まで届かせる
    const span = Math.hypot(Math.max(sunX, width - sunX), Math.max(sunY, height - sunY));

    for (const group of sparks) {
      const u = groupProgress(this.q, group.delay);
      const alpha = sparkAlpha(u);
      if (alpha < 0.01) continue;

      ctx.beginPath();
      for (const spark of group.sparks) {
        const head = sparkAt(spark, u, radius, span);
        const x = sunX + Math.cos(head.angle) * head.r;
        const y = sunY + Math.sin(head.angle) * head.r;
        if (x < -40 || x > width + 40 || y < -40 || y > height + 40) continue;
        const tail = sparkAt(spark, Math.max(0, u - TRAIL), radius, span);
        ctx.moveTo(sunX + Math.cos(tail.angle) * tail.r, sunY + Math.sin(tail.angle) * tail.r);
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = group.width;
      ctx.strokeStyle = rgba(sparkColor(u, this.n), alpha);
      ctx.stroke();
    }

    this.paintCorona(ctx, sunX, sunY, radius);
  }

  /** 皆既の直前に縁が光り、直後に白いコロナが広がって消える */
  private paintCorona(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
    const diamond =
      this.applied === "light" && this.target === "dark" ? smoothstep(0.7, TOTALITY, this.p) : 0;
    const strength = Math.max(diamond, this.flash);
    if (strength < 0.01) return;

    const outer = radius + 26 + 70 * strength;
    const glow = ctx.createRadialGradient(x, y, radius - 2, x, y, outer);
    glow.addColorStop(0, rgba([255, 248, 232], 0.75 * strength));
    glow.addColorStop(0.18, rgba([255, 240, 214], 0.3 * strength));
    glow.addColorStop(1, rgba([255, 226, 190], 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, outer, 0, Math.PI * 2);
    ctx.arc(x, y, radius - 2, 0, Math.PI * 2, true);
    ctx.fill();
  }

  private createLayers(): Layers {
    const root = document.createElement("div");
    root.setAttribute("aria-hidden", "true");
    root.dataset.testid = "theme-eclipse";
    root.style.cssText = "position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:9998;";

    const fill = "position:absolute;inset:0;";
    const shade = document.createElement("div");
    const twilight = document.createElement("div");
    const sunset = document.createElement("div");
    const canvas = document.createElement("canvas");
    shade.style.cssText = fill;
    twilight.style.cssText = `${fill}opacity:0;`;
    sunset.style.cssText = `${fill}opacity:0;`;
    canvas.style.cssText = `${fill}width:100%;height:100%;`;
    shade.append(twilight, sunset);
    root.append(shade, canvas);
    document.body.appendChild(root);

    const area = window.innerWidth * window.innerHeight;
    const count = Math.min(1800, Math.max(900, Math.round(area / 300)));
    return {
      root,
      shade,
      twilight,
      sunset,
      canvas,
      ctx: canvas.getContext("2d"),
      sparks: createSparks(count),
    };
  }

  private removeLayers(): void {
    this.layers?.root.remove();
    this.layers = null;
  }
}

function pillPath({ left, top, width, height }: Place): string {
  const r = height / 2;
  const straight = width - height;
  return `M${left + r} ${top}h${straight}a${r} ${r} 0 0 1 0 ${height}h${-straight}a${r} ${r} 0 0 1 0 ${-height}Z`;
}
