const numberFormatCache = new Map<string, Intl.NumberFormat>();

function getNumberFormatter(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const cacheKey = JSON.stringify(options);
  let formatter = numberFormatCache.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.NumberFormat(undefined, options);
    numberFormatCache.set(cacheKey, formatter);
  }
  return formatter;
}

/** Locale-aware number formatting — no hardcoded formats anywhere. */
export function formatNumber(value: number, options: Intl.NumberFormatOptions = {}): string {
  return getNumberFormatter(options).format(value);
}

/** WPM-style metric: up to one decimal, no forced trailing zeros. */
export function formatWpm(value: number): string {
  return formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 1 });
}

/** Percentage metric: up to one decimal. */
export function formatPercent(value: number): string {
  return formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 1 });
}

/** Locale-aware date + time for history timestamps. */
export function formatDateTime(epochMs: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(epochMs);
}