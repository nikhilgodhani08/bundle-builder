import type { BundleConfig, Product } from "./bundle-config.types";

export type Draft = BundleConfig["startingConfiguration"];
export type Selection = Pick<Draft["lines"][number], "productId" | "variantId">;
export type DraftAction =
  | ({ type: "increment" | "decrement" } & Selection)
  | { type: "select-variant"; productId: string; variantId: string }
  | { type: "set-selected"; productId: string; selected: boolean };

export function initializeDraft(config: BundleConfig): Draft {
  return {
    lines: config.startingConfiguration.lines
      .filter(({ quantity }) => quantity > 0)
      .map((line) => ({ ...line })),
    activeVariants: { ...config.startingConfiguration.activeVariants },
  };
}

function matches(line: Selection, target: Selection) {
  return (
    line.productId === target.productId && line.variantId === target.variantId
  );
}

export function quantityFor(draft: Draft, target: Selection) {
  return draft.lines.find((line) => matches(line, target))?.quantity ?? 0;
}

export function selectedProductIds(draft: Draft) {
  return new Set(
    draft.lines
      .filter((line) => line.quantity > 0)
      .map((line) => line.productId),
  );
}

export function activeVariantFor(draft: Draft, product: Product) {
  return product.variants ? draft.activeVariants[product.id] : undefined;
}

export function reviewRows(draft: Draft, catalog: Product[]) {
  const products = new Map(catalog.map((product) => [product.id, product]));
  return draft.lines.flatMap((line) => {
    const product = products.get(line.productId);
    if (!product || line.quantity <= 0) return [];
    const variant = product.variants?.find(({ id }) => id === line.variantId);
    if (product.variants ? !variant : line.variantId !== undefined) return [];
    return [{ product, variant, quantity: line.quantity }];
  });
}

export function nextQuantity(
  product: Product,
  current: number,
  direction: "increment" | "decrement",
) {
  if (product.selectionMode || !Number.isSafeInteger(current) || current < 0)
    return undefined;
  const minimum = Math.max(1, product.quantityLimits?.min ?? 0);
  const next =
    direction === "increment"
      ? current === 0
        ? minimum
        : current + 1
      : current === minimum
        ? 0
        : current - 1;
  if (
    !Number.isSafeInteger(next) ||
    next < 0 ||
    (next > 0 &&
      (next < minimum ||
        next > (product.quantityLimits?.max ?? Number.MAX_SAFE_INTEGER)))
  )
    return undefined;
  return next;
}

export function reduceDraft(
  catalog: Product[],
  draft: Draft,
  action: DraftAction,
): Draft {
  if (!action || typeof action !== "object") return draft;
  const product = catalog.find((item) => item.id === action.productId);
  if (!product || product.selectionMode === "required-single") return draft;
  const variantId = "variantId" in action ? action.variantId : undefined;
  const ownsVariant = product.variants
    ? product.variants.some(({ id }) => id === variantId)
    : variantId === undefined;
  if (!ownsVariant) return draft;

  if (action.type === "select-variant") {
    if (
      !product.variants ||
      draft.activeVariants[product.id] === action.variantId
    )
      return draft;
    return {
      ...draft,
      activeVariants: {
        ...draft.activeVariants,
        [product.id]: action.variantId,
      },
    };
  }

  const target = { productId: product.id, variantId };
  const index = draft.lines.findIndex((line) => matches(line, target));
  const current = draft.lines[index]?.quantity ?? 0;
  let quantity: number | undefined;
  if (
    action.type === "set-selected" &&
    product.selectionMode === "optional-single" &&
    typeof action.selected === "boolean"
  ) {
    quantity = action.selected ? 1 : 0;
  } else if (action.type === "increment" || action.type === "decrement") {
    quantity = nextQuantity(product, current, action.type);
  }
  if (quantity === undefined || current === quantity) return draft;

  const line = { ...target, quantity };
  const lines =
    quantity === 0
      ? draft.lines.filter((_, i) => i !== index)
      : index === -1
        ? [...draft.lines, line]
        : draft.lines.map((item, i) => (i === index ? line : item));
  return { ...draft, lines };
}
