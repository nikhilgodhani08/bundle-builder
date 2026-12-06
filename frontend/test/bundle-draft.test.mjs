import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  initializeDraft,
  reduceDraft,
  quantityFor,
  activeVariantFor,
  selectedProductIds,
  reviewRows,
  nextQuantity,
} from "../src/features/bundle/bundle-draft.ts";

const config = JSON.parse(
  await readFile(new URL("./fixtures/draft.json", import.meta.url)),
);
const camera = config.catalog[0];
const white = { productId: camera.id, variantId: "white" };
const black = { productId: camera.id, variantId: "black" };
const doorbell = { productId: "doorbell" };
const sensor = { productId: "sensor" };
const update = (draft, type, target) =>
  reduceDraft(config.catalog, draft, { type, ...target });

test("initializes independent camera lines and clones seed with static selections", () => {
  const draft = initializeDraft(config);
  assert.deepEqual(draft, config.startingConfiguration);
  assert.notEqual(draft.lines[0], config.startingConfiguration.lines[0]);
  assert.notEqual(
    draft.activeVariants,
    config.startingConfiguration.activeVariants,
  );
  assert.equal(quantityFor(draft, white), 2);
  assert.equal(quantityFor(draft, black), 1);
  assert.equal(quantityFor(draft, sensor), 2);
});

test("increment, decrement, zero removal and re-add are immutable", () => {
  const before = initializeDraft(config);
  const snapshot = structuredClone(before);
  const added = update(before, "increment", doorbell);
  assert.equal(quantityFor(added, doorbell), 1);
  const more = update(added, "increment", white);
  assert.equal(quantityFor(more, white), 3);
  const less = update(more, "decrement", white);
  assert.equal(quantityFor(less, white), 2);
  const removed = update(less, "decrement", doorbell);
  assert(!removed.lines.some((line) => line.productId === doorbell.productId));
  assert.equal(update(removed, "decrement", doorbell), removed);
  assert.equal(
    quantityFor(update(removed, "increment", doorbell), doorbell),
    1,
  );
  assert.equal(quantityFor(removed, sensor), 2);
  assert.deepEqual(before, snapshot);
  assert.deepEqual(config.startingConfiguration, snapshot);
});

test("active variant switches independently of seeded and edited quantities", () => {
  const before = initializeDraft(config);
  const switched = update(before, "select-variant", black);
  assert.equal(activeVariantFor(switched, camera), "black");
  assert.equal(switched.lines, before.lines);
  const edited = update(switched, "increment", white);
  assert.equal(activeVariantFor(edited, camera), "black");
  assert.equal(quantityFor(edited, white), 3);
  assert.equal(quantityFor(edited, black), 1);
  const grey = update(edited, "select-variant", {
    ...white,
    variantId: "grey",
  });
  assert.equal(
    quantityFor(grey, {
      productId: camera.id,
      variantId: activeVariantFor(grey, camera),
    }),
    0,
  );
});

test("review rows omit zero and invalid references; distinct IDs count products", () => {
  const before = initializeDraft(config);
  assert.equal(selectedProductIds(before).size, 2);
  assert.deepEqual(
    reviewRows(before, config.catalog).map((row) => row.variant?.id),
    ["white", "black", undefined],
  );
  const stress = {
    ...before,
    lines: [
      ...before.lines,
      { ...doorbell, quantity: 0 },
      { ...white, variantId: "unknown", quantity: 1 },
      { productId: "missing", quantity: 1 },
    ],
  };
  assert.equal(reviewRows(stress, config.catalog).length, 3);
  let draft = update(before, "decrement", black);
  assert.equal(quantityFor(draft, white), 2);
  assert(selectedProductIds(draft).has(camera.id));
  draft = update(update(draft, "decrement", white), "decrement", white);
  assert(!selectedProductIds(draft).has(camera.id));
  assert.equal(reviewRows(draft, config.catalog).length, 1);
});

test("ignores unknown actions, products, crossed variants, missing IDs and invalid actions", () => {
  const draft = initializeDraft(config);
  for (const [type, target] of [
    ["replace", white],
    ["increment", { productId: "missing" }],
    ["increment", { ...white, variantId: "other-color" }],
    ["select-variant", { ...black, variantId: "other-color" }],
    ["increment", { productId: camera.id }],
    ["select-variant", doorbell],
    ["increment", { ...doorbell, variantId: "white" }],
    ["select-variant", { ...sensor, variantId: "white" }],
  ])
    assert.equal(update(draft, type, target), draft);
});

test("respects applicable per-line bounds and prevents unsafe quantities", () => {
  const catalog = [{ ...camera, quantityLimits: { min: 2, max: 3 } }];
  const draft = initializeDraft(config);
  const limits = (state, type, target) =>
    reduceDraft(catalog, state, { type, ...target });
  assert.equal(quantityFor(limits(draft, "decrement", white), white), 0);
  const capped = limits(draft, "increment", white);
  assert.equal(quantityFor(capped, white), 3);
  assert.equal(limits(capped, "increment", white), capped);
  const minOne = [{ ...camera, quantityLimits: { min: 1, max: 2 } }];
  const removed = reduceDraft(minOne, draft, {
    type: "decrement",
    ...black,
  });
  assert.equal(quantityFor(removed, black), 0);
  assert.equal(nextQuantity(camera, 1.5, "increment"), undefined);
  assert.equal(nextQuantity(camera, Infinity, "increment"), undefined);
  assert.equal(nextQuantity(camera, -1, "increment"), undefined);
  const unsafe = {
    ...draft,
    lines: [{ ...white, quantity: Number.MAX_SAFE_INTEGER }],
  };
  assert.equal(update(unsafe, "increment", white), unsafe);
});

test("rapid consecutive actions accumulate and preserve unrelated lines", () => {
  let draft = initializeDraft(config);
  for (let i = 0; i < 150; i++) draft = update(draft, "increment", white);
  for (let i = 0; i < 100; i++) draft = update(draft, "decrement", white);
  assert.equal(quantityFor(draft, white), 52);
  assert.equal(quantityFor(draft, black), 1);
  assert.equal(quantityFor(draft, sensor), 2);
});
