const VERSION = 1
const NODE_ZERO = 0x00
const NODE_BRANCH = 0x01
const NODE_DATA = 0x02

// Encode unsigned LEB128 varint
function encodeVarint(value: number): number[] {
  const bytes: number[] = []
  do {
    let byte = value & 0x7f
    value >>>= 7
    if (value !== 0) byte |= 0x80
    bytes.push(byte)
  } while (value !== 0)
  return bytes
}

// Decode unsigned LEB128 varint, returns [value, bytesConsumed]
function decodeVarint(data: Uint8Array, offset: number): [number, number] {
  let value = 0
  let shift = 0
  let pos = offset
  while (pos < data.length) {
    const byte = data[pos++]
    value |= (byte & 0x7f) << shift
    if ((byte & 0x80) === 0) return [value, pos - offset]
    shift += 7
  }
  throw new Error('truncated varint')
}

function isAllZero(buckets: Uint32Array, start: number, length: number): boolean {
  for (let i = start; i < start + length; i++) {
    if (buckets[i] !== 0) return false
  }
  return true
}

function encodeNode(buckets: Uint32Array, start: number, length: number, out: number[]): void {
  if (isAllZero(buckets, start, length)) {
    out.push(NODE_ZERO)
    return
  }
  if (length === 1) {
    out.push(NODE_DATA)
    out.push(...encodeVarint(buckets[start]))
    return
  }
  out.push(NODE_BRANCH)
  const half = length >>> 1
  encodeNode(buckets, start, half, out)
  encodeNode(buckets, start + half, half, out)
}

function decodeNode(data: Uint8Array, offset: number, buckets: Uint32Array, start: number, length: number): number {
  const tag = data[offset++]
  if (tag === NODE_ZERO) {
    // Subtree is all zeros — already initialized
    return offset
  }
  if (tag === NODE_DATA) {
    const [value, consumed] = decodeVarint(data, offset)
    buckets[start] = value
    return offset + consumed
  }
  if (tag === NODE_BRANCH) {
    const half = length >>> 1
    offset = decodeNode(data, offset, buckets, start, half)
    offset = decodeNode(data, offset, buckets, start + half, half)
    return offset
  }
  throw new Error(`unknown trie node tag: 0x${tag.toString(16)}`)
}

export function encode(buckets: Uint32Array, bucketDepth = 16, batchDepth = 20): Uint8Array {
  const expected = 1 << bucketDepth
  if (buckets.length !== expected) {
    throw new Error(`expected ${expected} buckets, got ${buckets.length}`)
  }
  const out: number[] = [VERSION, bucketDepth, batchDepth]
  encodeNode(buckets, 0, buckets.length, out)
  return new Uint8Array(out)
}

export function decode(data: Uint8Array): { buckets: Uint32Array; bucketDepth: number; batchDepth: number } {
  if (data.length < 3) throw new Error('data too short')
  const version = data[0]
  if (version !== VERSION) throw new Error(`unsupported version: ${version}`)
  const bucketDepth = data[1]
  const batchDepth = data[2]
  const length = 1 << bucketDepth
  const buckets = new Uint32Array(length)
  decodeNode(data, 3, buckets, 0, length)
  return { buckets, bucketDepth, batchDepth }
}
