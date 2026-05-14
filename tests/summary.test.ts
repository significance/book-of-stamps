import { describe, it, expect } from 'vitest'
import { summarize } from '../src/summary'

describe('summarize', () => {
  it('empty state has zero used', () => {
    const buckets = new Uint32Array(65536)
    const { used, total } = summarize(buckets, 20)
    expect(used).toBe(0)
    expect(total).toBe(1048576)
  })

  it('counts total stamps across buckets', () => {
    const buckets = new Uint32Array(65536)
    buckets[0] = 5
    buckets[100] = 3
    buckets[65535] = 8
    const { used, total } = summarize(buckets, 20)
    expect(used).toBe(16)
    expect(total).toBe(1048576)
  })

  it('total scales with batchDepth', () => {
    const buckets = new Uint32Array(65536)
    expect(summarize(buckets, 17).total).toBe(131072)
    expect(summarize(buckets, 24).total).toBe(16777216)
  })
})
