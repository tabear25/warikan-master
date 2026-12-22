import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Warikan Master のブランドマーク（小サイズ・ヘッダー用）。
 * 2 本の幾何学リボンが交差して ¥ を形づくる、モダン・フラットなアイコンデザイン。
 */
export function WaricanLogo({ className = "" }: { className?: string }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-label="Warikan Master ロゴ"
      className={cn("overflow-hidden rounded-[24%]", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1888FF" />
          <stop offset="100%" stopColor="#0052CC" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11.5" fill={`url(#${gradId})`} />
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M15.2 11.8 L24 25.6" stroke="#FFFFFF" strokeWidth="5.6" />
        <path d="M32.8 11.8 L24 25.6" stroke="#67E8F9" strokeOpacity="0.86" strokeWidth="5.6" />
        <path d="M24 26.2 L24 37.2" stroke="#FFFFFF" strokeWidth="5.0" />
        <path d="M16.8 27.2 L31.2 27.2" stroke="#FFFFFF" strokeWidth="3.6" />
        <path d="M16.8 32.6 L31.2 32.6" stroke="#C4F4FF" strokeWidth="3.6" />
      </g>
    </svg>
  );
}

/**
 * ブランドのアプリアイコン表示。
 * ヒーローやアイキャッチに使う高解像度スクワークルタイル。
 */
export function LogoTile({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[24%] bg-primary shadow-lg ring-1 ring-inset ring-black/5 dark:ring-white/15",
        className,
      )}
    >
      <img
        src={`${import.meta.env.BASE_URL}app-icon.png`}
        alt="Warikan Master アプリアイコン"
        className="h-full w-full object-cover"
        decoding="async"
      />
    </div>
  );
}

const FEATURE_ICON_META = {
  payments: { file: "payments.png", alt: "支払い管理アイコン" },
  schedule: { file: "schedule.png", alt: "旅程スケジュールアイコン" },
  guide: { file: "guide.png", alt: "使い方ガイドアイコン" },
} as const;

export type FeatureIconName = keyof typeof FEATURE_ICON_META;

/**
 * アプリアイコンと統一されたデザイン言語のフラット・モダンな機能アイコンタイル。
 * 空状態やガイド画面のビジュアルアイキャッチに使う。
 */
export function FeatureIconTile({
  icon,
  className,
}: {
  icon: FeatureIconName;
  className?: string;
}) {
  const { file, alt } = FEATURE_ICON_META[icon];
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[24%] bg-primary shadow-md ring-1 ring-inset ring-black/5 dark:ring-white/15",
        className,
      )}
    >
      <img
        src={`${import.meta.env.BASE_URL}icons/${file}`}
        alt={alt}
        className="h-full w-full object-cover"
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
