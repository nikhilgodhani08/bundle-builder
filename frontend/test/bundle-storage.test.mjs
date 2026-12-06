import assert from "node:assert/strict";
import { test } from "node:test";
import {
  restoreBundle,
  saveBundle,
  SNAPSHOT_KEY,
} from "../src/features/bundle/bundle-storage.ts";
import {
  initializeDraft,
  reduceDraft,
  reviewRows,
} from "../src/features/bundle/bundle-draft.ts";
import { priceBasket } from "../src/features/bundle/bundle-pricing.ts";

const row = (productId, quantity, variantId) => ({
  productId,
  quantity,
  ...(variantId ? { variantId } : {}),
});
const camera = row("camera", 2, "white");
const battery = row("battery", 1, "blue");
const hub = row("hub", 1);
const plan = row("plan", 1);
const sensor = row("sensor", 2);
const config = {
  currency: "USD",
  catalog: [
    {
      id: "camera",
      variants: [{ id: "white" }, { id: "black" }],
      price: { currentCents: 2000, originalCents: 2500, period: "once" },
    },
    {
      id: "battery",
      variants: [{ id: "blue" }],
      price: { currentCents: 1000, period: "once" },
    },
    {
      id: "hub",
      selectionMode: "required-single",
      price: { currentCents: 0, originalCents: 2992, period: "once" },
    },
    {
      id: "plan",
      selectionMode: "optional-single",
      price: { currentCents: 999, originalCents: 1299, period: "month" },
    },
    {
      id: "sensor",
      quantityLimits: { min: 2, max: 4 },
      price: { currentCents: 500, period: "once" },
    },
  ],
  startingConfiguration: {
    lines: [camera, battery, hub, plan, sensor],
    activeVariants: { camera: "white", battery: "blue" },
  },
};
const defaults = config.startingConfiguration.activeVariants;
const snapshot = (lines, activeVariants = defaults, openStep = "sensors") => ({
  version: 1,
  lines,
  activeVariants,
  openStep,
});
const from = (value, withConfig = config) =>
  restoreBundle(withConfig, () => ({ getItem: () => JSON.stringify(value) }));
const encode = (value) => JSON.parse(JSON.stringify(value));

function memory(initial = null) {
  let raw = initial;
  let writes = 0;
  return {
    storage: () => ({
      getItem(key) {
        assert.equal(key, SNAPSHOT_KEY);
        return raw;
      },
      setItem(key, value) {
        assert.equal(key, SNAPSHOT_KEY);
        raw = value;
        writes++;
      },
    }),
    inspect: () => ({ raw, writes }),
  };
}

test("saves one versioned JSON snapshot with authored selection and view fields only", () => {
  const data = structuredClone(config);
  const draft = initializeDraft(data);
  draft.lines.push({ ...row("camera", 1, "black"), currentCents: 1 });
  draft.activeVariants.camera = "black";
  draft.dueTodayCents = 1;
  const before = structuredClone(draft);
  const store = memory();
  assert(saveBundle(draft, "protection", store.storage));
  assert.deepEqual(
    JSON.parse(store.inspect().raw),
    snapshot(
      [...data.startingConfiguration.lines, row("camera", 1, "black")],
      { ...defaults, camera: "black" },
      "protection",
    ),
  );
  assert.deepEqual(draft, before);
  assert.deepEqual(data, config);
  const restored = restoreBundle(data, store.storage);
  assert.deepEqual(encode(restored.draft.lines), [
    ...data.startingConfiguration.lines,
    row("camera", 1, "black"),
  ]);
  assert.equal(restored.draft.activeVariants.camera, "black");
  assert.equal(restored.openStep, "protection");
  assert.equal(store.inspect().writes, 1);
});

test("restores a last explicit save after in-memory edits and replaces it only on explicit save", () => {
  const store = memory();
  const draft = initializeDraft(config);
  assert(saveBundle(draft, "cameras", store.storage));
  const edited = reduceDraft(config.catalog, draft, {
    type: "increment",
    productId: "camera",
    variantId: "white",
  });
  assert.equal(restoreBundle(config, store.storage).draft.lines[0].quantity, 2);
  assert(saveBundle(edited, "plan", store.storage));
  const restored = restoreBundle(config, store.storage);
  assert.equal(restored.draft.lines[0].quantity, 3);
  assert.equal(restored.openStep, "plan");
  assert.equal(store.inspect().writes, 2);
});

test("preserves a hub-only selection, an unselected plan and the all-collapsed state", () => {
  const store = memory();
  assert(
    saveBundle({ lines: [hub], activeVariants: defaults }, null, store.storage),
  );
  const restored = restoreBundle(config, store.storage);
  assert.deepEqual(encode(restored.draft.lines), [hub]);
  assert.equal(restored.openStep, null);
  assert.match(restored.notice, /restored/);
  const totals = priceBasket(
    reviewRows(restored.draft, config.catalog),
  ).summary;
  assert.deepEqual(
    [totals.dueTodayCents, totals.savingsCents, totals.recurringCents],
    [0, 2992, 0],
  );
});

test("a compatible empty line array restores required items only", () => {
  const restored = from(snapshot([]));
  assert.deepEqual(encode(restored.draft.lines), [hub]);
  assert.match(restored.notice, /updates/);
});

test("preserves selected binary plan and variantless sensor lines", () => {
  const restored = from(snapshot([plan, sensor, hub]));
  assert.deepEqual(encode(restored.draft.lines), [plan, sensor, hub]);
  assert.equal(restored.openStep, "sensors");
  assert.equal(restored.notice, "Saved configuration restored.");
});

for (const [label, raw, notice] of [
  ["missing", null, undefined],
  ["malformed", "{", /could not be read/],
  ["wrong root", "[]", /incompatible/],
  [
    "wrong version",
    JSON.stringify({ ...snapshot([]), version: 2 }),
    /incompatible/,
  ],
  [
    "missing lines",
    JSON.stringify({ ...snapshot([]), lines: undefined }),
    /incompatible/,
  ],
  [
    "invalid active variant map",
    JSON.stringify({ ...snapshot([]), activeVariants: [] }),
    /incompatible/,
  ],
  [
    "missing open step",
    JSON.stringify({ ...snapshot([]), openStep: undefined }),
    /incompatible/,
  ],
]) {
  test(
    "uses an independent seed for " + label + " storage without writing",
    () => {
      const store = memory(raw);
      const restored = restoreBundle(config, store.storage);
      assert.deepEqual(restored.draft, initializeDraft(config));
      assert.notEqual(restored.draft.lines, config.startingConfiguration.lines);
      assert.equal(restored.openStep, "cameras");
      if (notice) assert.match(restored.notice, notice);
      else assert.equal(restored.notice, undefined);
      assert.deepEqual(store.inspect(), { raw, writes: 0 });
    },
  );
}

test("discards unknown, ambiguous and invalid lines, repairs required items and invalid view fields", () => {
  const lines = [
    camera,
    row("camera", 1, "black"),
    row("camera", 3, "black"),
    row("camera", 1, "blue"),
    row("battery", 1, "unknown"),
    row("camera", 1),
    row("removed", 2),
    row("sensor", 3, "white"),
    row("plan", 2),
    row("hub", 2),
  ];
  const restored = from(
    snapshot(
      lines,
      { camera: "black", battery: "white", removed: "x" },
      "obsolete",
    ),
  );
  assert.deepEqual(encode(restored.draft.lines), [camera, hub]);
  assert.deepEqual(restored.draft.activeVariants, {
    camera: "black",
    battery: "blue",
  });
  assert.equal(restored.openStep, "cameras");
  assert.match(restored.notice, /updates/);
});

for (const quantity of [-1, 0, 1, 1.5, 5, 2 ** 53, "3"]) {
  test(
    "drops invalid sensor quantity " +
      JSON.stringify(quantity) +
      " without clamping",
    () => {
      const restored = from(snapshot([hub, row("sensor", quantity)]));
      assert.deepEqual(encode(restored.draft.lines), [hub]);
      assert.match(restored.notice, /updates/);
    },
  );
}

test("reconciles a removed product and a required duplicate against the current catalog", () => {
  const current = structuredClone(config);
  current.catalog = current.catalog.filter((p) => p.id !== "sensor");
  current.startingConfiguration.lines =
    current.startingConfiguration.lines.filter((p) => p.productId !== "sensor");
  const restored = from(snapshot([sensor, hub, hub, camera]), current);
  assert.deepEqual(encode(restored.draft.lines), [camera, hub]);
});

test("read failure or unavailable storage falls back to a usable seed", () => {
  const fail = () => {
    throw new Error("blocked");
  };
  for (const access of [fail, () => ({ getItem: fail })]) {
    const restored = restoreBundle(config, access);
    assert.deepEqual(restored.draft, initializeDraft(config));
    assert.match(restored.notice, /could not be read/);
  }
});

test("access, write, quota and JSON serialization failures preserve draft and the prior snapshot", () => {
  const store = memory(JSON.stringify(snapshot([hub])));
  const draft = initializeDraft(config);
  const before = structuredClone(draft);
  for (const access of [
    () => {
      throw new Error("blocked");
    },
    () => ({
      setItem() {
        throw new Error("write failed");
      },
    }),
    () => ({
      setItem() {
        throw new DOMException("Full", "QuotaExceededError");
      },
    }),
  ]) {
    assert.equal(saveBundle(draft, null, access), false);
    assert.deepEqual(draft, before);
  }
  const unserializable = { ...draft, lines: [row("hub", 1n)] };
  assert.equal(saveBundle(unserializable, null, store.storage), false);
  assert.equal(store.inspect().writes, 0);
  assert.deepEqual(JSON.parse(store.inspect().raw), snapshot([hub]));
});

test("uses current catalog pricing and ignores stored unit and basket values", () => {
  const current = structuredClone(config);
  current.catalog[0].price = {
    currentCents: 3000,
    originalCents: 3600,
    period: "once",
  };
  current.catalog[3].price = {
    currentCents: 1200,
    originalCents: 1500,
    period: "month",
  };
  const stored = {
    ...snapshot([{ ...camera, currentCents: 1 }, plan, hub]),
    dueTodayCents: 1,
    savingsCents: 1,
  };
  const restored = from(stored, current);
  const totals = priceBasket(
    reviewRows(restored.draft, current.catalog),
  ).summary;
  assert.deepEqual(encode(restored.draft.lines), [camera, plan, hub]);
  assert.deepEqual(
    [totals.dueTodayCents, totals.savingsCents, totals.recurringCents],
    [7200, 4492, 1200],
  );
});

test("retains a large valid saved quantity with an unavailable total and supports recovery", () => {
  const current = structuredClone(config);
  current.catalog[0].price = {
    currentCents: Math.floor(Number.MAX_SAFE_INTEGER / 2) + 1,
    period: "once",
  };
  const restored = from(snapshot([camera, hub]), current);
  assert.equal(restored.draft.lines[0].quantity, 2);
  assert.equal(
    priceBasket(reviewRows(restored.draft, current.catalog)).summary,
    null,
  );
  const edited = reduceDraft(current.catalog, restored.draft, {
    type: "decrement",
    productId: "camera",
    variantId: "white",
  });
  assert.equal(
    priceBasket(reviewRows(edited, current.catalog)).summary.dueTodayCents,
    current.catalog[0].price.currentCents,
  );
});

test("a view-only reset preserves every saved selection and reports only the saved step", () => {
  const restored = from(
    snapshot(config.startingConfiguration.lines, defaults, "obsolete"),
  );
  assert.deepEqual(
    encode(restored.draft.lines),
    config.startingConfiguration.lines,
  );
  assert.equal(restored.openStep, "cameras");
  assert.match(restored.notice, /saved step was unavailable/);
  assert.doesNotMatch(restored.notice, /removed|required items|color choices/i);
});

test("a stale active color reports a color reset without claiming selection loss", () => {
  const restored = from(
    snapshot(
      config.startingConfiguration.lines,
      { ...defaults, camera: "blue" },
      "plan",
    ),
  );
  assert.deepEqual(
    encode(restored.draft.lines),
    config.startingConfiguration.lines,
  );
  assert.equal(restored.draft.activeVariants.camera, "white");
  assert.equal(restored.openStep, "plan");
  assert.match(restored.notice, /color choices were reset/);
  assert.doesNotMatch(restored.notice, /removed|required items|saved step/i);
});

test("a dropped obsolete selection and a recovered required item are reported independently", () => {
  const removed = from(snapshot([hub, row("obsolete", 2)]));
  const recovered = from(snapshot([]));
  assert.match(removed.notice, /selections were removed/);
  assert.doesNotMatch(removed.notice, /required items were restored/i);
  assert.match(recovered.notice, /required items were restored/i);
  assert.doesNotMatch(recovered.notice, /selections were removed/i);
});
