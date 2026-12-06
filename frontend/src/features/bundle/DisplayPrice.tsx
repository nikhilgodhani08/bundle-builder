import type { Product } from "./bundle-config.types";
import { formatMoney } from "./format-money";

export function DisplayPrice({
  price,
  currency,
  freeLabel = "Free",
}: {
  price: Product["price"];
  currency: string;
  freeLabel?: string;
}) {
  const suffix = price.period === "month" ? "/mo" : "";
  return (
    <div className="price">
      {price.originalCents !== undefined && (
        <del>
          {formatMoney(price.originalCents, currency)}
          {suffix}
        </del>
      )}
      <span>
        {price.currentCents === 0
          ? freeLabel
          : formatMoney(price.currentCents, currency) + suffix}
      </span>
    </div>
  );
}
