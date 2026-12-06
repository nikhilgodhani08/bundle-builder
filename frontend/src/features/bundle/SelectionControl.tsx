import type { Product } from "./bundle-config.types";
import type { DraftAction } from "./bundle-draft";
import { QuantityStepper } from "./QuantityStepper";

interface Props {
  product: Product;
  variantId?: string;
  label: string;
  quantity: number;
  compact?: boolean;
  onAction: (action: DraftAction, button: HTMLButtonElement) => void;
}

export function SelectionControl({
  product,
  variantId,
  label,
  quantity,
  compact = false,
  onAction,
}: Props) {
  if (product.selectionMode === "required-single") {
    return <span className="static-selection">Required · Qty {quantity}</span>;
  }
  if (product.selectionMode === "optional-single" && !compact) {
    const selected = quantity === 1;
    return (
      <button
        type="button"
        className="selection-toggle"
        aria-label={`${selected ? "Remove" : "Select"} ${label}`}
        onClick={(event) =>
          onAction(
            {
              type: "set-selected",
              productId: product.id,
              selected: !selected,
            },
            event.currentTarget,
          )
        }
      >
        {selected ? "Remove" : "Select"}
        {!compact && ` ${label}`}
      </button>
    );
  }
  return (
    <QuantityStepper
      product={product}
      label={label}
      quantity={quantity}
      onChange={(type, button) =>
        onAction(
          product.selectionMode === "optional-single"
            ? {
                type: "set-selected",
                productId: product.id,
                selected: type === "increment",
              }
            : { type, productId: product.id, variantId },
          button,
        )
      }
    />
  );
}
