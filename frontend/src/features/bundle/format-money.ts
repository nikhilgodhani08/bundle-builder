export function formatMoney(cents: number, currency: string) {
  const amount = BigInt(cents);
  const dollars = amount / 100n;
  const remainder = (amount < 0n ? -amount : amount) % 100n;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .formatToParts(amount < 0n && dollars === 0n ? -0 : dollars)
    .map(({ type, value }) =>
      type === "fraction" ? String(remainder).padStart(2, "0") : value,
    )
    .join("");
}
