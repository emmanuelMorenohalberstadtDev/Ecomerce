export type PaginationItem = number | 'ellipsis';

/**
 * Pure helper for §2.4's condensed pagination (`1 … 4 5 6 … 12` beyond 7 pages). `current`/`total`
 * are both 1-indexed page numbers.
 */
export function buildPaginationItems(current: number, total: number): PaginationItem[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const items: PaginationItem[] = [1];
  const windowStart = Math.max(2, current - 1);
  const windowEnd = Math.min(total - 1, current + 1);

  if (windowStart > 2) {
    items.push('ellipsis');
  }
  for (let page = windowStart; page <= windowEnd; page++) {
    items.push(page);
  }
  if (windowEnd < total - 1) {
    items.push('ellipsis');
  }
  items.push(total);

  return items;
}
