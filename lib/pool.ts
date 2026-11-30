/** Maps `items` through `f` with at most `limit` calls in flight, keeping order. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, f: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await f(items[i]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** `[n-1, n-2, …, 0]`: proposal ids, newest first. */
export function idsNewestFirst(count: bigint): bigint[] {
  const ids: bigint[] = [];
  for (let i = count - 1n; i >= 0n; i--) ids.push(i);
  return ids;
}
