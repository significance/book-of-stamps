export function summarize(
  buckets: Uint32Array,
  batchDepth: number,
  _bucketDepth = 16,
): { used: number; total: number } {
  let used = 0
  for (let i = 0; i < buckets.length; i++) {
    used += buckets[i]
  }
  const total = 1 << batchDepth
  return { used, total }
}
