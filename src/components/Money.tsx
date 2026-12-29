import { moneyParts, moneyWords, type Currency } from "@/lib/format";

/**
 * A price with a smaller currency sign and unit, in the main typeface (the mono font drew ₦ badly).
 * Screen readers get the plain text, for example "₦1.25 million".
 */
export function Money({
  usd,
  currency,
  mode = "compact",
  className = "",
  symbolClass = "",
  unitClass = "",
}: {
  usd: number;
  currency: Currency;
  mode?: "compact" | "words" | "full";
  className?: string;
  symbolClass?: string;
  unitClass?: string;
}) {
  const p = moneyParts(usd, currency, mode);
  return (
    <span className={`inline-flex items-baseline whitespace-nowrap tabular-nums ${className}`}>
      <span className="sr-only">{moneyWords(usd, currency)}</span>
      <span aria-hidden className="contents">
        {p.neg && "-"}
        <span className={`mr-[0.08em] text-[0.72em] font-semibold opacity-70 ${symbolClass}`}>{p.symbol}</span>
        <span>{p.number}</span>
        {p.unit && <span className={`ml-[0.12em] text-[0.72em] font-semibold opacity-70 ${unitClass}`}>{p.unit}</span>}
      </span>
    </span>
  );
}
