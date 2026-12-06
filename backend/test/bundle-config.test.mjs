import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.ts";
import { validateBundleConfig } from "../src/modules/bundle-config/read-bundle-config.ts";

const fixture = JSON.parse(
  await readFile(new URL("./fixtures/catalog.json", import.meta.url), "utf8"),
);
test("accepts the catalog including a free product, variantless lines and separate monthly price", () => {
  validateBundleConfig(fixture);
  assert.equal(fixture.catalog[1].price.currentCents, 0);
  assert.equal(fixture.catalog[2].price.period, "month");
});
test("accepts missing, equal, greater and positive free-product compare-at prices", () => {
  const c = structuredClone(fixture);
  const [hardware, free, plan] = c.catalog;
  delete hardware.price.originalCents;
  free.price.originalCents = 2992;
  plan.price.originalCents = plan.price.currentCents;
  validateBundleConfig(c);
  hardware.price.originalCents = hardware.price.currentCents + 1;
  validateBundleConfig(c);
});

test("rejects a nonnegative compare-at lower than current", () => {
  const c = structuredClone(fixture);
  c.catalog[0].price.originalCents = c.catalog[0].price.currentCents - 1;
  assert.throws(
    () => validateBundleConfig(c),
    /compare-at price below current price/,
  );
});

const invalid = [
  [
    "padded product ID",
    (c) => {
      const id = c.catalog[1].id;
      c.catalog[1].id = " " + id;
      c.startingConfiguration.lines.find(
        (line) => line.productId === id,
      ).productId = " " + id;
    },
  ],
  [
    "padded variant ID",
    (c) => {
      const p = c.catalog[0];
      p.variants[0].id += " ";
      c.startingConfiguration.lines[0].variantId += " ";
      c.startingConfiguration.activeVariants[p.id] += " ";
    },
  ],
  ["missing name", (c) => delete c.catalog[0].name],
  ["missing image", (c) => delete c.catalog[0].image],
  ["invalid step", (c) => (c.catalog[0].step = "unknown")],
  ["invalid category", (c) => (c.catalog[0].group = "unknown")],
  ["duplicate product", (c) => c.catalog.push(c.catalog[0])],
  [
    "duplicate variant",
    (c) => c.catalog[0].variants.push(c.catalog[0].variants[0]),
  ],
  ["missing swatch", (c) => delete c.catalog[0].variants[0].swatch],
  [
    "unknown seed product",
    (c) => (c.startingConfiguration.lines[0].productId = "missing"),
  ],
  [
    "unknown seed variant",
    (c) => (c.startingConfiguration.lines[0].variantId = "missing"),
  ],
  [
    "missing seed variant",
    (c) => delete c.startingConfiguration.lines[0].variantId,
  ],
  [
    "variant on plain product",
    (c) => (c.startingConfiguration.lines[1].variantId = "white"),
  ],
  [
    "duplicate selection",
    (c) => c.startingConfiguration.lines.push(c.startingConfiguration.lines[0]),
  ],
  [
    "bad active product",
    (c) => (c.startingConfiguration.activeVariants.missing = "white"),
  ],
  [
    "bad active variant",
    (c) => (c.startingConfiguration.activeVariants["demo-camera"] = "missing"),
  ],
  [
    "missing active variant",
    (c) => (c.startingConfiguration.activeVariants = {}),
  ],
  [
    "negative quantity",
    (c) => (c.startingConfiguration.lines[0].quantity = -1),
  ],
  ["zero stored line", (c) => (c.startingConfiguration.lines[0].quantity = 0)],
  [
    "fractional quantity",
    (c) => (c.startingConfiguration.lines[0].quantity = 0.5),
  ],
  [
    "unsafe quantity",
    (c) => (c.startingConfiguration.lines[0].quantity = 2 ** 53),
  ],
  [
    "exceeds explicit maximum",
    (c) => (c.catalog[0].quantityLimits = { max: 0 }),
  ],
  ["below explicit minimum", (c) => (c.catalog[0].quantityLimits = { min: 2 })],
  [
    "inverted limits",
    (c) => {
      c.startingConfiguration.lines = [];
      c.catalog[0].quantityLimits = { min: 3, max: 2 };
    },
  ],
  ["negative cents", (c) => (c.catalog[0].price.currentCents = -1)],
  [
    "fractional original cents",
    (c) => (c.catalog[0].price.originalCents = 1.1),
  ],
  ["unsafe cents", (c) => (c.catalog[0].price.currentCents = 2 ** 53)],
  ["unknown period", (c) => (c.catalog[0].price.period = "unknown")],
  ["missing currency", (c) => delete c.currency],
];
for (const [label, mutate] of invalid)
  test(label, () => {
    const sample = structuredClone(fixture);
    mutate(sample);
    assert.throws(() => validateBundleConfig(sample), /Invalid bundle config/);
  });
test("fixture travels unchanged over HTTP; missing, malformed and inconsistent files yield controlled errors", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "catalog-"));
  const path = join(dir, "config.json");
  const server = createApp({ port: 0, bundleConfigPath: path }).listen(
    0,
    "127.0.0.1",
  );
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/api";
  const reversed = structuredClone(fixture);
  reversed.catalog[0].price.originalCents =
    reversed.catalog[0].price.currentCents - 1;
  for (const invalidFile of [null, "{", "{}", JSON.stringify(reversed)]) {
    if (invalidFile !== null) await writeFile(path, invalidFile);
    const response = await fetch(base + "/bundle-config");
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to complete the request",
      },
    });
    assert.deepEqual(await (await fetch(base + "/health")).json(), {
      status: "ok",
    });
  }
  await writeFile(path, JSON.stringify(fixture));
  const response = await fetch(base + "/bundle-config");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), fixture);
  assert.equal((await fetch(base + "/unknown")).status, 404);
});

test("accepts the approved required singleton and a removable subscription seed", () => {
  const c = structuredClone(fixture);
  c.catalog[1].selectionMode = "required-single";
  c.catalog[2].selectionMode = "optional-single";
  validateBundleConfig(c);
  c.startingConfiguration.lines = c.startingConfiguration.lines.filter(
    (line) => line.productId !== c.catalog[2].id,
  );
  validateBundleConfig(c);
});

test("rejects missing required singleton and quantities above one for either mode", () => {
  const c = structuredClone(fixture);
  c.catalog[1].selectionMode = "required-single";
  c.catalog[2].selectionMode = "optional-single";
  for (const product of c.catalog.slice(1)) {
    const bad = structuredClone(c);
    bad.startingConfiguration.lines.find(
      (line) => line.productId === product.id,
    ).quantity = 2;
    assert.throws(() => validateBundleConfig(bad), /single selection quantity/);
  }
  c.startingConfiguration.lines = c.startingConfiguration.lines.filter(
    (line) => line.productId !== c.catalog[1].id,
  );
  assert.throws(() => validateBundleConfig(c), /missing required selection/);
});

test("rejects invalid modes and incompatible variants or bounds", () => {
  for (const [index, fields] of [
    [0, { selectionMode: "optional-single" }],
    [1, { selectionMode: "required-single", quantityLimits: { min: 2 } }],
    [1, { selectionMode: "unknown" }],
  ]) {
    const c = structuredClone(fixture);
    Object.assign(c.catalog[index], fields);
    assert.throws(() => validateBundleConfig(c), /selection mode/);
  }
});
