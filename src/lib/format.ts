import { GAME } from "@/config/game";

export type Currency = "USD" | "NGN";

// There's no top limit on money, so the units go well past anything a player is likely to reach.
const UNITS: [size: number, short: string, word: string][] = [
  [1e24, "Sp", "septillion"],
  [1e21, "Sx", "sextillion"],
  [1e18, "Qi", "quintillion"],
  [1e15, "Qa", "quadrillion"],
  [1e12, "T", "trillion"],
  [1e9, "B", "billion"],
  [1e6, "M", "million"],
  [1e3, "K", "thousand"],
];

export const symbolOf = (c: Currency) => (c === "NGN" ? "₦" : "$");
export const toCurrency = (usd: number, c: Currency) => (c === "NGN" ? usd * GAME.nairaPerUsd : usd);

export type MoneyParts = { neg: boolean; symbol: string; number: string; unit: string };

/**
 * Splits a price into symbol, number and unit so the UI can size each part.
 * compact: "1.25" + "M"; words: "1.25" + "million"; full: "1,250,000".
 * Thousands stay as plain digits ("12,500") because "12.5K" reads oddly for prices.
 */
export function moneyParts(usd: number, currency: Currency = "USD", mode: "compact" | "words" | "full" = "compact"): MoneyParts {
  const value = toCurrency(usd, currency);
  const abs = Math.abs(value);
  const base = { neg: value < 0, symbol: symbolOf(currency) };
  if (mode !== "full") {
    for (const [size, short, word] of UNITS) {
      if (size === 1e3) break;
      if (abs >= size) {
        const n = abs / size;
        const digits = n >= 100 ? 0 : n >= 10 ? 1 : 2;
        const number = n >= 1000 ? Math.round(n).toLocaleString("en-US") : trim(n.toFixed(digits));
        return { ...base, number, unit: mode === "words" ? word : short };
      }
    }
  }
  return { ...base, number: abs.toLocaleString("en-US", { maximumFractionDigits: abs < 100 ? 2 : 0 }), unit: "" };
}

const trim = (s: string) => (s.includes(".") ? s.replace(/\.?0+$/, "") : s);

export function money(usd: number, currency: Currency = "USD", compact = true): string {
  const p = moneyParts(usd, currency, compact ? "compact" : "full");
  return `${p.neg ? "-" : ""}${p.symbol}${p.number}${p.unit}`;
}

export function moneyWords(usd: number, currency: Currency = "USD"): string {
  const p = moneyParts(usd, currency, "words");
  return `${p.neg ? "-" : ""}${p.symbol}${p.number}${p.unit ? ` ${p.unit}` : ""}`;
}

/** A spent share as a percentage that never rounds a partial spend up to 100% or down to 0%. */
export function percent(share: number): string {
  const pct = share * 100;
  if (pct <= 0) return "0%";
  if (pct >= 100) return "100%";
  if (pct < 0.1) return "<0.1%";
  if (pct > 99.9) return ">99.9%";
  return `${pct.toFixed(1)}%`;
}

export function moneyFull(usd: number, currency: Currency = "USD"): string {
  return money(usd, currency, false);
}
