import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  addDaysToDateKey,
  diffDaysBetween,
  formatShortDate,
  formatTripDurationLabel,
  nextSaturdayDateKey,
  todayDateKey,
} from "@/lib/schedule";
import { CalendarDays, X } from "lucide-react";

const STAY_PRESETS = [
  { nights: 0, label: "日帰り" },
  { nights: 1, label: "1泊2日" },
  { nights: 2, label: "2泊3日" },
  { nights: 3, label: "3泊4日" },
] as const;

interface TripDateRangeInputProps {
  startDate: string;
  endDate: string;
  onChange: (next: { startDate: string; endDate: string }) => void;
  disabled?: boolean;
  startInputId: string;
  endInputId: string;
  startTestId: string;
  endTestId: string;
}

/**
 * 旅行日程（開始日・終了日）のクイック入力コンポーネント。
 * 開始日を選ぶと「日帰り／1泊2日／2泊3日／3泊4日」チップで 1 タップ設定でき、
 * 開始日を変更しても泊数を保ったまま終了日が自動追従する。
 */
export function TripDateRangeInput({
  startDate,
  endDate,
  onChange,
  disabled = false,
  startInputId,
  endInputId,
  startTestId,
  endTestId,
}: TripDateRangeInputProps) {
  const currentDiff = startDate && endDate ? diffDaysBetween(startDate, endDate) : null;
  const durationLabel = startDate && endDate ? formatTripDurationLabel(startDate, endDate) : null;

  const handleStartChange = (nextStart: string) => {
    if (!nextStart) {
      onChange({ startDate: "", endDate: "" });
      return;
    }
    // すでに泊数が決まっていれば、その泊数を維持したまま終了日をスライドする
    if (startDate && endDate) {
      const prevDiff = diffDaysBetween(startDate, endDate);
      if (prevDiff !== null && prevDiff >= 0) {
        onChange({ startDate: nextStart, endDate: addDaysToDateKey(nextStart, prevDiff) });
        return;
      }
    }
    // 終了日が開始日より前なら同日に揃える
    if (endDate && endDate < nextStart) {
      onChange({ startDate: nextStart, endDate: nextStart });
      return;
    }
    onChange({ startDate: nextStart, endDate });
  };

  const applyQuickStart = (dateKey: string) => {
    if (endDate && startDate) {
      const prevDiff = diffDaysBetween(startDate, endDate);
      if (prevDiff !== null && prevDiff >= 0) {
        onChange({ startDate: dateKey, endDate: addDaysToDateKey(dateKey, prevDiff) });
        return;
      }
    }
    onChange({ startDate: dateKey, endDate: endDate && endDate >= dateKey ? endDate : addDaysToDateKey(dateKey, 1) });
  };

  const applyNights = (nights: number) => {
    const base = startDate || todayDateKey();
    onChange({ startDate: base, endDate: addDaysToDateKey(base, nights) });
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-border/80 bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <CalendarDays className="h-3.5 w-3.5 text-primary" />
          旅行日程（任意）
        </span>
        {(startDate || endDate) && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange({ startDate: "", endDate: "" })}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            data-testid="button-clear-trip-dates"
          >
            <X className="h-3 w-3" />
            クリア
          </button>
        )}
      </div>

      {/* 開始日が未入力のときはワンタップ開始候補を出す */}
      {!startDate ? (
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: "今日から", date: todayDateKey() },
            { label: "明日から", date: addDaysToDateKey(todayDateKey(), 1) },
            { label: "今度の土曜から", date: nextSaturdayDateKey() },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={disabled}
              onClick={() => applyQuickStart(preset.date)}
              className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              {preset.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="泊数プリセット">
          {STAY_PRESETS.map(({ nights, label }) => {
            const active = currentDiff === nights;
            return (
              <button
                key={nights}
                type="button"
                disabled={disabled}
                onClick={() => applyNights(nights)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
                data-testid={`button-trip-nights-${nights}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <Label htmlFor={startInputId} className="text-xs text-muted-foreground">開始日</Label>
          <Input
            id={startInputId}
            data-testid={startTestId}
            type="date"
            value={startDate}
            onChange={(e) => handleStartChange(e.target.value)}
            disabled={disabled}
            className="h-10 bg-card text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={endInputId} className="text-xs text-muted-foreground">終了日</Label>
          <Input
            id={endInputId}
            data-testid={endTestId}
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => onChange({ startDate, endDate: e.target.value })}
            disabled={disabled}
            className="h-10 bg-card text-xs tabular-nums"
          />
        </div>
      </div>

      {startDate && (
        <p className="text-xs font-medium text-primary" data-testid="text-trip-range-summary">
          {formatShortDate(startDate)}
          {endDate && endDate !== startDate ? ` 〜 ${formatShortDate(endDate)}` : ""}
          {durationLabel ? `（${durationLabel}）` : ""}
        </p>
      )}
    </div>
  );
}
