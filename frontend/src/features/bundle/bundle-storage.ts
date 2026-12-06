import type { BundleConfig } from "./bundle-config.types";
import { initializeDraft, type Draft } from "./bundle-draft.ts";
import { initialStep, steps, type StepId } from "./bundle-steps.ts";

export const SNAPSHOT_KEY = "bundle-builder.configuration";
const VERSION = 1;

type StorageAccess = () => Pick<Storage, "getItem" | "setItem">;
type Line = Draft["lines"][number];
type BundleStart = {
  draft: Draft;
  openStep: StepId | null;
  notice?: string;
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function reconcile(
  config: BundleConfig,
  savedLines: unknown[],
  savedVariants: Record<string, unknown>,
  savedStep: unknown,
): BundleStart {
  const products = new Map(
    config.catalog.map((product) => [product.id, product]),
  );
  const candidates = new Map<string, Line | null>();
  let droppedSelection = false;
  let restoredRequired = false;
  let resetVariant = false;

  for (const entry of savedLines) {
    const product =
      record(entry) && typeof entry.productId === "string"
        ? products.get(entry.productId)
        : undefined;
    if (!record(entry) || !product) {
      droppedSelection = true;
      continue;
    }
    const { variantId, quantity } = entry;
    const variant = product.variants?.find(({ id }) => id === variantId);
    if (product.variants ? !variant : variantId !== undefined) {
      droppedSelection = true;
      continue;
    }
    const key = JSON.stringify([product.id, variant?.id]);
    if (
      candidates.has(key) ||
      typeof quantity !== "number" ||
      !Number.isSafeInteger(quantity) ||
      quantity < Math.max(1, product.quantityLimits?.min ?? 1) ||
      quantity > (product.quantityLimits?.max ?? Number.MAX_SAFE_INTEGER) ||
      (product.selectionMode !== undefined && quantity !== 1)
    ) {
      candidates.set(key, null);
      droppedSelection = true;
      continue;
    }
    candidates.set(key, {
      productId: product.id,
      variantId: variant?.id,
      quantity,
    });
  }

  const lines = [...candidates.values()].filter((line) => line !== null);
  const selected = new Set(lines.map(({ productId }) => productId));
  for (const product of config.catalog) {
    if (
      product.selectionMode === "required-single" &&
      !selected.has(product.id)
    ) {
      lines.push({ productId: product.id, quantity: 1 });
      restoredRequired = true;
    }
  }

  const defaults = config.startingConfiguration.activeVariants;
  const activeVariants = Object.fromEntries(
    Object.entries(defaults).map(([id, fallback]) => {
      const choice = Object.hasOwn(savedVariants, id)
        ? savedVariants[id]
        : undefined;
      const variant = products
        .get(id)
        ?.variants?.find(({ id: variantId }) => variantId === choice);
      if (!variant) resetVariant = true;
      return [id, variant?.id ?? fallback];
    }),
  );
  if (Object.keys(savedVariants).some((id) => !Object.hasOwn(defaults, id)))
    resetVariant = true;

  const step = steps.find(([id]) => id === savedStep);
  const changes = [
    droppedSelection &&
      "Some saved selections were removed because they are invalid or unavailable.",
    restoredRequired && "Required items were restored.",
    resetVariant && "Unavailable color choices were reset to their defaults.",
    savedStep !== null &&
      !step &&
      "The saved step was unavailable, so Cameras is open.",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    draft: { lines, activeVariants },
    openStep: savedStep === null ? null : (step?.[0] ?? initialStep),
    notice: changes
      ? "Saved configuration restored with updates. " + changes
      : "Saved configuration restored.",
  };
}

export function restoreBundle(
  config: BundleConfig,
  storage: StorageAccess,
): BundleStart {
  const fallback = (notice?: string): BundleStart => ({
    draft: initializeDraft(config),
    openStep: initialStep,
    notice,
  });

  let raw: string | null;
  try {
    raw = storage().getItem(SNAPSHOT_KEY);
  } catch {
    return fallback(
      "Saved configuration could not be read. The starting configuration is shown.",
    );
  }
  if (raw === null) return fallback();

  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return fallback(
      "Saved configuration could not be read. The starting configuration is shown.",
    );
  }
  if (
    !record(saved) ||
    saved.version !== VERSION ||
    !Array.isArray(saved.lines) ||
    !record(saved.activeVariants) ||
    !Object.hasOwn(saved, "openStep")
  ) {
    return fallback(
      "Saved configuration is incompatible. The starting configuration is shown.",
    );
  }
  return reconcile(config, saved.lines, saved.activeVariants, saved.openStep);
}

export function saveBundle(
  draft: Draft,
  openStep: StepId | null,
  storage: StorageAccess,
): boolean {
  try {
    const saved = JSON.stringify({
      version: VERSION,
      lines: draft.lines.map(({ productId, variantId, quantity }) => ({
        productId,
        variantId,
        quantity,
      })),
      activeVariants: draft.activeVariants,
      openStep,
    });
    storage().setItem(SNAPSHOT_KEY, saved);
    return true;
  } catch {
    return false;
  }
}
