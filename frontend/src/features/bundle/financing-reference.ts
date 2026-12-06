import type { Product } from "./bundle-config.types.ts";

export interface FinancingLine {
  product: Pick<Product, "id" | "price">;
  variant?: { id: string };
  quantity: number;
}

// These are the prototype reference inputs for the illustrative design badge.
const reference = new Map<
  string,
  readonly [number, number, number | undefined, "once" | "month"]
>([
  [JSON.stringify(["wyze-cam-v4", "white"]), [1, 2798, 3598, "once"]],
  [JSON.stringify(["wyze-cam-pan-v3", "white"]), [2, 2399, 2899, "once"]],
  [
    JSON.stringify(["wyze-sense-motion-sensor", ""]),
    [2, 2999, undefined, "once"],
  ],
  [JSON.stringify(["wyze-sense-hub", ""]), [1, 0, 2992, "once"]],
  [JSON.stringify(["wyze-microsd-256gb", ""]), [2, 2098, undefined, "once"]],
  [JSON.stringify(["cam-unlimited", ""]), [1, 999, 1299, "month"]],
]);

export function isFinancingReference(currency: string, lines: FinancingLine[]) {
  if (currency !== "USD" || lines.length !== reference.size) return false;
  const seen = new Set<string>();
  for (const { product, variant, quantity } of lines) {
    const key = JSON.stringify([product.id, variant?.id ?? ""]);
    const input = reference.get(key);
    const { currentCents, originalCents, period } = product.price;
    if (
      !input ||
      seen.has(key) ||
      quantity !== input[0] ||
      currentCents !== input[1] ||
      originalCents !== input[2] ||
      period !== input[3]
    )
      return false;
    seen.add(key);
  }
  return true;
}
