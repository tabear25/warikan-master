import type {
  EventType,
  OtherKind,
  ScheduleCategory,
  ScheduleItem,
  TransportMode,
} from "@shared/schema";

// ---------------------------------------------------------------------------
// ラベル・アイコン（イベントタイプ / スケジュールカテゴリ共通の見た目定義）
// client/public/icons/<name>.png と 1 対 1 で対応する。
// ---------------------------------------------------------------------------
export type CategoryIconName =
  | "flight"
  | "shinkansen"
  | "train"
  | "bus"
  | "car"
  | "taxi"
  | "navigation"
  | "rentalcar"
  | "accommodation"
  | "restaurant"
  | "sightseeing"
  | "ticket"
  | "other";

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  trip: "旅行",
  meal: "食事",
  other: "その他",
};

export const EVENT_TYPE_ICON_NAME: Record<EventType, CategoryIconName> = {
  trip: "flight",
  meal: "restaurant",
  other: "other",
};

export const CATEGORY_LABEL: Record<ScheduleCategory, string> = {
  accommodation: "宿泊",
  transport: "移動",
  other: "その他",
};

export const SCHEDULE_CATEGORY_ICON_NAME: Record<ScheduleCategory, CategoryIconName> = {
  accommodation: "accommodation",
  transport: "train",
  other: "other",
};

export const TRANSPORT_MODE_LABEL: Record<TransportMode, string> = {
  shinkansen: "新幹線",
  flight: "飛行機",
  train: "電車",
  bus: "バス",
  car: "車",
  taxi: "タクシー",
  other: "その他",
};

export const OTHER_KIND_LABEL: Record<OtherKind, string> = {
  rentalcar: "レンタカー",
  restaurant: "飲食店",
  sightseeing: "観光",
  ticket: "チケット",
  other: "その他",
};

export const TRANSPORT_MODE_ICON_NAME: Record<TransportMode, CategoryIconName> = {
  shinkansen: "shinkansen",
  flight: "flight",
  train: "train",
  bus: "bus",
  car: "car",
  taxi: "taxi",
  other: "navigation",
};

export const OTHER_KIND_ICON_NAME: Record<OtherKind, CategoryIconName> = {
  rentalcar: "rentalcar",
  restaurant: "restaurant",
  sightseeing: "sightseeing",
  ticket: "ticket",
  other: "other",
};

// ---------------------------------------------------------------------------
// metadata（DB では JSON 文字列）の安全なパース
// ---------------------------------------------------------------------------
export interface ScheduleItemMetadata {
  mode?: TransportMode;
  from?: string;
  to?: string;
  trainOrFlightNo?: string;
  seat?: string;
  reservationNumber?: string;
  phone?: string;
  kind?: OtherKind;
}

export function parseScheduleMetadata(item: ScheduleItem): ScheduleItemMetadata {
  if (!item.metadata) return {};
  try {
    const parsed = JSON.parse(item.metadata);
    return typeof parsed === "object" && parsed !== null ? (parsed as ScheduleItemMetadata) : {};
  } catch {
    return {};
  }
}

export function scheduleItemIconName(
  item: ScheduleItem,
  metadata: ScheduleItemMetadata,
): CategoryIconName {
  if (item.category === "accommodation") return "accommodation";
  if (item.category === "transport") {
    return TRANSPORT_MODE_ICON_NAME[metadata.mode ?? "other"] ?? "navigation";
  }
  return OTHER_KIND_ICON_NAME[metadata.kind ?? "other"] ?? "other";
}

// カードに出す小バッジのラベル（宿泊 / 新幹線 / 飲食店 など、少し具体的に）。
export function scheduleItemBadgeLabel(item: ScheduleItem, metadata: ScheduleItemMetadata): string {
  if (item.category === "accommodation") return CATEGORY_LABEL.accommodation;
  if (item.category === "transport") {
    return TRANSPORT_MODE_LABEL[metadata.mode ?? "other"] ?? CATEGORY_LABEL.transport;
  }
  return OTHER_KIND_LABEL[metadata.kind ?? "other"] ?? CATEGORY_LABEL.other;
}

// ---------------------------------------------------------------------------
// 日付・時刻ヘルパ（startAt/endAt は "YYYY-MM-DDTHH:mm"、日付は "YYYY-MM-DD"。
// すべて JST ローカル前提の文字列としてそのまま扱う）
// ---------------------------------------------------------------------------
const WEEKDAYS_JA = ["日", "月", "火", "水", "木", "金", "土"] as const;

function weekdayOf(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) return "";
  return WEEKDAYS_JA[new Date(year, month - 1, day).getDay()];
}

/** "2026-07-12" → "7月12日（日）" */
export function formatDateHeading(dateKey: string): string {
  const [, month, day] = dateKey.split("-").map(Number);
  if (!month || !day) return dateKey;
  return `${month}月${day}日（${weekdayOf(dateKey)}）`;
}

/** "2026-07-12" → "7/12（日）" */
export function formatShortDate(dateKey: string): string {
  const [, month, day] = dateKey.split("-").map(Number);
  if (!month || !day) return dateKey;
  return `${month}/${day}（${weekdayOf(dateKey)}）`;
}

export function dateKeyOf(value: string | null): string | null {
  if (!value || value.length < 10) return null;
  return value.slice(0, 10);
}

export function formatTime(value: string | null): string | null {
  if (!value || value.length < 16) return null;
  return value.slice(11, 16);
}

/** "15:00" / "15:00 → 10:00"、日をまたぐ場合は "15:00 → 7/13 10:00" */
export function timeRangeLabel(item: ScheduleItem): string | null {
  const startTime = formatTime(item.startAt);
  if (!startTime) return null;
  const endTime = formatTime(item.endAt);
  if (!endTime) return startTime;
  const startKey = dateKeyOf(item.startAt);
  const endKey = dateKeyOf(item.endAt);
  if (endKey && startKey !== endKey) {
    const [, month, day] = endKey.split("-").map(Number);
    return `${startTime} → ${month}/${day} ${endTime}`;
  }
  return `${startTime} → ${endTime}`;
}

// ---------------------------------------------------------------------------
// 日付グルーピング（サーバは startAt 昇順・未定は末尾で返す前提）
// ---------------------------------------------------------------------------
export interface ScheduleDayGroup {
  dateKey: string | null; // null = 日付未定
  items: ScheduleItem[];
}

export function groupScheduleByDay(items: ScheduleItem[]): ScheduleDayGroup[] {
  const dated = new Map<string, ScheduleItem[]>();
  const undated: ScheduleItem[] = [];
  for (const item of items) {
    const key = dateKeyOf(item.startAt);
    if (key === null) {
      undated.push(item);
    } else {
      const bucket = dated.get(key);
      if (bucket) bucket.push(item);
      else dated.set(key, [item]);
    }
  }
  const groups: ScheduleDayGroup[] = Array.from(dated.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dateKey, groupItems]) => ({ dateKey, items: groupItems }));
  if (undated.length > 0) groups.push({ dateKey: null, items: undated });
  return groups;
}

/**
 * 旅行開始日からの日数（DAY 01 表示用）。
 * 開始日が未設定なら日付グループの順番、開始日より前の日付なら 0（= DAY 表示なし）。
 */
export function dayNumberOf(
  dateKey: string,
  eventStartDate: string | null,
  fallbackIndex: number,
): number {
  if (eventStartDate) {
    const start = new Date(`${eventStartDate}T00:00`);
    const current = new Date(`${dateKey}T00:00`);
    if (!isNaN(start.getTime()) && !isNaN(current.getTime())) {
      const diffDays = Math.round((current.getTime() - start.getTime()) / 86_400_000);
      return diffDays >= 0 ? diffDays + 1 : 0;
    }
  }
  return fallbackIndex + 1;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 端末のローカル日付を "YYYY-MM-DD" で返す */
export function todayDateKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** "YYYY-MM-DD" に日数を足した "YYYY-MM-DD" を返す（UTCズレを避けるためローカル日付で計算） */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) return dateKey;
  const dt = new Date(year, month - 1, day + days);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

/** 次の土曜日（今日が土曜なら今日）の "YYYY-MM-DD" を返す */
export function nextSaturdayDateKey(now: Date = new Date()): string {
  const dow = now.getDay(); // 0=Sun ... 6=Sat
  const offset = (6 - dow + 7) % 7;
  return addDaysToDateKey(todayDateKey(now), offset);
}

/** 2つの "YYYY-MM-DD" の日数差（end - start）を整数で返す。不正な形式は null */
export function diffDaysBetween(startKey: string, endKey: string): number | null {
  const [sy, sm, sd] = startKey.split("-").map(Number);
  const [ey, em, ed] = endKey.split("-").map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return null;
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / 86_400_000);
}

/** 旅行日程の泊数ラベル（例: "日帰り", "1泊2日", "2泊3日"） */
export function formatTripDurationLabel(startDate: string, endDate: string): string | null {
  const diff = diffDaysBetween(startDate, endDate);
  if (diff === null || diff < 0) return null;
  if (diff === 0) return "日帰り";
  return `${diff}泊${diff + 1}日`;
}

export interface TripDayChoice {
  dateKey: string;
  dayNumber: number; // > 0 なら "Day N" 表示
  shortDate: string; // "8/10（月）"
}

/**
 * 旅程ダイアログのクイック日付チップ候補を組み立てる。
 * - 旅行の startDate 〜 endDate（最大 14 日）を優先して展開
 * - 既存の予定で使われている日付も重複なく追加
 */
export function buildTripDayChoices(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  extraDates: string[] = [],
): TripDayChoice[] {
  const dateSet = new Set<string>();
  const MAX_RANGE_DAYS = 14;

  if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate >= startDate) {
      const diff = diffDaysBetween(startDate, endDate) ?? 0;
      const count = Math.min(diff + 1, MAX_RANGE_DAYS);
      for (let i = 0; i < count; i++) {
        dateSet.add(addDaysToDateKey(startDate, i));
      }
    } else {
      // 開始日のみ設定されている場合は 3 日分をヒントとして提示
      for (let i = 0; i < 3; i++) {
        dateSet.add(addDaysToDateKey(startDate, i));
      }
    }
  }

  for (const d of extraDates) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      dateSet.add(d);
    }
  }

  return Array.from(dateSet)
    .sort((a, b) => a.localeCompare(b))
    .map((dateKey, idx) => ({
      dateKey,
      dayNumber: dayNumberOf(dateKey, startDate ?? null, idx),
      shortDate: formatShortDate(dateKey),
    }));
}

/** "YYYY-MM-DDTHH:mm" → { date: "YYYY-MM-DD", time: "HH:mm" } */
export function splitDateTime(value: string | null | undefined): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const date = value.length >= 10 ? value.slice(0, 10) : "";
  const time = value.length >= 16 ? value.slice(11, 16) : "";
  return { date, time };
}

/** 日付と時刻が揃っていれば "YYYY-MM-DDTHH:mm" を返す */
export function combineDateAndTime(date: string, time: string): string {
  if (!date || !time) return "";
  return `${date}T${time}`;
}

/** "YYYY-MM-DDTHH:mm" に分を加算した "YYYY-MM-DDTHH:mm" を返す（日付またぎ対応） */
export function shiftDateTimeMinutes(dateTime: string, deltaMinutes: number): string {
  const { date, time } = splitDateTime(dateTime);
  if (!date || !time) return "";
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return "";
  const dt = new Date(y, m - 1, d, hh, mm + deltaMinutes);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

export function googleMapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

// ---------------------------------------------------------------------------
// Googleカレンダー連携（予定作成ページへのリンク）
// ---------------------------------------------------------------------------

/** "YYYY-MM-DD" + "HH:mm" → Googleカレンダー用 "YYYYMMDDTHHmm00" */
function toGoogleCalendarDateTime(dateKey: string, time: string): string {
  return `${dateKey.replace(/-/g, "")}T${time.replace(":", "")}00`;
}

/**
 * Googleカレンダーの予定作成ページ URL（action=TEMPLATE）を組み立てる。
 * 開始日時が未定の予定は日時を渡せないため null を返す。
 */
export function googleCalendarUrl(item: ScheduleItem, metadata: ScheduleItemMetadata): string | null {
  const startDate = dateKeyOf(item.startAt);
  const startTime = formatTime(item.startAt);
  if (!startDate || !startTime) return null;

  const endDate = dateKeyOf(item.endAt) ?? startDate;
  const endTime = formatTime(item.endAt);
  let end: string;
  if (endTime) {
    end = toGoogleCalendarDateTime(endDate, endTime);
  } else {
    // 終了未定は 1 時間後を仮置き（Googleカレンダー側で変更できる）
    const dt = new Date(`${startDate}T${startTime}`);
    dt.setHours(dt.getHours() + 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    end = `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
  }

  const detailLines: string[] = [];
  if (item.category === "transport" && (metadata.from || metadata.to)) {
    detailLines.push(`${metadata.from ?? "？"} → ${metadata.to ?? "？"}`);
  }
  if (metadata.trainOrFlightNo) detailLines.push(`便名・列車名: ${metadata.trainOrFlightNo}`);
  if (metadata.seat) detailLines.push(`座席: ${metadata.seat}`);
  if (metadata.reservationNumber) detailLines.push(`予約番号: ${metadata.reservationNumber}`);
  if (metadata.phone) detailLines.push(`電話番号: ${metadata.phone}`);
  if (item.url) detailLines.push(item.url);
  if (item.memo) detailLines.push(item.memo);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: item.title,
    dates: `${toGoogleCalendarDateTime(startDate, startTime)}/${end}`,
    // startAt/endAt は JST ローカル前提の文字列なので、閲覧者のカレンダー設定に
    // 依存しないようタイムゾーンを明示する
    ctz: "Asia/Tokyo",
  });
  if (detailLines.length > 0) params.set("details", detailLines.join("\n"));
  if (item.address) params.set("location", item.address);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
