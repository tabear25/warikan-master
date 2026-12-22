import { describe, expect, it } from "vitest";
import {
  addDaysToDateKey,
  buildTripDayChoices,
  combineDateAndTime,
  diffDaysBetween,
  formatTripDurationLabel,
  shiftDateTimeMinutes,
  splitDateTime,
} from "./schedule";

describe("schedule — 日付・時刻ヘルパ", () => {
  it("addDaysToDateKey は月末・年末をまたいで正確に計算する", () => {
    expect(addDaysToDateKey("2026-08-10", 0)).toBe("2026-08-10");
    expect(addDaysToDateKey("2026-08-30", 3)).toBe("2026-09-02");
    expect(addDaysToDateKey("2026-12-30", 2)).toBe("2027-01-01");
  });

  it("diffDaysBetween と formatTripDurationLabel が泊数を正しく返す", () => {
    expect(diffDaysBetween("2026-08-10", "2026-08-10")).toBe(0);
    expect(diffDaysBetween("2026-08-10", "2026-08-12")).toBe(2);
    expect(formatTripDurationLabel("2026-08-10", "2026-08-10")).toBe("日帰り");
    expect(formatTripDurationLabel("2026-08-10", "2026-08-11")).toBe("1泊2日");
    expect(formatTripDurationLabel("2026-08-10", "2026-08-12")).toBe("2泊3日");
    expect(formatTripDurationLabel("2026-08-12", "2026-08-10")).toBeNull();
  });

  it("buildTripDayChoices は旅行期間と既存予定日を重複なく昇順展開する", () => {
    const choices = buildTripDayChoices("2026-08-10", "2026-08-12", ["2026-08-11", "2026-08-13"]);
    expect(choices.map((c) => c.dateKey)).toEqual([
      "2026-08-10",
      "2026-08-11",
      "2026-08-12",
      "2026-08-13",
    ]);
    expect(choices.map((c) => c.dayNumber)).toEqual([1, 2, 3, 4]);
  });

  it("splitDateTime / combineDateAndTime / shiftDateTimeMinutes が日付またぎを含めて動作する", () => {
    expect(splitDateTime("2026-08-10T15:30")).toEqual({ date: "2026-08-10", time: "15:30" });
    expect(combineDateAndTime("2026-08-10", "15:30")).toBe("2026-08-10T15:30");
    expect(combineDateAndTime("2026-08-10", "")).toBe("");
    expect(shiftDateTimeMinutes("2026-08-10T15:30", 90)).toBe("2026-08-10T17:00");
    expect(shiftDateTimeMinutes("2026-08-10T23:30", 60)).toBe("2026-08-11T00:30");
  });
});
