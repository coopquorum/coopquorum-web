import { describe, expect, it } from "vitest";
import {
  AmountInputError,
  formatAmount,
  formatBps,
  formatDuration,
  formatMoney,
  parseAmount,
  shortAddress,
} from "./format";

describe("formatAmount", () => {
  it("formats with decimals, grouping and trimmed zeros", () => {
    expect(formatAmount(12_345_000_000n, 7)).toBe("1,234.5");
    expect(formatAmount(10_000_000n, 7)).toBe("1");
    expect(formatAmount(1n, 7)).toBe("0.0000001");
    expect(formatAmount(0n, 7)).toBe("0");
  });

  it("handles zero decimals and negatives", () => {
    expect(formatAmount(1_000_000n, 0)).toBe("1,000,000");
    expect(formatAmount(-15_000_000n, 7)).toBe("-1.5");
  });

  it("keeps full precision up to i128::MAX", () => {
    expect(formatAmount(170_141_183_460_469_231_731_687_303_715_884_105_727n, 7)).toBe(
      "17,014,118,346,046,923,173,168,730,371,588.4105727",
    );
  });

  it("rejects invalid decimals", () => {
    expect(() => formatAmount(1n, -1)).toThrow(RangeError);
    expect(() => formatAmount(1n, 1.5)).toThrow(RangeError);
  });
});

describe("formatMoney", () => {
  it("appends the asset code", () => {
    expect(formatMoney(12_005_000_000n, 7, "XLM")).toBe("1,200.5 XLM");
  });
});

describe("parseAmount", () => {
  it("parses whole, decimal and grouped input", () => {
    expect(parseAmount("120", 7)).toBe(1_200_000_000n);
    expect(parseAmount("120.5", 7)).toBe(1_205_000_000n);
    expect(parseAmount(" 1,234.50 ", 7)).toBe(12_345_000_000n);
    expect(parseAmount(".5", 7)).toBe(5_000_000n);
    expect(parseAmount("0.0000001", 7)).toBe(1n);
  });

  it("round-trips with formatAmount", () => {
    for (const units of [0n, 1n, 5_000_000n, 12_345_678_901_234n]) {
      expect(parseAmount(formatAmount(units, 7), 7)).toBe(units);
    }
  });

  it("rejects too many decimals instead of rounding", () => {
    expect(() => parseAmount("0.00000001", 7)).toThrow(AmountInputError);
  });

  it("rejects empty, negative and non-numeric input", () => {
    for (const bad of ["", "   ", "-1", "abc", "1.2.3", ".", "1e5"]) {
      expect(() => parseAmount(bad, 7), bad).toThrow(AmountInputError);
    }
  });
});

describe("shortAddress", () => {
  it("keeps the first and last four characters", () => {
    expect(shortAddress("GABCDEFGHIJKLMNOPQRSTUVWXYZ234567ABCDEFGHIJKLMNOPQRSWXYZ")).toBe("GABC…WXYZ");
    expect(shortAddress("GSHORT")).toBe("GSHORT");
  });
});

describe("formatDuration", () => {
  it("uses the two largest non-zero units", () => {
    expect(formatDuration(2 * 86_400 + 3 * 3_600 + 59)).toBe("2 days 3 hours");
    expect(formatDuration(45 * 60)).toBe("45 minutes");
    expect(formatDuration(3_600)).toBe("1 hour");
    expect(formatDuration(86_400 + 30)).toBe("1 day 30 seconds");
    expect(formatDuration(1)).toBe("1 second");
  });

  it("treats zero and negative as 0 seconds", () => {
    expect(formatDuration(0)).toBe("0 seconds");
    expect(formatDuration(-5)).toBe("0 seconds");
  });
});

describe("formatBps", () => {
  it("formats basis points as a percent", () => {
    expect(formatBps(5_001)).toBe("50.01%");
    expect(formatBps(5_000)).toBe("50%");
    expect(formatBps(10_000)).toBe("100%");
    expect(formatBps(1)).toBe("0.01%");
    expect(formatBps(6_650)).toBe("66.5%");
  });
});
