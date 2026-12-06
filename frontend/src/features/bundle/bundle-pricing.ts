import type { reviewRows } from "./bundle-draft";

type ReviewRow = ReturnType<typeof reviewRows>[number];

export function priceBasket(rows: ReviewRow[]) {
  let hardware = 0n;
  let monthly = 0n;
  let original = 0n;
  const shipping = 0n;
  const max = BigInt(Number.MAX_SAFE_INTEGER);
  const lines = rows.map((row) => {
    const { currentCents, originalCents, period } = row.product.price;
    const quantity = BigInt(row.quantity);
    const current = BigInt(currentCents) * quantity;
    const compareAt = BigInt(originalCents ?? currentCents) * quantity;

    if (period === "month") monthly += current;
    else hardware += current;
    original += compareAt;

    return {
      ...row,
      pricing:
        current <= max && compareAt <= max
          ? {
              unitCents: currentCents,
              compareAtUnitCents: originalCents,
              currentCents: Number(current),
              originalCents: Number(compareAt),
              savingsCents: Number(compareAt - current),
            }
          : null,
    };
  });

  const dueToday = hardware + monthly + shipping;
  return {
    lines,
    summary:
      original <= max && dueToday <= max
        ? {
            hardwareCents: Number(hardware),
            firstMonthCents: Number(monthly),
            recurringCents: Number(monthly),
            shippingCents: Number(shipping),
            originalTotalCents: Number(original + shipping),
            dueTodayCents: Number(dueToday),
            savingsCents: Number(original - hardware - monthly),
          }
        : null,
  };
}
