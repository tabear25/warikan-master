import { describe, expect, it } from "vitest";
import {
  approach,
  createSparks,
  DAYBREAK,
  groupProgress,
  nightFor,
  sparkAlpha,
  sparkAt,
  springStep,
  twilightAlpha,
} from "./eclipse";

describe("springStep", () => {
  it("フレームの刻みが違っても同じ位置に着く", () => {
    let fine = { x: 0, v: 0 };
    for (let i = 0; i < 40; i++) fine = springStep(fine.x, fine.v, 1, 11, 0.01);
    let coarse = { x: 0, v: 0 };
    for (let i = 0; i < 8; i++) coarse = springStep(coarse.x, coarse.v, 1, 11, 0.05);
    expect(coarse.x).toBeCloseTo(fine.x, 10);
  });

  it("静止状態からは行き過ぎずに目標へ収束する", () => {
    let s = { x: 0, v: 0 };
    for (let i = 0; i < 200; i++) {
      s = springStep(s.x, s.v, 1, 11, 1 / 60);
      expect(s.x).toBeLessThanOrEqual(1);
    }
    expect(s.x).toBeCloseTo(1, 5);
  });
});

describe("薄暮のかぶせ", () => {
  it("静止しているときは画面に何もかぶせない", () => {
    expect(twilightAlpha(nightFor(0), "light")).toBe(0);
    expect(twilightAlpha(nightFor(1), "dark")).toBe(0);
  });

  it("配色を差し替える瞬間は継ぎ目が隠れる濃さになる", () => {
    expect(twilightAlpha(1, "light")).toBeGreaterThan(0.9);
    expect(twilightAlpha(DAYBREAK, "dark")).toBeGreaterThan(0.9);
    expect(twilightAlpha(DAYBREAK, "light")).toBeGreaterThan(0.9);
  });
});

describe("火花", () => {
  const groups = createSparks(300);

  it("両端では 1 つも見えない（急に現れたり残ったりしない）", () => {
    for (const { delay } of groups) {
      expect(sparkAlpha(groupProgress(0, delay))).toBe(0);
      expect(sparkAlpha(groupProgress(1, delay))).toBeCloseTo(0, 10);
    }
  });

  it("太陽の縁から出て、反時計回りに外へ広がる", () => {
    for (const spark of groups[0].sparks) {
      const start = sparkAt(spark, 0, 14, 800);
      const mid = sparkAt(spark, 0.3, 14, 800);
      const end = sparkAt(spark, 1, 14, 800);
      expect(start).toEqual({ r: 14, angle: spark.angle });
      expect(mid.r).toBeGreaterThan(start.r);
      expect(end.r).toBeGreaterThan(mid.r);
      // canvas は y 軸が下向きなので、角度が減る向きが反時計回り
      expect(mid.angle).toBeLessThan(start.angle);
      expect(end.angle).toBeLessThan(mid.angle);
    }
  });
});

it("approach は時間を分割しても同じ値になる", () => {
  const once = approach(0, 1, 0.2, 0.1);
  const twice = approach(approach(0, 1, 0.2, 0.05), 1, 0.2, 0.05);
  expect(twice).toBeCloseTo(once, 10);
});
