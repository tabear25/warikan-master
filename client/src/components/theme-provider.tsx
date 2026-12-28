import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import type { Theme } from "@/lib/eclipse";
import { EclipseStage } from "@/lib/eclipse-stage";

// index.html の描画前スクリプトと同じキーを使うこと
const STORAGE_KEY = "warikan-theme";

interface ThemeContextValue {
  /** いま画面に反映されている配色。切り替え演出の途中（皆既の瞬間）で変わる */
  theme: Theme;
  /** 利用者が選んだ配色。押した時点ですぐ変わる */
  chosenTheme: Theme;
  chooseTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  stage: EclipseStage | null;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  chosenTheme: "light",
  chooseTheme: () => {},
  toggleTheme: () => {},
  stage: null,
});

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // localStorage が使えない環境では OS 設定にフォールバック
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * 配色クラスを差し替える。transition-colors を持つ要素だけが前の配色のまま
 * 取り残されて見えるのを防ぐため、差し替えの瞬間だけ全要素の transition を止める。
 */
function applyThemeClass(theme: Theme) {
  const root = document.documentElement;
  if (root.classList.contains("dark") === (theme === "dark")) return;
  root.classList.add("theme-swapping");
  root.classList.toggle("dark", theme === "dark");
  // スタイルをここで確定させてから戻さないと、transition が改めて走ってしまう
  void window.getComputedStyle(document.body).backgroundColor;
  root.classList.remove("theme-swapping");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [chosenTheme, setChosenTheme] = useState<Theme>(theme);
  // 演出は皆既の瞬間に配色の差し替えを求めてくる。1 フレームでも遅れると
  // 前の配色がちらつくため、flushSync で同じフレームのうちに反映する
  const [stage] = useState(
    () => new EclipseStage(theme, (next) => flushSync(() => setTheme(next))),
  );

  useLayoutEffect(() => applyThemeClass(theme), [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, chosenTheme);
    } catch {
      // 保存できなくてもテーマ切り替え自体は機能させる
    }
  }, [chosenTheme]);

  useEffect(() => () => stage.destroy(), [stage]);

  const value = useMemo<ThemeContextValue>(() => {
    const chooseTheme = (next: Theme) => {
      setChosenTheme(next);
      stage.turn(next);
    };
    return {
      theme,
      chosenTheme,
      chooseTheme,
      toggleTheme: () => chooseTheme(stage.target === "dark" ? "light" : "dark"),
      stage,
    };
  }, [theme, chosenTheme, stage]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
