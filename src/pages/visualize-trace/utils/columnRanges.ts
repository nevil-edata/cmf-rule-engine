export interface ColumnRange {
  min: number;
  max: number;
  /** 5th and 95th percentile: the middle 90 percent of values, so a few outliers do not stretch the hint */
  low: number;
  high: number;
  median: number;
  count: number;
}

function toFinite(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Value at fraction p (0 to 1) of an ascending list, interpolating between neighbours. */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/** Typical ranges for the given columns of a set of rows. Columns with no numbers are left out. */
export function computeColumnRanges(
  rows: Record<string, unknown>[],
  columns: string[]
): Record<string, ColumnRange> {
  const result: Record<string, ColumnRange> = {};

  for (const column of columns) {
    const values: number[] = [];
    for (const row of rows) {
      const n = toFinite(row[column]);
      if (n !== null) values.push(n);
    }
    if (values.length === 0) continue;

    values.sort((a, b) => a - b);
    result[column] = {
      min: values[0],
      max: values[values.length - 1],
      low: percentile(values, 0.05),
      high: percentile(values, 0.95),
      median: percentile(values, 0.5),
      count: values.length,
    };
  }

  return result;
}

/** 1234.5678 -> "1,234.57"; whole numbers keep no decimals. */
export function formatRangeNumber(value: number): string {
  const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 100) / 100;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** "120 - 4,500", or a single number when the middle 90 percent is one value. */
export function describeRange(range: ColumnRange): string {
  const low = formatRangeNumber(range.low);
  const high = formatRangeNumber(range.high);
  return low === high ? low : `${low} - ${high}`;
}
