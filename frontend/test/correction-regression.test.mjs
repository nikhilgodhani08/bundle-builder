import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getBundleConfig } from "../src/features/bundle/bundle-config.api.ts";
import { isFinancingReference } from "../src/features/bundle/financing-reference.ts";
import { restoreBundle } from "../src/features/bundle/bundle-storage.ts";
import { reviewRows } from "../src/features/bundle/bundle-draft.ts";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/draft.json", import.meta.url), "utf8"),
);
const controller = new AbortController();

test("rejects malformed successful catalog responses and accepts a valid retry", async (t) => {
  const invalid = (mutate) => {
    const config = structuredClone(fixture);
    mutate(config);
    return JSON.stringify(config);
  };
  const payloads = [
    ["invalid JSON", "{"],
    ["null", "null"],
    ["primitive", "12"],
    ["empty object", "{}"],
    ["missing catalog", invalid((config) => delete config.catalog)],
    ["missing price", invalid((config) => delete config.catalog[0].price)],
    [
      "invalid variants",
      invalid((config) => {
        config.catalog[0].variants = [false];
      }),
    ],
    [
      "invalid seed reference",
      invalid((config) => {
        config.startingConfiguration.lines[0].productId = "missing";
      }),
    ],
    [
      "invalid quantity",
      invalid((config) => {
        config.startingConfiguration.lines[0].quantity = 1.5;
      }),
    ],
    [
      "invalid selection mode",
      invalid((config) => {
        config.catalog[0].selectionMode = "unsupported";
      }),
    ],
    [
      "unsafe link",
      invalid((config) => {
        config.catalog[0].learnMoreUrl = "javascript:alert(1)";
      }),
    ],
  ];
  for (const [name, body] of payloads) {
    await t.test(name, async () => {
      const mock = t.mock.method(
        globalThis,
        "fetch",
        async () => new Response(body),
      );
      try {
        await assert.rejects(getBundleConfig(controller.signal));
      } finally {
        mock.mock.restore();
      }
    });
  }
  t.mock.method(globalThis, "fetch", async () => Response.json(fixture));
  assert.deepEqual(await getBundleConfig(controller.signal), fixture);
});

const row = (
  id,
  quantity,
  currentCents,
  originalCents,
  period = "once",
  variantId,
) => ({
  product: { id, price: { currentCents, originalCents, period } },
  quantity,
  variant: variantId && { id: variantId },
});
const reference = () => [
  row("wyze-cam-v4", 1, 2798, 3598, "once", "white"),
  row("wyze-cam-pan-v3", 2, 2399, 2899, "once", "white"),
  row("wyze-sense-motion-sensor", 2, 2999),
  row("wyze-sense-hub", 1, 0, 2992),
  row("wyze-microsd-256gb", 2, 2098),
  row("cam-unlimited", 1, 999, 1299, "month"),
];

test("reference financing ignores row order and checks all priced line inputs", async (t) => {
  assert.equal(isFinancingReference("USD", reference()), true);
  assert.equal(isFinancingReference("USD", reference().reverse()), true);
  assert.equal(isFinancingReference("CAD", reference()), false);
  for (const [name, mutate] of [
    [
      "quantity",
      (rows) => {
        rows[0].quantity = 2;
      },
    ],
    [
      "variant with identical totals",
      (rows) => {
        rows[0].variant.id = "black";
      },
    ],
    [
      "different product with identical totals",
      (rows) => {
        rows[0].product.id = "another-camera";
      },
    ],
    [
      "offsetting currents",
      (rows) => {
        rows[0].product.price.currentCents += 100;
        rows[1].product.price.currentCents -= 50;
      },
    ],
    [
      "offsetting compare-ats",
      (rows) => {
        rows[0].product.price.originalCents += 100;
        rows[1].product.price.originalCents -= 50;
      },
    ],
    ["subscription removed", (rows) => rows.pop()],
    [
      "changed recurring period",
      (rows) => {
        rows[5].product.price.period = "once";
      },
    ],
    [
      "catalog repriced",
      (rows) => {
        rows[0].product.price.currentCents -= 1;
      },
    ],
    [
      "large quantity",
      (rows) => {
        rows[0].quantity = Number.MAX_SAFE_INTEGER;
      },
    ],
    [
      "duplicate row",
      (rows) => {
        rows[1] = rows[0];
      },
    ],
  ]) {
    await t.test(name, () => {
      const rows = reference();
      mutate(rows);
      assert.equal(isFinancingReference("USD", rows), false);
    });
  }
});

test("restoring the original selections keeps financing tied to the current catalog", () => {
  const rows = reference();
  const config = {
    currency: "USD",
    catalog: rows.map(({ product, variant }) => ({
      ...product,
      variants: variant ? [variant] : undefined,
      selectionMode:
        product.id === "cam-unlimited" ? "optional-single" : undefined,
    })),
    startingConfiguration: {
      activeVariants: { "wyze-cam-v4": "white", "wyze-cam-pan-v3": "white" },
      lines: rows.map(({ product, variant, quantity }) => ({
        productId: product.id,
        variantId: variant?.id,
        quantity,
      })),
    },
  };
  const stored = JSON.stringify({
    ...config.startingConfiguration,
    version: 1,
    openStep: "cameras",
  });
  const read = () => ({ getItem: () => stored });
  const { draft } = restoreBundle(config, read);
  assert.equal(
    isFinancingReference(config.currency, reviewRows(draft, config.catalog)),
    true,
  );
  config.catalog[0].price.currentCents += 1;
  assert.equal(
    isFinancingReference(config.currency, reviewRows(draft, config.catalog)),
    false,
  );
});
