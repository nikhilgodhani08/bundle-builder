import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { validateBundleConfig } from "../src/modules/bundle-config/read-bundle-config.ts";

const catalog = JSON.parse(
  await readFile(
    new URL("../data/bundle-config.json", import.meta.url),
    "utf8",
  ),
);
const hub = "wyze-sense-hub";
const plan = "cam-unlimited";

function assertShippedPolicies(config) {
  validateBundleConfig(config);
  for (const [id, mode] of [
    [hub, "required-single"],
    [plan, "optional-single"],
  ]) {
    assert.equal(
      config.catalog.find((product) => product.id === id)?.selectionMode,
      mode,
      `${id} selection mode`,
    );
  }
  const hubLines = config.startingConfiguration.lines.filter(
    (line) => line.productId === hub,
  );
  assert.deepEqual(hubLines, [{ productId: hub, quantity: 1 }]);
}

test("shipped catalog protects the fixed hub and binary plan", () => {
  assertShippedPolicies(catalog);
  const oversized = structuredClone(catalog);
  const lines = oversized.startingConfiguration.lines;
  const index = lines.findIndex((line) => line.productId === plan);
  if (index < 0) lines.push({ productId: plan, quantity: 2 });
  else lines[index].quantity = 2;
  assert.throws(
    () => validateBundleConfig(oversized),
    /single selection quantity/,
  );
});

for (const id of [hub, plan]) {
  test(`catalog-specific check rejects omitted ${id} policy`, () => {
    const missing = structuredClone(catalog);
    delete missing.catalog.find((product) => product.id === id).selectionMode;
    assert.throws(
      () => assertShippedPolicies(missing),
      new RegExp(id + " selection mode"),
    );
  });
}
