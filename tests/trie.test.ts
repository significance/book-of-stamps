import { describe, it, expect } from 'vitest'
import { encode, decode } from '../src/trie'

describe('encode/decode', () => {
  it('empty state encodes to 4 bytes', () => {
    const buckets = new Uint32Array(65536)
    const encoded = encode(buckets)
    expect(encoded.length).toBe(4) // version + bucketDepth + batchDepth + NODE_ZERO
    expect(encoded[0]).toBe(1) // version
    expect(encoded[1]).toBe(16) // bucketDepth
    expect(encoded[2]).toBe(20) // batchDepth
    expect(encoded[3]).toBe(0x00) // zero node
  })

  it('empty state round-trips', () => {
    const original = new Uint32Array(65536)
    const encoded = encode(original)
    const { buckets, bucketDepth, batchDepth } = decode(encoded)
    expect(buckets).toEqual(original)
    expect(bucketDepth).toBe(16)
    expect(batchDepth).toBe(20)
  })

  it('single bucket used round-trips', () => {
    const original = new Uint32Array(65536)
    original[0] = 5
    const encoded = encode(original)
    expect(encoded.length).toBeLessThan(40) // much smaller than 256KB
    const { buckets } = decode(encoded)
    expect(buckets).toEqual(original)
  })

  it('last bucket used round-trips', () => {
    const original = new Uint32Array(65536)
    original[65535] = 12
    const encoded = encode(original)
    const { buckets } = decode(encoded)
    expect(buckets).toEqual(original)
  })

  it('sparse state (100 random buckets) round-trips', () => {
    const original = new Uint32Array(65536)
    const rng = (seed: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      return seed
    }
    let seed = 42
    for (let i = 0; i < 100; i++) {
      seed = rng(seed)
      const idx = seed % 65536
      seed = rng(seed)
      original[idx] = (seed % 16) + 1
    }
    const encoded = encode(original)
    expect(encoded.length).toBeLessThan(3000) // much less than 256KB
    const { buckets } = decode(encoded)
    expect(buckets).toEqual(original)
  })

  it('fully used state round-trips', () => {
    const original = new Uint32Array(65536)
    for (let i = 0; i < 65536; i++) original[i] = 16
    const encoded = encode(original)
    const { buckets } = decode(encoded)
    expect(buckets).toEqual(original)
  })

  it('half-and-half state compresses left zero half', () => {
    const original = new Uint32Array(65536)
    // Only set buckets in the upper half
    for (let i = 32768; i < 65536; i++) original[i] = 1
    const encoded = encode(original)
    const { buckets } = decode(encoded)
    expect(buckets).toEqual(original)
  })

  it('preserves custom bucketDepth and batchDepth', () => {
    const buckets = new Uint32Array(65536)
    buckets[100] = 7
    const encoded = encode(buckets, 16, 24)
    const decoded = decode(encoded)
    expect(decoded.bucketDepth).toBe(16)
    expect(decoded.batchDepth).toBe(24)
    expect(decoded.buckets[100]).toBe(7)
  })

  it('handles large counter values', () => {
    const original = new Uint32Array(65536)
    original[0] = 100000 // large varint
    const encoded = encode(original)
    const { buckets } = decode(encoded)
    expect(buckets[0]).toBe(100000)
  })

  it('throws on wrong bucket count', () => {
    expect(() => encode(new Uint32Array(100))).toThrow('expected 65536')
  })

  it('throws on unsupported version', () => {
    expect(() => decode(new Uint8Array([99, 16, 20, 0]))).toThrow('unsupported version')
  })

  it('throws on truncated data', () => {
    expect(() => decode(new Uint8Array([1]))).toThrow('data too short')
  })
})
