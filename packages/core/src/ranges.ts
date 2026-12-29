/** Half-open intervals [start, end) over the normalized text of a book. */
export type Range = readonly [start: number, end: number];

/** Sorted, merged union of the given ranges. Empty and inverted ranges are dropped. */
export function mergeRanges(ranges: readonly Range[]): Range[] {
  const sorted = ranges.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = out[out.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else out.push([start, end]);
  }
  return out;
}

/** Characters shared by two merged range lists. */
export function overlapLength(a: readonly Range[], b: readonly Range[]): number {
  let total = 0;
  for (const [s1, e1] of a) for (const [s2, e2] of b) total += Math.max(0, Math.min(e1, e2) - Math.max(s1, s2));
  return total;
}

/** Validates ranges read back from storage, which is an external boundary. */
export function parseRanges(json: string): Range[] {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  return mergeRanges(
    value.filter((r): r is Range => Array.isArray(r) && r.length === 2 && r.every((n) => Number.isSafeInteger(n))),
  );
}
