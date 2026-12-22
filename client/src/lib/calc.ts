/**
 * 金額入力欄用の安全な四則演算パーサー（eval / Function 不使用、CSP 準拠）。
 * 全角数字・記号（＋ − × ÷ ✕ （ ） 、 カンマ）も受け付け、正の整数円に丸めて返す。
 */

function normalizeExpression(raw: string): string {
  return raw
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[＋]/g, "+")
    .replace(/[－−ー―]/g, "-")
    .replace(/[×✕＊ｘＸ]/g, "*")
    .replace(/[÷／]/g, "/")
    .replace(/[（]/g, "(")
    .replace(/[）]/g, ")")
    .replace(/[．。]/g, ".")
    .replace(/[,\s円¥￥]/g, "");
}

/** 文字列に四則演算の記号（先頭以外の + - や * / ( )）が含まれるか判定する。 */
export function hasMathOperator(raw: string): boolean {
  const normalized = normalizeExpression(raw);
  if (!normalized) return false;
  return /[*/()]/.test(normalized) || /.+[+-]/.test(normalized);
}

/**
 * 金額テキストまたは数式を評価して有限数値（未丸め）を返す。
 * 空文字や不正な式、ゼロ除算などは null を返す。
 */
export function evaluateAmountExpression(raw: string): number | null {
  const expr = normalizeExpression(raw);
  if (!expr || expr.length > 64) return null;
  if (!/^[0-9+\-*/().]+$/.test(expr)) return null;

  let pos = 0;

  const peek = () => expr[pos] ?? "";
  const consume = () => expr[pos++] ?? "";

  function parseNumber(): number | null {
    const start = pos;
    let seenDot = false;
    while (pos < expr.length) {
      const ch = peek();
      if (ch >= "0" && ch <= "9") {
        pos++;
      } else if (ch === "." && !seenDot) {
        seenDot = true;
        pos++;
      } else {
        break;
      }
    }
    if (pos === start || (pos === start + 1 && seenDot)) return null;
    const value = Number(expr.slice(start, pos));
    return Number.isFinite(value) ? value : null;
  }

  function parsePrimary(): number | null {
    const ch = peek();
    if (ch === "(") {
      consume();
      const inner = parseAddSub();
      if (inner === null || peek() !== ")") return null;
      consume();
      return inner;
    }
    if (ch === "+") {
      consume();
      return parsePrimary();
    }
    if (ch === "-") {
      consume();
      const val = parsePrimary();
      return val === null ? null : -val;
    }
    return parseNumber();
  }

  function parseMulDiv(): number | null {
    let left = parsePrimary();
    if (left === null) return null;
    while (peek() === "*" || peek() === "/") {
      const op = consume();
      const right = parsePrimary();
      if (right === null) return null;
      if (op === "*") {
        left *= right;
      } else {
        if (right === 0) return null;
        left /= right;
      }
      if (!Number.isFinite(left)) return null;
    }
    return left;
  }

  function parseAddSub(): number | null {
    let left = parseMulDiv();
    if (left === null) return null;
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseMulDiv();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
      if (!Number.isFinite(left)) return null;
    }
    return left;
  }

  const result = parseAddSub();
  if (result === null || pos !== expr.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

/** 評価結果を整数円に丸めて返す。不正な式や 0 以下は NaN を返す。 */
export function parseAmountYen(raw: string): number {
  const evaluated = evaluateAmountExpression(raw);
  if (evaluated === null) return Number.NaN;
  return Math.round(evaluated);
}
