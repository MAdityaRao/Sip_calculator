const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const compactNumberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 1,
});

export function formatINR(value: number): string {
  if (Math.abs(value) >= 10_000_000) {
    const sign = value < 0 ? "-" : "";
    return `${sign}₹${compactNumberFormatter.format(Math.abs(value) / 10_000_000)}Cr`;
  }

  return inrFormatter.format(value);
}

export function formatCompactINR(value: number): string {
  const absoluteValue = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (absoluteValue >= 10_000_000) {
    return `${sign}₹${compactNumberFormatter.format(absoluteValue / 10_000_000)}Cr`;
  }
  if (absoluteValue >= 100_000) {
    return `${sign}₹${compactNumberFormatter.format(absoluteValue / 100_000)}L`;
  }
  if (absoluteValue >= 1_000) {
    return `${sign}₹${compactNumberFormatter.format(absoluteValue / 1_000)}k`;
  }

  return inrFormatter.format(value);
}
