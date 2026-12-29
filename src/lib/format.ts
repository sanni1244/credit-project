import { GAME } from "@/config/game";

export type Currency = "USD" | "NGN";

const units: [number, string][] = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];

export function money(usd: number, currency: Currency = "USD", compact = true): string {
  const value = currency === "NGN" ? usd * GAME.nairaPerUsd : usd;
  const sign = currency === "NGN" ? "₦" : "$";
  const neg = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (compact) {
    for (const [size, suffix] of units) {
      if (abs >= size) {
        const n = abs / size;
        return `${neg}${sign}${n >= 100 ? n.toFixed(0) : n.toFixed(n >= 10 ? 1 : 2)}${suffix}`;
      }
    }
  }
  return `${neg}${sign}${abs.toLocaleString("en-US", { maximumFractionDigits: abs < 100 ? 2 : 0 })}`;
}

export function moneyFull(usd: number, currency: Currency = "USD"): string {
  return money(usd, currency, false);
}
