import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABEL,
  OTHER_KIND_ICON_NAME,
  OTHER_KIND_LABEL,
  SCHEDULE_CATEGORY_ICON_NAME,
  TRANSPORT_MODE_ICON_NAME,
  TRANSPORT_MODE_LABEL,
  addDaysToDateKey,
  buildTripDayChoices,
  combineDateAndTime,
  diffDaysBetween,
  formatShortDate,
  nextSaturdayDateKey,
  parseScheduleMetadata,
  shiftDateTimeMinutes,
  splitDateTime,
  todayDateKey,
} from "@/lib/schedule";
import { CalendarDays, Clock, Loader2, X } from "lucide-react";
import type {
  Member,
  OtherKind,
  ScheduleCategory,
  ScheduleItem,
  TransportMode,
} from "@shared/schema";
import {
  LIMITS,
  OTHER_KINDS,
  SCHEDULE_CATEGORIES,
  TRANSPORT_MODES,
} from "@shared/schema";

// ---------------------------------------------------------------------------
// スケジュール項目の追加 / 編集ダイアログ。
// URL を入力すると /api/ogp からタイトル・画像を非同期に補完する（失敗しても
// 入力は止めない）。カテゴリ固有の詳細は metadata として送る。
// 日時は「日付」と「時刻」に分け、旅行日程の Day チップ・時刻プリセット・
// 所要時間／泊数チップで最小タップ数で入力できるようにしている。
// ---------------------------------------------------------------------------

interface OgpData {
  title: string | null;
  image: string | null;
  description: string | null;
}

interface ScheduleItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: number;
  members: Member[];
  item?: ScheduleItem | null; // 指定時は編集モード
  tripStartDate?: string | null;
  tripEndDate?: string | null;
  existingDates?: string[];
  /** 日付見出しの「+ 追加」から開いたときの初期日付（YYYY-MM-DD） */
  defaultDate?: string | null;
}

const TITLE_PLACEHOLDER: Record<ScheduleCategory, string> = {
  accommodation: "例：京都グランドホテル",
  transport: "例：新幹線で京都へ",
  other: "例：清水寺を観光",
};

const START_LABEL: Record<ScheduleCategory, string> = {
  accommodation: "チェックイン",
  transport: "出発",
  other: "開始",
};

const END_LABEL: Record<ScheduleCategory, string> = {
  accommodation: "チェックアウト",
  transport: "到着",
  other: "終了",
};

const TIME_PRESETS: Record<ScheduleCategory, readonly string[]> = {
  accommodation: ["14:00", "15:00", "16:00", "18:00"],
  transport: ["08:00", "09:00", "10:00", "12:00", "15:00", "18:00"],
  other: ["09:00", "10:00", "12:00", "14:00", "18:00", "19:30"],
};

const DURATION_PRESETS = [
  { minutes: 30, label: "+30分" },
  { minutes: 60, label: "+1時間" },
  { minutes: 120, label: "+2時間" },
  { minutes: 180, label: "+3時間" },
] as const;

const NIGHT_PRESETS = [
  { nights: 1, label: "1泊（翌10:00）" },
  { nights: 2, label: "2泊" },
  { nights: 3, label: "3泊" },
] as const;

function defaultTimeFor(category: ScheduleCategory, kind: OtherKind): string {
  if (category === "accommodation") return "15:00";
  if (category === "transport") return "09:00";
  if (kind === "restaurant") return "12:00";
  return "10:00";
}

export function ScheduleItemDialog({
  open,
  onOpenChange,
  eventId,
  members,
  item,
  tripStartDate,
  tripEndDate,
  existingDates = [],
  defaultDate,
}: ScheduleItemDialogProps) {
  const { toast } = useToast();
  const queryClientHook = useQueryClient();
  const isEdit = !!item;

  const [category, setCategory] = useState<ScheduleCategory>("accommodation");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  // 日付と時刻を分離して保持し、送信時に YYYY-MM-DDTHH:mm へ組み立てる
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("");
  const [address, setAddress] = useState("");
  const [memo, setMemo] = useState("");
  const [cost, setCost] = useState("");
  const [payerId, setPayerId] = useState("");
  // カテゴリ別詳細
  const [mode, setMode] = useState<TransportMode>("train");
  const [kind, setKind] = useState<OtherKind>("sightseeing");
  const [fromPlace, setFromPlace] = useState("");
  const [toPlace, setToPlace] = useState("");
  const [trainOrFlightNo, setTrainOrFlightNo] = useState("");
  const [seat, setSeat] = useState("");
  const [reservationNumber, setReservationNumber] = useState("");
  const [phone, setPhone] = useState("");
  // OGP
  const [ogp, setOgp] = useState<OgpData | null>(null);
  const [ogpLoading, setOgpLoading] = useState(false);
  const lastFetchedUrl = useRef("");

  const dayChoices = useMemo(
    () => buildTripDayChoices(tripStartDate, tripEndDate, existingDates),
    [tripStartDate, tripEndDate, existingDates],
  );

  // ダイアログを開いたときに初期化（追加 / 編集 両対応）。
  useEffect(() => {
    if (!open) return;
    if (item) {
      const metadata = parseScheduleMetadata(item);
      const startParts = splitDateTime(item.startAt);
      const endParts = splitDateTime(item.endAt);
      setCategory(
        (SCHEDULE_CATEGORIES as readonly string[]).includes(item.category)
          ? (item.category as ScheduleCategory)
          : "other",
      );
      setTitle(item.title);
      setUrl(item.url ?? "");
      setStartDate(startParts.date);
      setStartTime(startParts.time);
      setEndDate(endParts.date);
      setEndTime(endParts.time);
      setAddress(item.address ?? "");
      setMemo(item.memo ?? "");
      setCost(item.cost != null ? String(Math.round(item.cost)) : "");
      setPayerId(item.payerId != null ? String(item.payerId) : "");
      setMode(metadata.mode ?? "train");
      setKind(metadata.kind ?? "sightseeing");
      setFromPlace(metadata.from ?? "");
      setToPlace(metadata.to ?? "");
      setTrainOrFlightNo(metadata.trainOrFlightNo ?? "");
      setSeat(metadata.seat ?? "");
      setReservationNumber(metadata.reservationNumber ?? "");
      setPhone(metadata.phone ?? "");
      setOgp(
        item.ogpTitle || item.ogpImage || item.ogpDescription
          ? { title: item.ogpTitle, image: item.ogpImage, description: item.ogpDescription }
          : null,
      );
      lastFetchedUrl.current = item.url ?? "";
    } else {
      const initialCat: ScheduleCategory = defaultDate ? "other" : "accommodation";
      setCategory(initialCat);
      setTitle("");
      setUrl("");
      if (defaultDate) {
        setStartDate(defaultDate);
        setStartTime(defaultTimeFor(initialCat, "sightseeing"));
      } else {
        setStartDate("");
        setStartTime("");
      }
      setEndDate("");
      setEndTime("");
      setAddress("");
      setMemo("");
      setCost("");
      setPayerId("");
      setMode("train");
      setKind("sightseeing");
      setFromPlace("");
      setToPlace("");
      setTrainOrFlightNo("");
      setSeat("");
      setReservationNumber("");
      setPhone("");
      setOgp(null);
      lastFetchedUrl.current = "";
    }
    setOgpLoading(false);
  }, [open, item, defaultDate]);

  const startAt = combineDateAndTime(startDate, startTime);
  const endAt = combineDateAndTime(endDate, endTime);

  // 開始日の選択・変更時に、時刻の自動補完と終了日の安全なスライドを行う
  const handleSelectStartDate = (nextDate: string, targetCategory: ScheduleCategory = category) => {
    if (!nextDate) {
      setStartDate("");
      setStartTime("");
      setEndDate("");
      setEndTime("");
      return;
    }

    const nextStartTime = startTime || defaultTimeFor(targetCategory, kind);
    setStartDate(nextDate);
    if (!startTime) {
      setStartTime(nextStartTime);
    }

    if (endDate && startDate) {
      const prevDiff = diffDaysBetween(startDate, endDate);
      if (prevDiff !== null && prevDiff >= 0) {
        setEndDate(addDaysToDateKey(nextDate, prevDiff));
      } else {
        setEndDate(nextDate);
      }
    } else if (!endDate && !endTime && targetCategory === "accommodation") {
      // 宿泊はチェックイン日を選んだ時点で「翌朝 10:00 チェックアウト」を自動提案
      setEndDate(addDaysToDateKey(nextDate, 1));
      setEndTime("10:00");
    }
  };

  // カテゴリを切り替えたとき、新規追加中で終了未設定の宿泊ならチェックアウトを自動提案
  const handleCategoryChange = (nextCat: ScheduleCategory) => {
    setCategory(nextCat);
    if (!isEdit && startDate) {
      if (nextCat === "accommodation" && !endDate && !endTime) {
        if (startTime === "10:00" || startTime === "09:00") {
          setStartTime("15:00");
        }
        setEndDate(addDaysToDateKey(startDate, 1));
        setEndTime("10:00");
      }
    }
  };

  const applyDurationMinutes = (minutes: number) => {
    const baseDate = startDate || dayChoices[0]?.dateKey || todayDateKey();
    const baseTime = startTime || defaultTimeFor(category, kind);
    if (!startDate) setStartDate(baseDate);
    if (!startTime) setStartTime(baseTime);
    const shifted = shiftDateTimeMinutes(combineDateAndTime(baseDate, baseTime), minutes);
    const parts = splitDateTime(shifted);
    setEndDate(parts.date);
    setEndTime(parts.time);
  };

  const applyStayNights = (nights: number) => {
    const baseDate = startDate || dayChoices[0]?.dateKey || todayDateKey();
    if (!startDate) setStartDate(baseDate);
    if (!startTime) setStartTime("15:00");
    setEndDate(addDaysToDateKey(baseDate, nights));
    setEndTime(endTime || "10:00");
  };

  const clearEnd = () => {
    setEndDate("");
    setEndTime("");
  };

  const clearDateTime = () => {
    setStartDate("");
    setStartTime("");
    setEndDate("");
    setEndTime("");
  };

  const activeStayNights =
    category === "accommodation" && startDate && endDate ? diffDaysBetween(startDate, endDate) : null;

  const activeDurationMinutes = useMemo(() => {
    if (!startAt || !endAt || category === "accommodation") return null;
    const s = new Date(startAt).getTime();
    const e = new Date(endAt).getTime();
    if (Number.isNaN(s) || Number.isNaN(e)) return null;
    return Math.round((e - s) / 60_000);
  }, [startAt, endAt, category]);

  const mutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const targetUrl = isEdit
        ? `/api/events/${eventId}/schedule/${item!.id}`
        : `/api/events/${eventId}/schedule`;
      const res = await apiRequest(isEdit ? "PATCH" : "POST", targetUrl, data);
      return res.json();
    },
    onSuccess: () => {
      queryClientHook.invalidateQueries({ queryKey: ["/api/events", eventId, "schedule"] });
      toast({ title: isEdit ? "予定を更新しました" : "予定を追加しました" });
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast({ title: "エラー", description: err.message.replace(/^\d+: /, ""), variant: "destructive" });
    },
  });

  // URL 欄からフォーカスが外れたら OGP を取得する（N-UX-6: 失敗しても止めない）。
  const fetchOgp = async () => {
    const targetUrl = url.trim();
    if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) return;
    if (targetUrl === lastFetchedUrl.current) return;
    lastFetchedUrl.current = targetUrl;
    setOgpLoading(true);
    try {
      const res = await apiRequest("POST", "/api/ogp", { url: targetUrl });
      const data = (await res.json()) as OgpData & { siteName: string | null };
      setOgp({ title: data.title, image: data.image, description: data.description });
      if (data.title) {
        // タイトルが空のときだけ自動補完する（入力済みの値は上書きしない）。
        setTitle((prev) => (prev.trim() ? prev : data.title!.slice(0, LIMITS.scheduleTitle)));
      }
    } catch {
      setOgp(null);
    } finally {
      setOgpLoading(false);
    }
  };

  const trimmedOrUndefined = (value: string): string | undefined => {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  };

  const buildMetadata = (): Record<string, unknown> => {
    if (category === "accommodation") {
      return {
        reservationNumber: trimmedOrUndefined(reservationNumber),
        phone: trimmedOrUndefined(phone),
      };
    }
    if (category === "transport") {
      return {
        mode,
        from: trimmedOrUndefined(fromPlace),
        to: trimmedOrUndefined(toPlace),
        trainOrFlightNo: trimmedOrUndefined(trainOrFlightNo),
        seat: trimmedOrUndefined(seat),
        reservationNumber: trimmedOrUndefined(reservationNumber),
      };
    }
    return {
      kind,
      reservationNumber: trimmedOrUndefined(reservationNumber),
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast({ title: "タイトルを入力してください", variant: "destructive" });
      return;
    }
    if ((startDate && !startTime) || (!startDate && startTime)) {
      toast({
        title: `${START_LABEL[category]}の日付と時刻を揃えてください`,
        description: "日付未定にする場合は「未定」を押してください",
        variant: "destructive",
      });
      return;
    }
    if ((endDate && !endTime) || (!endDate && endTime)) {
      toast({
        title: `${END_LABEL[category]}の日付と時刻を揃えてください`,
        variant: "destructive",
      });
      return;
    }
    if (startAt && endAt && endAt < startAt) {
      toast({
        title: "日時が正しくありません",
        description: `${END_LABEL[category]}は${START_LABEL[category]}以降にしてください`,
        variant: "destructive",
      });
      return;
    }
    let costNumber: number | undefined;
    if (cost.trim()) {
      costNumber = Math.round(parseFloat(cost));
      if (!Number.isFinite(costNumber) || costNumber <= 0) {
        toast({ title: "金額は1円以上で入力してください", variant: "destructive" });
        return;
      }
    }

    // URL を変更したまま OGP 未取得の場合、古い OGP を送らない。
    const ogpFresh = url.trim() === lastFetchedUrl.current ? ogp : null;

    mutation.mutate({
      category,
      title: title.trim(),
      url: trimmedOrUndefined(url),
      startAt: trimmedOrUndefined(startAt),
      endAt: trimmedOrUndefined(endAt),
      address: category === "transport" ? undefined : trimmedOrUndefined(address),
      memo: trimmedOrUndefined(memo),
      cost: costNumber,
      payerId: payerId ? parseInt(payerId, 10) : undefined,
      metadata: buildMetadata(),
      ogpTitle: ogpFresh?.title ?? undefined,
      ogpImage: ogpFresh?.image ?? undefined,
      ogpDescription: ogpFresh?.description ?? undefined,
    });
  };

  const fallbackQuickDates = useMemo(
    () => [
      { label: "今日", dateKey: todayDateKey() },
      { label: "明日", dateKey: addDaysToDateKey(todayDateKey(), 1) },
      { label: "次の土曜", dateKey: nextSaturdayDateKey() },
    ],
    [],
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "予定を編集" : "予定を追加"}
      description="宿泊・移動・観光などの予定をみんなで共有できます"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* カテゴリ */}
        <div className="space-y-2">
          <Label className="text-sm">カテゴリ</Label>
          <RadioGroup
            value={category}
            onValueChange={(value) => handleCategoryChange(value as ScheduleCategory)}
            className="grid grid-cols-3 gap-2"
          >
            {SCHEDULE_CATEGORIES.map((value) => {
              const iconName =
                value === "transport" && category === "transport"
                  ? TRANSPORT_MODE_ICON_NAME[mode]
                  : value === "other" && category === "other"
                    ? OTHER_KIND_ICON_NAME[kind]
                    : SCHEDULE_CATEGORY_ICON_NAME[value];
              return (
                <label
                  key={value}
                  htmlFor={`schedule-category-${value}`}
                  className={cn(
                    "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 p-2.5 text-xs font-semibold transition-all duration-200",
                    category === value
                      ? "border-primary bg-primary/10 text-primary shadow-xs"
                      : "border-border text-muted-foreground hover:border-input hover:text-foreground",
                  )}
                  data-testid={`schedule-category-${value}`}
                >
                  <RadioGroupItem value={value} id={`schedule-category-${value}`} className="sr-only" />
                  <CategoryIcon name={iconName} className="h-8 w-8 shadow-sm" />
                  {CATEGORY_LABEL[value]}
                </label>
              );
            })}
          </RadioGroup>
        </div>

        {/* 移動手段 / 種別 */}
        {category === "transport" && (
          <div className="space-y-1.5">
            <Label className="text-sm">移動手段</Label>
            <Select value={mode} onValueChange={(value) => setMode(value as TransportMode)}>
              <SelectTrigger data-testid="select-transport-mode">
                <SelectValue>
                  <span className="inline-flex items-center gap-2">
                    <CategoryIcon name={TRANSPORT_MODE_ICON_NAME[mode]} className="h-5 w-5" />
                    <span>{TRANSPORT_MODE_LABEL[mode]}</span>
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {TRANSPORT_MODES.map((value) => (
                  <SelectItem key={value} value={value}>
                    <span className="inline-flex items-center gap-2">
                      <CategoryIcon name={TRANSPORT_MODE_ICON_NAME[value]} className="h-5 w-5" />
                      <span>{TRANSPORT_MODE_LABEL[value]}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {category === "other" && (
          <div className="space-y-1.5">
            <Label className="text-sm">種別</Label>
            <Select value={kind} onValueChange={(value) => setKind(value as OtherKind)}>
              <SelectTrigger data-testid="select-other-kind">
                <SelectValue>
                  <span className="inline-flex items-center gap-2">
                    <CategoryIcon name={OTHER_KIND_ICON_NAME[kind]} className="h-5 w-5" />
                    <span>{OTHER_KIND_LABEL[kind]}</span>
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {OTHER_KINDS.map((value) => (
                  <SelectItem key={value} value={value}>
                    <span className="inline-flex items-center gap-2">
                      <CategoryIcon name={OTHER_KIND_ICON_NAME[value]} className="h-5 w-5" />
                      <span>{OTHER_KIND_LABEL[value]}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* タイトル */}
        <div className="space-y-1.5">
          <Label htmlFor="schedule-title" className="text-sm">
            タイトル <span className="text-destructive">*</span>
          </Label>
          <Input
            id="schedule-title"
            data-testid="input-schedule-title"
            placeholder={TITLE_PLACEHOLDER[category]}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={LIMITS.scheduleTitle}
          />
        </div>

        {/* 日時（Day チップ + 日付/時刻分離 + 所要時間/泊数クイック選択） */}
        <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/30 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <CalendarDays className="h-3.5 w-3.5 text-primary" />
              日時（任意）
            </span>
            {(startDate || startTime || endDate || endTime) && (
              <button
                type="button"
                onClick={clearDateTime}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                data-testid="button-clear-schedule-datetime"
              >
                <X className="h-3 w-3" />
                未定に戻す
              </button>
            )}
          </div>

          {/* Day クイック選択チップ */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="日付クイック選択">
            {dayChoices.length > 0
              ? dayChoices.map((choice) => {
                  const active = startDate === choice.dateKey;
                  return (
                    <button
                      key={choice.dateKey}
                      type="button"
                      onClick={() => handleSelectStartDate(choice.dateKey)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                      )}
                      data-testid={`button-day-chip-${choice.dateKey}`}
                    >
                      {choice.dayNumber > 0 ? `Day ${choice.dayNumber} · ` : ""}
                      {choice.shortDate}
                    </button>
                  );
                })
              : fallbackQuickDates.map((preset) => {
                  const active = startDate === preset.dateKey;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleSelectStartDate(preset.dateKey)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                      )}
                    >
                      {preset.label}（{formatShortDate(preset.dateKey)}）
                    </button>
                  );
                })}
            <button
              type="button"
              onClick={clearDateTime}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                !startDate && !startTime
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
              data-testid="button-day-chip-tbd"
            >
              未定
            </button>
          </div>

          {/* 開始（日付 + 時刻） */}
          <div className="space-y-1.5">
            <Label htmlFor="schedule-start-date" className="text-xs font-medium text-muted-foreground">
              {START_LABEL[category]}
            </Label>
            <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
              <Input
                id="schedule-start-date"
                data-testid="input-schedule-start-date"
                type="date"
                value={startDate}
                onChange={(e) => handleSelectStartDate(e.target.value)}
                className="h-10 bg-card text-xs tabular-nums"
              />
              <Input
                id="schedule-start-time"
                data-testid="input-schedule-start-time"
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  if (e.target.value && !startDate) {
                    setStartDate(dayChoices[0]?.dateKey || todayDateKey());
                  }
                }}
                className="h-10 bg-card text-xs tabular-nums"
              />
            </div>
            {/* よく使う時刻のワンタップチップ */}
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <Clock className="mr-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
              {TIME_PRESETS[category].map((t) => {
                const active = startTime === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      if (!startDate) {
                        handleSelectStartDate(dayChoices[0]?.dateKey || todayDateKey());
                      }
                      setStartTime(t);
                    }}
                    className={cn(
                      "rounded-md border px-2 py-0.5 font-display text-[11px] font-semibold tabular-nums transition-colors",
                      active
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border/80 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                    )}
                    data-testid={`button-start-time-${t}`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 終了（所要時間 / 泊数クイック選択 + 日付/時刻調整） */}
          <div className="space-y-1.5 border-t border-border/60 pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="schedule-end-date" className="text-xs font-medium text-muted-foreground">
                {END_LABEL[category]}（任意）
              </Label>
              {(endDate || endTime) && (
                <button
                  type="button"
                  onClick={clearEnd}
                  className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                  data-testid="button-clear-schedule-end"
                >
                  終了を外す
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="終了日時プリセット">
              {category === "accommodation"
                ? NIGHT_PRESETS.map(({ nights, label }) => {
                    const active = activeStayNights === nights;
                    return (
                      <button
                        key={nights}
                        type="button"
                        onClick={() => applyStayNights(nights)}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                          active
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                        )}
                        data-testid={`button-stay-nights-${nights}`}
                      >
                        {label}
                      </button>
                    );
                  })
                : DURATION_PRESETS.map(({ minutes, label }) => {
                    const active = activeDurationMinutes === minutes;
                    return (
                      <button
                        key={minutes}
                        type="button"
                        onClick={() => applyDurationMinutes(minutes)}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                          active
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                        )}
                        data-testid={`button-duration-${minutes}`}
                      >
                        {label}
                      </button>
                    );
                  })}
            </div>

            {(endDate || endTime || startDate) && (
              <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2 pt-0.5">
                <Input
                  id="schedule-end-date"
                  data-testid="input-schedule-end-date"
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEndDate(val);
                    if (val && !endTime) {
                      setEndTime(category === "accommodation" ? "10:00" : startTime || "18:00");
                    }
                  }}
                  className="h-10 bg-card text-xs tabular-nums"
                />
                <Input
                  id="schedule-end-time"
                  data-testid="input-schedule-end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEndTime(val);
                    if (val && !endDate) {
                      setEndDate(
                        category === "accommodation" && startDate
                          ? addDaysToDateKey(startDate, 1)
                          : startDate || dayChoices[0]?.dateKey || todayDateKey(),
                      );
                    }
                  }}
                  className="h-10 bg-card text-xs tabular-nums"
                />
              </div>
            )}
          </div>
        </div>

        {/* URL + OGP */}
        <div className="space-y-1.5">
          <Label htmlFor="schedule-url" className="text-sm">URL（任意）</Label>
          <Input
            id="schedule-url"
            data-testid="input-schedule-url"
            type="url"
            inputMode="url"
            placeholder="予約ページなどの URL を貼り付け"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (!e.target.value.trim()) {
                setOgp(null);
                lastFetchedUrl.current = "";
              }
            }}
            onBlur={fetchOgp}
            maxLength={LIMITS.url}
            className="text-xs"
          />
          {ogpLoading && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              ページ情報を取得中…
            </p>
          )}
          {!ogpLoading && ogp && (ogp.title || ogp.image) && (
            <div className="flex items-center gap-2.5 rounded-xl bg-accent/50 p-2">
              {ogp.image && (
                <img
                  src={ogp.image}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-lg object-cover"
                  onError={(e) => { e.currentTarget.style.display = "none"; }}
                />
              )}
              <p className="line-clamp-2 min-w-0 flex-1 text-xs text-muted-foreground">
                {ogp.title ?? ogp.description}
              </p>
            </div>
          )}
        </div>

        {/* 移動: 出発地・到着地・便名・座席 */}
        {category === "transport" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="transport-from" className="text-sm">出発地</Label>
                <Input
                  id="transport-from"
                  data-testid="input-transport-from"
                  placeholder="例：東京"
                  value={fromPlace}
                  onChange={(e) => setFromPlace(e.target.value)}
                  maxLength={LIMITS.metaField}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="transport-to" className="text-sm">到着地</Label>
                <Input
                  id="transport-to"
                  data-testid="input-transport-to"
                  placeholder="例：京都"
                  value={toPlace}
                  onChange={(e) => setToPlace(e.target.value)}
                  maxLength={LIMITS.metaField}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="transport-no" className="text-sm">便名・列車名</Label>
                <Input
                  id="transport-no"
                  placeholder="例：のぞみ217号"
                  value={trainOrFlightNo}
                  onChange={(e) => setTrainOrFlightNo(e.target.value)}
                  maxLength={LIMITS.metaField}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="transport-seat" className="text-sm">座席</Label>
                <Input
                  id="transport-seat"
                  placeholder="例：13号車 3-A"
                  value={seat}
                  onChange={(e) => setSeat(e.target.value)}
                  maxLength={LIMITS.metaField}
                />
              </div>
            </div>
          </>
        )}

        {/* 住所（移動以外） */}
        {category !== "transport" && (
          <div className="space-y-1.5">
            <Label htmlFor="schedule-address" className="text-sm">住所（任意）</Label>
            <Input
              id="schedule-address"
              data-testid="input-schedule-address"
              placeholder="例：京都府京都市東山区清水1丁目294"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={LIMITS.address}
            />
            <p className="text-xs text-muted-foreground">入力すると Google マップへのリンクが表示されます</p>
          </div>
        )}

        {/* 予約番号（+ 宿泊は電話番号） */}
        {category === "accommodation" ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="schedule-reservation" className="text-sm">予約番号</Label>
              <Input
                id="schedule-reservation"
                placeholder="例：ABC123"
                value={reservationNumber}
                onChange={(e) => setReservationNumber(e.target.value)}
                maxLength={LIMITS.metaField}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="schedule-phone" className="text-sm">電話番号</Label>
              <Input
                id="schedule-phone"
                type="tel"
                inputMode="tel"
                placeholder="例：075-000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={LIMITS.metaField}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="schedule-reservation" className="text-sm">予約番号（任意）</Label>
            <Input
              id="schedule-reservation"
              placeholder="例：ABC123"
              value={reservationNumber}
              onChange={(e) => setReservationNumber(e.target.value)}
              maxLength={LIMITS.metaField}
            />
          </div>
        )}

        {/* メモ */}
        <div className="space-y-1.5">
          <Label htmlFor="schedule-memo" className="text-sm">メモ（任意）</Label>
          <Textarea
            id="schedule-memo"
            data-testid="input-schedule-memo"
            placeholder="持ち物や集合場所など"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            maxLength={LIMITS.memo}
            rows={2}
            className="rounded-xl"
          />
        </div>

        {/* 割り勘連携 */}
        <div className="space-y-3 rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-3.5">
          <p className="text-xs font-semibold text-primary">割り勘連携（任意）</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="schedule-cost" className="text-sm">金額（円）</Label>
              <Input
                id="schedule-cost"
                data-testid="input-schedule-cost"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="例：24000"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="font-display text-sm font-semibold tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">支払った人</Label>
              <Select
                value={payerId || "none"}
                onValueChange={(value) => setPayerId(value === "none" ? "" : value)}
              >
                <SelectTrigger data-testid="select-schedule-payer">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">未定</SelectItem>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={String(member.id)}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            金額を入れておくと、あとからワンタップで割り勘に追加できます
          </p>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={mutation.isPending}
          data-testid="button-submit-schedule"
        >
          {mutation.isPending ? "保存中..." : isEdit ? "更新する" : "追加する"}
        </Button>
      </form>
    </ResponsiveDialog>
  );
}
