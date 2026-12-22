import { describe, expect, it } from "vitest";
import { evaluateAmountExpression, hasMathOperator, parseAmountYen } from "./calc";

describe("calc — 金額の簡易四則演算", () => {
  it("単純な数値・カンマ・円記号をそのまま評価する", () => {
    expect(parseAmountYen("3500")).toBe(3500);
    expect(parseAmountYen("12,800")).toBe(12800);
    expect(parseAmountYen("¥4,200円")).toBe(4200);
    expect(hasMathOperator("3500")).toBe(false);
  });

  it("加減乗除と演算子の優先順位・カッコを正しく評価する", () => {
    expect(parseAmountYen("1200+800")).toBe(2000);
    expect(parseAmountYen("1000+500*2")).toBe(2000);
    expect(parseAmountYen("(1000+500)*2")).toBe(3000);
    expect(parseAmountYen("5000-1200+400")).toBe(4200);
    expect(parseAmountYen("10000/3")).toBe(3333);
    expect(parseAmountYen("1500*1.1")).toBe(1650);
    expect(hasMathOperator("1200+800")).toBe(true);
  });

  it("全角数字・全角演算子（＋ − × ÷）を評価する", () => {
    expect(parseAmountYen("１２００＋８００")).toBe(2000);
    expect(parseAmountYen("１５００×２")).toBe(3000);
    expect(parseAmountYen("３０００÷２")).toBe(1500);
    expect(parseAmountYen("５０００−１２００")).toBe(3800);
  });

  it("不正な式やゼロ除算は null / NaN を返す", () => {
    expect(evaluateAmountExpression("")).toBeNull();
    expect(evaluateAmountExpression("1200+")).toBeNull();
    expect(evaluateAmountExpression("1000/0")).toBeNull();
    expect(evaluateAmountExpression("abc")).toBeNull();
    expect(evaluateAmountExpression("1000+(200")).toBeNull();
    expect(Number.isNaN(parseAmountYen("1200+"))).toBe(true);
  });
});
