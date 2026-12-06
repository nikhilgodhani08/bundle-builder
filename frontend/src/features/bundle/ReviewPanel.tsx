import { useLayoutEffect, useRef, useState, type Dispatch } from "react";
import type { BundleConfig } from "./bundle-config.types";
import { reviewRows, type Draft, type DraftAction } from "./bundle-draft";
import { priceBasket } from "./bundle-pricing";
import { PricingSummary } from "./PricingSummary";
import { DisplayPrice } from "./DisplayPrice";
import { SelectionControl } from "./SelectionControl";
import { formatMoney } from "./format-money";

const groups = ["Cameras", "Sensors", "Accessories", "Plan"] as const;

export function ReviewPanel({
  config,
  draft,
  dispatch,
  onSave,
}: {
  config: BundleConfig;
  draft: Draft;
  dispatch: Dispatch<DraftAction>;
  onSave: () => boolean;
}) {
  const [feedback, setFeedback] = useState({ message: "", revision: 0 });
  const announce = (message: string) =>
    setFeedback(({ revision }) => ({ message, revision: revision + 1 }));
  const heading = useRef<HTMLHeadingElement>(null);
  const focusedRemoval = useRef<HTMLButtonElement | null>(null);
  const { lines: rows, summary } = priceBasket(
    reviewRows(draft, config.catalog),
  );

  useLayoutEffect(() => {
    const button = focusedRemoval.current;
    focusedRemoval.current = null;
    if (
      button &&
      !button.isConnected &&
      document.activeElement === document.body
    ) {
      heading.current?.focus();
    }
  }, [draft.lines]);

  return (
    <aside id="review" tabIndex={-1} aria-labelledby="review-title">
      <div className="review-details">
        <div className="eyebrow">Review</div>
        <h2 id="review-title" ref={heading} tabIndex={-1}>
          Your security system
        </h2>
        <p>
          Review your personalized protection system designed to keep what
          matters most safe.{" "}
          <span className="review-price-context">
            Review prices are totals for each line.
          </span>
        </p>
        <hr />
        {rows.length === 0 && <p>No products selected.</p>}
        {groups.map((group) => {
          const items = rows.filter(({ product }) => product.group === group);
          if (items.length === 0) return null;
          return (
            <section className="review-group" key={group}>
              <h3>
                {group === "Plan" ? (
                  <>
                    <span className="review-plan-label">Plan</span>
                    <span className="review-plan-label-mobile">
                      Home Monitoring Plan
                    </span>
                  </>
                ) : (
                  group
                )}
              </h3>
              <ul>
                {items.map(({ product, variant, quantity, pricing }) => {
                  const editable = product.selectionMode !== "required-single";
                  const isPlan = product.kind === "subscription";
                  const emphasis = isPlan
                    ? product.name.match(/^(Cam )(Unlimited)$/i)
                    : null;
                  const showVariant =
                    variant &&
                    (variant.id !==
                      config.startingConfiguration.activeVariants[product.id] ||
                      items.some(
                        (row) =>
                          row.product.id === product.id &&
                          row.variant?.id !== variant.id,
                      ));
                  const label = variant
                    ? `${product.name}, ${variant.label}`
                    : product.name;
                  return (
                    <li
                      className={
                        editable
                          ? isPlan
                            ? "review-item review-item-editable review-plan"
                            : "review-item review-item-editable"
                          : "review-item"
                      }
                      key={JSON.stringify([product.id, variant?.id])}
                    >
                      <img
                        src={
                          variant?.id === "white"
                            ? product.image
                            : (variant?.swatch ?? product.image)
                        }
                        alt=""
                        onError={(e) => {
                          e.currentTarget.hidden = true;
                        }}
                      />
                      <div className="review-item-name">
                        {emphasis ? (
                          <>
                            {emphasis[1]}
                            <strong>{emphasis[2]}</strong>
                          </>
                        ) : (
                          product.name
                        )}
                        {variant && (
                          <small
                            className={
                              showVariant ? undefined : "review-price-context"
                            }
                          >
                            {variant.label}
                          </small>
                        )}
                      </div>
                      {!editable && (
                        <div
                          className="stepper"
                          role="group"
                          aria-label={`Required, fixed quantity ${quantity}`}
                        >
                          <button
                            type="button"
                            disabled
                            aria-label="Decrease required quantity"
                          >
                            −
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            disabled
                            aria-label="Increase required quantity"
                          >
                            +
                          </button>
                        </div>
                      )}
                      <div className="review-line-price">
                        {pricing ? (
                          <DisplayPrice
                            price={{
                              period: product.price.period,
                              currentCents: pricing.currentCents,
                              originalCents:
                                pricing.compareAtUnitCents === undefined
                                  ? undefined
                                  : pricing.originalCents,
                            }}
                            currency={config.currency}
                            freeLabel={editable ? undefined : "FREE"}
                          />
                        ) : (
                          <span>Price unavailable</span>
                        )}
                      </div>
                      {editable && (
                        <SelectionControl
                          product={product}
                          compact
                          label={label}
                          variantId={variant?.id}
                          quantity={quantity}
                          onAction={(action, button) => {
                            const removes =
                              action.type === "decrement" ||
                              (action.type === "set-selected" &&
                                !action.selected);
                            if (removes && document.activeElement === button)
                              focusedRemoval.current = button;
                            dispatch(action);
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {summary && (
          <div className="pricing-shipping">
            <span className="shipping-icon">
              <img src="/stage-6/shipping.svg" alt="" />
            </span>
            <span>Fast Shipping</span>
            <span className="shipping-price">
              <span
                className="shipping-reference"
                title="Illustrative reference amount"
              >
                <del>$5.99</del>
                <span className="review-price-context">
                  {" "}
                  Illustrative shipping reference amount.
                </span>
              </span>
              <strong>
                {summary.shippingCents === 0
                  ? "FREE"
                  : formatMoney(summary.shippingCents, config.currency)}
              </strong>
            </span>
          </div>
        )}
      </div>
      <div className="review-footer">
        <PricingSummary
          summary={summary}
          currency={config.currency}
          lines={rows}
        />
        <div className="review-actions">
          <button
            type="button"
            className="checkout"
            disabled={!summary}
            aria-describedby={summary ? undefined : "checkout-unavailable"}
            onClick={() =>
              announce(
                "Demo checkout confirmed. No order was placed and no payment was processed.",
              )
            }
          >
            Checkout
          </button>
          {!summary && (
            <p id="checkout-unavailable">
              Checkout is unavailable because the total cannot be calculated.
              Adjust quantities to try again.
            </p>
          )}
          <button
            type="button"
            className="save-configuration"
            onClick={() =>
              announce(
                onSave()
                  ? "Configuration saved on this browser."
                  : "Configuration could not be saved. Your current selections are still available.",
              )
            }
          >
            Save my system for later
          </button>
          <p className="review-feedback" role="status">
            <span key={feedback.revision}>{feedback.message}</span>
          </p>
        </div>
      </div>
    </aside>
  );
}
