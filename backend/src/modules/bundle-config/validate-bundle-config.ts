import type { BundleConfig, Product } from "./bundle-config.types.ts";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function identifier(value: unknown): value is string {
  return text(value) && value === value.trim();
}
function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function requireField(condition: unknown, field: string): asserts condition {
  if (!condition) throw new Error(`Invalid bundle config: ${field}`);
}
function validateProduct(p: unknown): asserts p is Product {
  requireField(record(p), "product");
  requireField(identifier(p.id), "product ID");
  for (const field of ["name", "description", "image"])
    requireField(text(p[field]), field);
  requireField(p.badge === undefined || text(p.badge), "badge");
  if (p.learnMoreUrl !== undefined) {
    const url = text(p.learnMoreUrl) ? URL.parse(p.learnMoreUrl) : null;
    requireField(
      url?.protocol === "https:" && !url.username && !url.password,
      "learnMoreUrl",
    );
  }
  requireField(
    ["cameras", "plan", "sensors", "protection"].some((s) => s === p.step),
    "step",
  );
  requireField(
    ["Cameras", "Sensors", "Accessories", "Plan"].some((s) => s === p.group),
    "group",
  );
  requireField(p.kind === "hardware" || p.kind === "subscription", "kind");
  const price = p.price;
  requireField(
    record(price) &&
      count(price.currentCents) &&
      (price.originalCents === undefined || count(price.originalCents)) &&
      (price.period === "once" || price.period === "month"),
    "price",
  );
  requireField(
    price.originalCents === undefined ||
      price.originalCents >= price.currentCents,
    "compare-at price below current price",
  );
  if (p.variants !== undefined) {
    requireField(
      Array.isArray(p.variants) && p.variants.length > 0,
      "variants",
    );
    const ids = new Set<string>();
    for (const v of p.variants as unknown[]) {
      requireField(
        record(v) &&
          identifier(v.id) &&
          text(v.label) &&
          text(v.swatch) &&
          !ids.has(v.id),
        "variant",
      );
      ids.add(v.id);
    }
  }
  requireField(
    p.selectionMode === undefined ||
      ((p.selectionMode === "required-single" ||
        p.selectionMode === "optional-single") &&
        p.variants === undefined &&
        p.quantityLimits === undefined),
    "selection mode requires a variantless product without quantity limits",
  );
  const limits = p.quantityLimits;
  if (limits !== undefined) {
    requireField(record(limits), "quantityLimits");
    const { min = 0, max = Number.MAX_SAFE_INTEGER } = limits;
    requireField(
      count(min) && count(max) && min <= max,
      "quantityLimits bounds",
    );
  }
}

export function validateBundleConfig(
  input: unknown,
): asserts input is BundleConfig {
  requireField(
    record(input) &&
      typeof input.currency === "string" &&
      /^[A-Z]{3}$/.test(input.currency),
    "currency",
  );
  requireField(Array.isArray(input.catalog), "catalog");
  const products = new Map<string, Product>();
  for (const product of input.catalog as unknown[]) {
    validateProduct(product);
    requireField(!products.has(product.id), "duplicate product ID");
    products.set(product.id, product);
  }
  const seed = input.startingConfiguration;
  requireField(
    record(seed) && Array.isArray(seed.lines) && record(seed.activeVariants),
    "startingConfiguration",
  );
  for (const [id, variant] of Object.entries(seed.activeVariants)) {
    requireField(
      products.get(id)?.variants?.some((v) => v.id === variant),
      "active variant reference",
    );
  }
  for (const product of products.values()) {
    if (product.variants)
      requireField(
        Object.hasOwn(seed.activeVariants, product.id),
        "missing active variant",
      );
  }
  const seen = new Set<string>();
  const required = new Set(
    [...products.values()]
      .filter((p) => p.selectionMode === "required-single")
      .map((p) => p.id),
  );
  for (const line of seed.lines as unknown[]) {
    requireField(
      record(line) &&
        text(line.productId) &&
        count(line.quantity) &&
        line.quantity > 0,
      "seed line",
    );
    const product = products.get(line.productId);
    requireField(product, "seed product reference");
    requireField(
      product.variants
        ? product.variants.some((v) => v.id === line.variantId)
        : line.variantId === undefined,
      "seed variant reference",
    );
    const key = JSON.stringify([line.productId, line.variantId]);
    requireField(!seen.has(key), "duplicate seed line");
    seen.add(key);
    if (product.selectionMode) {
      requireField(line.quantity === 1, "single selection quantity");
      required.delete(product.id);
    }
    requireField(
      line.quantity >= (product.quantityLimits?.min ?? 0) &&
        line.quantity <=
          (product.quantityLimits?.max ?? Number.MAX_SAFE_INTEGER),
      "seed quantity bounds",
    );
  }
  requireField(required.size === 0, "missing required selection");
}
