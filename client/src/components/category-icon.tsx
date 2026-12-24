import { cn } from "@/lib/utils";
import type { CategoryIconName } from "@/lib/schedule";

/**
 * イベント種類・旅程カテゴリ・移動手段（新幹線・飛行機・電車・バス・車など）用の
 * 2025–2026 モダン・フラットなスクワークルアイコンタイル。
 */
export function CategoryIcon({
  name,
  className,
}: {
  name: CategoryIconName;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block shrink-0 overflow-hidden rounded-[26%] bg-primary/10 ring-1 ring-inset ring-black/5 dark:ring-white/15",
        className,
      )}
    >
      <img
        src={`${import.meta.env.BASE_URL}icons/${name}.png`}
        alt=""
        className="h-full w-full object-cover"
        loading="lazy"
        decoding="async"
      />
    </span>
  );
}
