import {
  isFinancingReference,
  type FinancingLine,
} from "./financing-reference";
import type { priceBasket } from "./bundle-pricing";
import { formatMoney } from "./format-money";

export function PricingSummary({
  summary,
  currency,
  lines,
}: {
  summary: ReturnType<typeof priceBasket>["summary"];
  currency: string;
  lines: FinancingLine[];
}) {
  const money = (cents: number) => formatMoney(cents, currency);
  const showReferenceFinancing =
    summary !== null && isFinancingReference(currency, lines);

  return (
    <section className="pricing-summary" aria-labelledby="pricing-title">
      <h3 id="pricing-title">Order summary</h3>
      <div className="pricing-hero">
        <div className="pricing-guarantee">
          <img
            src="/stage-6/satisfaction-guarantee.svg"
            width={78}
            height={78}
            alt="Wyze 100% satisfaction guarantee, original design artwork"
          />
        </div>
        <div className="pricing-totals">
          {showReferenceFinancing ? (
            <p
              className="pricing-finance pricing-finance-reference"
              title="Illustrative demo amount. No financing offer."
            >
              as low as $19.19/mo
              <span className="review-price-context">
                {" "}
                Illustrative demo amount from the reference design. No financing
                offer.
              </span>
            </p>
          ) : (
            <p className="pricing-finance">Financing unavailable</p>
          )}
          <p className="due-today" aria-live="polite" aria-atomic="true">
            {summary && (
              <>
                <span className="review-price-context">Original total</span>
                <del>{money(summary.originalTotalCents)}</del>
              </>
            )}
            <span className="review-price-context">Due today</span>
            <strong>
              {summary ? money(summary.dueTodayCents) : "Total unavailable"}
            </strong>
          </p>
          {summary && summary.recurringCents > 0 && (
            <p className="pricing-recurring">
              Includes first month. Then {money(summary.recurringCents)}/mo.
            </p>
          )}
        </div>
        <div className="pricing-returns">
          <h4 className="pricing-returns-title">30-day hassle-free returns</h4>
          <p
            className="pricing-returns-description"
            title="Reference-design copy for this prototype"
          >
            If you're not totally in love with the product, we will refund you
            100%.
          </p>
        </div>
      </div>
      {summary && summary.savingsCents > 0 && (
        <p className="pricing-savings">
          Congrats! You’re saving <strong>{money(summary.savingsCents)}</strong>{" "}
          on your security bundle!
        </p>
      )}
    </section>
  );
}
