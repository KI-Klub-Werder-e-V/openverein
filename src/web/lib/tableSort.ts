export type SortValue = string | number | null | undefined;
export type SortOrder = { column: string; direction: 'asc' | 'desc' };

const german = new Intl.Collator('de-DE', { numeric: true, sensitivity: 'base' });

/** Read raw numbers, cents, ISO dates or labels once per row. Do not mutate query data. */
export function sortedRows<T>(rows: readonly T[], value: (row: T) => SortValue, direction: SortOrder['direction']) {
  const sign = direction === 'asc' ? 1 : -1;
  return rows.map(row => {
    const key = value(row);
    return { row, key: typeof key === 'string' ? key.trim() || null : key };
  }).sort(({ key: a }, { key: b }) => {
    if (a == null || b == null) return Number(a == null) - Number(b == null);
    return sign * (typeof a === 'number' && typeof b === 'number' ? a - b : german.compare(String(a), String(b)));
  }).map(item => item.row);
}
