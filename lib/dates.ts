export function subtractUtcMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export function calculateNavAgeDays(date: string | null) {
  if (!date) return null;
  const timestamp = new Date(`${date}T00:00:00Z`).getTime();
  return Number.isFinite(timestamp) && timestamp <= Date.now()
    ? Math.floor((Date.now() - timestamp) / 86400000)
    : null;
}
