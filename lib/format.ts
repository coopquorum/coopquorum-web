// Money, address, duration and percentage formatting, per the formatting
// rules in docs/SCREENS.md. Amounts are bigint in the asset's smallest unit and
// never pass through floating point.

const GROUP = /\B(?=(\d{3})+(?!\d))/g;

/** `12345000000n, 7` -> `"1,234.5"`. Trailing zeros are trimmed. */
export function formatAmount(units: bigint, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new RangeError(`decimals must be a non-negative integer, got ${decimals}`);
  }
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const scale = 10n ** BigInt(decimals);
  const whole = (abs / scale).toString().replace(GROUP, ",");
  const fraction = decimals === 0 ? "" : (abs % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

/** `formatAmount` followed by the asset code: `"1,234.5 XLM"`. */
export function formatMoney(units: bigint, decimals: number, code: string): string {
  return `${formatAmount(units, decimals)} ${code}`;
}

export class AmountInputError extends Error {}

/**
 * Parses what a user typed (`"1,234.50"`, `"0.1"`) into smallest units.
 * Rejects negative numbers, empty input and more decimals than the asset has:
 * a typed amount is never silently rounded.
 */
export function parseAmount(input: string, decimals: number): bigint {
  const text = input.trim().replace(/,/g, "");
  const match = /^(\d*)(?:\.(\d*))?$/.exec(text);
  if (!text || !match || (match[1] === "" && !match[2])) {
    throw new AmountInputError("Enter an amount such as 120 or 120.5.");
  }
  const whole = match[1] || "0";
  const fraction = match[2] ?? "";
  if (fraction.length > decimals) {
    throw new AmountInputError(`Use at most ${decimals} digits after the decimal point.`);
  }
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0") || "0");
}

/** `GABCDEFG...WXYZ` -> `"GABC…WXYZ"`. Short strings are returned unchanged. */
export function shortAddress(address: string): string {
  return address.length <= 12 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`;
}

const UNITS: [string, number][] = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
  ["second", 1],
];

/** Seconds -> the largest two units: `"2 days 3 hours"`, `"45 minutes"`. */
export function formatDuration(totalSeconds: number): string {
  let rest = Math.max(0, Math.floor(totalSeconds));
  const parts: string[] = [];
  for (const [name, size] of UNITS) {
    const count = Math.floor(rest / size);
    rest -= count * size;
    if (count > 0) parts.push(`${count} ${name}${count === 1 ? "" : "s"}`);
    if (parts.length === 2) break;
  }
  return parts.length ? parts.join(" ") : "0 seconds";
}

/** Basis points -> percent with up to 2 decimals: `5001` -> `"50.01%"`. */
export function formatBps(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const fraction = (bps % 100).toString().padStart(2, "0").replace(/0+$/, "");
  return `${whole}${fraction ? `.${fraction}` : ""}%`;
}
