import test from "node:test";
import assert from "node:assert/strict";
import { priceBasket } from "../src/features/bundle/bundle-pricing.ts";
import { formatMoney } from "../src/features/bundle/format-money.ts";

function line(
  id,
  quantity,
  currentCents,
  originalCents,
  period = "once",
  variant,
) {
  return Object.freeze({
    product: Object.freeze({
      id,
      price: Object.freeze({ currentCents, originalCents, period }),
    }),
    quantity,
    variant,
  });
}

const v4 = (variant) => line("v4", 1, 2798, 3598, "once", variant);
const pan = (quantity) => line("pan", quantity, 2399, 2899, "once", "white");
const sensor = line("sensor", 2, 2999);
const accessory = line("microSD", 2, 2098);
const hub = line("hub", 1, 0, 2992);
const plan = line("plan", 1, 999, 1299, "month");
const initial = Object.freeze([
  v4("white"),
  pan(2),
  sensor,
  hub,
  accessory,
  plan,
]);

for (const [name, rows, values] of [
  ["A initial", initial, [17790, 999, 23881, 18789, 5092]],
  [
    "B changed",
    [v4("black"), pan(3), sensor, hub, accessory, plan],
    [20189, 999, 26780, 21188, 5592],
  ],
  [
    "C no cameras",
    [sensor, hub, accessory, plan],
    [10194, 999, 14485, 11193, 3292],
  ],
  [
    "D no plan",
    initial.filter((row) => row !== plan),
    [17790, 0, 22582, 17790, 4792],
  ],
  ["E required hub only", [hub], [0, 0, 2992, 0, 2992]],
]) {
  test(name, () => {
    const [
      hardwareCents,
      firstMonthCents,
      originalTotalCents,
      dueTodayCents,
      savingsCents,
    ] = values;
    assert.deepEqual(priceBasket(rows).summary, {
      hardwareCents,
      firstMonthCents,
      recurringCents: firstMonthCents,
      shippingCents: 0,
      originalTotalCents,
      dueTodayCents,
      savingsCents,
    });
  });
}

test("independent variants extend comparable unit prices and keep frozen input unchanged", () => {
  const rows = Object.freeze([
    v4("white"),
    line("v4", 2, 2798, 3598, "once", "black"),
    sensor,
  ]);
  const { lines, summary } = priceBasket(rows);
  assert.deepEqual(
    lines.map(({ variant, pricing }) => [
      variant,
      pricing.currentCents,
      pricing.originalCents,
      pricing.savingsCents,
    ]),
    [
      ["white", 2798, 3598, 800],
      ["black", 5596, 7196, 1600],
      [undefined, 5998, 5998, 0],
    ],
  );
  assert.equal(lines[1].pricing.unitCents, 2798);
  assert.equal(lines[1].pricing.compareAtUnitCents, 3598);
  assert.equal(summary.dueTodayCents, 14392);
  assert.equal(rows[1].quantity, 2);
});

test("empty basket and lossless plan removal and re-addition", () => {
  const empty = priceBasket([]).summary;
  assert.equal(empty.dueTodayCents, 0);
  assert.equal(empty.savingsCents, 0);
  assert.equal(empty.recurringCents, 0);
  assert.equal(priceBasket([plan]).summary.dueTodayCents, 999);
  assert.deepEqual(priceBasket([]).summary, empty);
  assert.equal(priceBasket([plan]).summary.recurringCents, 999);
});

test("quantity and compare-at overflow isolate the affected row", () => {
  const max = Number.MAX_SAFE_INTEGER;
  const { lines, summary } = priceBasket([line("large", max, 1, 2), hub]);
  assert.equal(lines[0].pricing, null);
  assert.equal(lines[1].pricing.currentCents, 0);
  assert.equal(summary, null);
});

test("aggregate overflow preserves individually representable lines", () => {
  const max = Number.MAX_SAFE_INTEGER;
  const { lines, summary } = priceBasket([line("large", max, 1), plan]);
  assert.equal(lines[0].pricing.currentCents, max);
  assert.equal(lines[1].pricing.currentCents, 999);
  assert.equal(summary, null);
  assert.equal(priceBasket([line("large", max, 1)]).summary.dueTodayCents, max);
});

test("currency formatting preserves cents at the safe-integer boundary", () => {
  assert.equal(
    formatMoney(Number.MAX_SAFE_INTEGER, "USD"),
    "$90,071,992,547,409.91",
  );
  assert.equal(formatMoney(0, "USD"), "$0.00");
});
