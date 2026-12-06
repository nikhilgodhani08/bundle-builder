import { useId } from "react";
import type { Product } from "./bundle-config.types";
import { nextQuantity } from "./bundle-draft";

interface Props {
  product: Product;
  label: string;
  quantity: number;
  onChange: (
    action: "increment" | "decrement",
    button: HTMLButtonElement,
  ) => void;
}

export function QuantityStepper({ product, label, quantity, onChange }: Props) {
  const quantityId = useId();
  const binary = product.selectionMode === "optional-single";
  const decrease = binary
    ? quantity === 1
      ? 0
      : undefined
    : nextQuantity(product, quantity, "decrement");
  const increase = binary
    ? quantity === 0
      ? 1
      : undefined
    : nextQuantity(product, quantity, "increment");
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${label}`}>
      <button
        type="button"
        aria-describedby={quantityId}
        disabled={decrease === undefined}
        aria-label={
          decrease === 0 && (binary || quantity > 1)
            ? `Remove ${label}`
            : `Decrease quantity of ${label}`
        }
        onClick={(event) => onChange("decrement", event.currentTarget)}
      >
        −
      </button>
      <span id={quantityId} aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        aria-describedby={quantityId}
        disabled={increase === undefined}
        aria-label={
          quantity === 0 && increase !== undefined && increase > 1
            ? `Add ${increase} of ${label}`
            : `Increase quantity of ${label}`
        }
        onClick={(event) => onChange("increment", event.currentTarget)}
      >
        +
      </button>
    </div>
  );
}
