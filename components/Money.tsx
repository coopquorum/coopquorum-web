import { formatAmount } from "@/lib/format";
import { appConfig } from "@/lib/config";

/** An amount in the treasury asset, in tabular figures, code after it. */
export function Money({ units, className = "" }: { units: bigint; className?: string }) {
  const { assetCode, assetDecimals } = appConfig();
  return (
    <span className={`figures whitespace-nowrap ${className}`}>
      {formatAmount(units, assetDecimals)} {assetCode}
    </span>
  );
}
