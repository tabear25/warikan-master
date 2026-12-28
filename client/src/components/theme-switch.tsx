import { useLayoutEffect, useRef } from "react";
import { useTheme } from "@/components/theme-provider";
import { prefersReducedMotion } from "@/lib/eclipse-stage";
import { cn } from "@/lib/utils";

/** これより小さい指のぶれはタップとみなす */
const DRAG_THRESHOLD = 4;

/**
 * 日食をかたどったテーマ切り替えスイッチ。
 * 月をスライドさせて太陽に重ねるとダークモードになる。タップでもドラッグでも動く。
 *
 * 月と太陽の位置・明るさは EclipseStage が CSS 変数で動かす（見た目は index.css の
 * .theme-switch）。ここでは操作の受け付けだけを担う。
 */
export function ThemeSwitch({ className }: { className?: string }) {
  const { chosenTheme, chooseTheme, toggleTheme, stage } = useTheme();
  const trackRef = useRef<HTMLSpanElement>(null);
  const gesture = useRef<{ startX: number; startP: number; moved: boolean } | null>(null);
  /** ドラッグの直後に届く click で、もう一度切り替わるのを防ぐ */
  const ignoreClick = useRef(false);

  useLayoutEffect(() => {
    if (stage && trackRef.current) return stage.attach(trackRef.current);
  }, [stage]);

  const handlePointerDown = (e: React.PointerEvent) => {
    ignoreClick.current = false;
    if (!stage || !e.isPrimary || e.button !== 0 || prefersReducedMotion()) return;
    gesture.current = { startX: e.clientX, startP: stage.position, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    const track = trackRef.current;
    if (!g || !stage || !track || !e.isPrimary) return;
    const dx = e.clientX - g.startX;
    if (!g.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      g.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    stage.drag(g.startP + dx / (track.offsetWidth - track.offsetHeight));
  };

  const endGesture = (e: React.PointerEvent, cancelled: boolean) => {
    const g = gesture.current;
    if (!g || !e.isPrimary) return;
    gesture.current = null;
    if (!g.moved || !stage) return;
    ignoreClick.current = true;
    if (cancelled) stage.turn(stage.target);
    else chooseTheme(stage.position > 0.5 ? "dark" : "light");
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={chosenTheme === "dark"}
      aria-label="ダークモード"
      className={cn("theme-switch", className)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endGesture(e, false)}
      onPointerCancel={(e) => endGesture(e, true)}
      onClick={(e) => {
        // キーボード操作の click は detail が 0。ドラッグ後でも無視しない
        const fromDrag = ignoreClick.current && e.detail > 0;
        ignoreClick.current = false;
        if (!fromDrag) toggleTheme();
      }}
      data-testid="button-toggle-theme"
    >
      <span ref={trackRef} className="theme-switch-track">
        <span className="theme-switch-night" />
        <span className="theme-switch-sun" />
        <span className="theme-switch-moon">
          <span className="theme-switch-moon-face">
            <MoonSurface />
          </span>
        </span>
      </span>
    </button>
  );
}

/** 月の模様。円より横に長く描いてあり、月が動くと転がるようにずれる */
function MoonSurface() {
  return (
    <svg viewBox="0 0 84 48" aria-hidden="true">
      <g fill="#7d818c" fillOpacity="0.5">
        <path d="M6 14c5-7 14-6 17-1s-2 8-1 13-6 9-12 6S1 21 6 14Z" />
        <path d="M30 27c4-4 10-2 13 1s1 9-4 11-11 0-12-4 0-5 3-8Z" />
        <path d="M37 7c4-3 11-2 12 2s-4 7-8 6-8-5-4-8Z" />
        <path d="M58 16c6-5 14-3 16 3s-3 8-3 13-8 6-12 2-7-13-1-18Z" />
      </g>
      <g fill="#6d717c" fillOpacity="0.55">
        <circle cx="27" cy="13" r="2.4" />
        <circle cx="16" cy="38" r="3" />
        <circle cx="50" cy="20" r="3.2" />
        <circle cx="53" cy="36" r="2.4" />
        <circle cx="72" cy="40" r="2.6" />
      </g>
      <g fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1">
        <path d="M25 14.6a2.4 2.4 0 0 0 4 0" />
        <path d="M47.4 22a3.2 3.2 0 0 0 5.2 0" />
        <path d="M13.6 40a3 3 0 0 0 4.8 0" />
      </g>
    </svg>
  );
}
