import assert from "node:assert/strict";
import { test } from "node:test";
import {
  initializeDraft,
  reduceDraft,
  quantityFor,
  reviewRows,
  selectedProductIds,
  nextQuantity,
} from "../src/features/bundle/bundle-draft.ts";

const product = (id, step, group, extra = {}) => ({
  id,
  step,
  group,
  kind: "hardware",
  ...extra,
});
const camera = product("camera", "cameras", "Cameras", {
  variants: [{ id: "white" }, { id: "black" }],
});
const sensor = product("sensor", "sensors", "Sensors");
const hub = product("hub", "sensors", "Sensors", {
  selectionMode: "required-single",
});
const card = product("microSD", "protection", "Accessories");
const plan = product("plan", "plan", "Plan", {
  kind: "subscription",
  selectionMode: "optional-single",
});
const config = {
  catalog: [camera, sensor, hub, card, plan],
  startingConfiguration: {
    lines: [
      { productId: "camera", variantId: "white", quantity: 1 },
      { productId: "camera", variantId: "black", quantity: 2 },
      { productId: "hub", quantity: 1 },
      { productId: "plan", quantity: 1 },
    ],
    activeVariants: { camera: "black" },
  },
};
const act = (draft, type, productId, extra = {}) =>
  reduceDraft(config.catalog, draft, { type, productId, ...extra });
const qty = (draft, productId, variantId) =>
  quantityFor(draft, { productId, variantId });

for (const item of [sensor, card]) {
  test(`${item.id}: add, change, remove and re-add independently`, () => {
    const seed = structuredClone(config.startingConfiguration);
    let draft = initializeDraft(config);
    for (const [type, value] of [
      ["increment", 1],
      ["increment", 2],
      ["decrement", 1],
      ["decrement", 0],
      ["increment", 1],
    ]) {
      draft = act(draft, type, item.id);
      assert.equal(qty(draft, item.id), value);
      assert.equal(
        reviewRows(draft, config.catalog).some(
          (row) => row.product.id === item.id,
        ),
        value > 0,
      );
    }
    assert.equal(qty(draft, "camera", "white"), 1);
    assert.equal(qty(draft, "camera", "black"), 2);
    assert.equal(draft.activeVariants.camera, "black");
    assert.equal(qty(draft, "hub"), 1);
    assert.deepEqual(config.startingConfiguration, seed);
  });
}

test("rejects every hub mutation and unsupported or malformed direct actions", () => {
  const draft = initializeDraft(config);
  for (const type of [
    "increment",
    "decrement",
    "set-selected",
    "select-variant",
  ]) {
    assert.equal(act(draft, type, "hub", { selected: false }), draft);
    assert.equal(
      act(draft, type, "hub", { selected: true, variantId: "fake" }),
      draft,
    );
  }
  assert.equal(reduceDraft(config.catalog, draft, null), draft);
  assert.equal(act(draft, "replace", "sensor", { quantity: NaN }), draft);
  assert.equal(
    act(draft, "increment", "sensor", { variantId: "white" }),
    draft,
  );
  assert.equal(act(draft, "set-selected", "sensor", { selected: true }), draft);
});

test("plan is binary, idempotent and rejects quantity and malformed actions", () => {
  const seed = initializeDraft(config);
  const removed = act(seed, "set-selected", "plan", { selected: false });
  assert.equal(qty(removed, "plan"), 0);
  assert(
    !reviewRows(removed, config.catalog).some((r) => r.product.id === "plan"),
  );
  assert.equal(
    act(removed, "set-selected", "plan", { selected: false }),
    removed,
  );
  const added = act(removed, "set-selected", "plan", { selected: true });
  assert.equal(qty(added, "plan"), 1);
  assert.equal(act(added, "set-selected", "plan", { selected: true }), added);
  assert.equal(act(added, "increment", "plan"), added);
  assert.equal(act(added, "decrement", "plan"), added);
  assert.equal(
    act(added, "set-selected", "plan", { selected: "false" }),
    added,
  );
  assert.equal(
    act(added, "set-selected", "plan", { selected: false, variantId: "fake" }),
    added,
  );
});

test("approved positive minima jump directly between absence and the minimum", () => {
  const bounded = { ...sensor, quantityLimits: { min: 3, max: 4 } };
  const increment = { type: "increment", productId: sensor.id };
  const decrement = { type: "decrement", productId: sensor.id };
  let draft = initializeDraft(config);
  draft = reduceDraft([bounded], draft, increment);
  assert.equal(qty(draft, sensor.id), 3);
  draft = reduceDraft([bounded], draft, increment);
  assert.equal(qty(draft, sensor.id), 4);
  assert.equal(reduceDraft([bounded], draft, increment), draft);
  draft = reduceDraft([bounded], draft, decrement);
  assert.equal(qty(draft, sensor.id), 3);
  assert.equal(qty(reduceDraft([bounded], draft, decrement), sensor.id), 0);
  assert.equal(nextQuantity(bounded, 0, "decrement"), undefined);
});

test("counts distinct products per step and preserves interleaved updates", () => {
  let draft = initializeDraft(config);
  for (let i = 0; i < 30; i++) {
    draft = act(draft, "increment", "sensor");
    draft = act(draft, "increment", "microSD");
  }
  assert.equal(qty(draft, "sensor"), 30);
  assert.equal(qty(draft, "microSD"), 30);
  const selected = selectedProductIds(draft);
  assert.deepEqual(
    Object.fromEntries(
      ["cameras", "plan", "sensors", "protection"].map((step) => [
        step,
        config.catalog.filter((p) => p.step === step && selected.has(p.id))
          .length,
      ]),
    ),
    { cameras: 1, plan: 1, sensors: 2, protection: 1 },
  );
});
