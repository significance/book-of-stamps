# Book of Stamps

Portable key file format for Swarm postage batches. Serialize, deserialize, and compactly encode bucket state.

The word *book* is borrowed from philately. A book of stamps is a small folded card containing a sheet of adhesive postage stamps, sold at post offices and vending machines for the convenience of the buyer. A Book of Stamps file is the digital equivalent: a compact, self-contained unit of postage, ready for use.

## What it does

A Swarm postage batch has 65,536 buckets (2^16), each with a uint32 counter tracking how many stamps have been issued from that bucket. Raw, this is 256KB. This library encodes the bucket state as a **compact binary trie** that prunes all-zero subtrees — an empty batch compresses to 4 bytes, a lightly-used batch to tens of bytes.

The full Book of Stamps file bundles the batch owner's private key with metadata and usage state in a PEM-style text format. The private key is ephemeral — generated for stamping purposes only. It holds no funds and should not be used for any other purpose.

## Install

```bash
npm install book-of-stamps
```

## API

```typescript
import { serialize, deserialize, encode, decode, toXxd, fromXxd, summarize } from 'book-of-stamps'
```

### File format

```typescript
// Serialize a Book of Stamps to text
const text = serialize({
  version: 1,
  batchId: 'aabb...', // 64 hex chars
  owner: 'ccdd...',   // 40 hex chars
  depth: 20,
  bucketDepth: 16,
  amount: 1000000000n,
  privateKey: new Uint8Array(32),
  buckets: null, // or Uint32Array(65536) with usage data
})

// Deserialize back
const book = deserialize(text)
```

### Compact trie encoding

```typescript
// Encode bucket state to compact bytes
const buckets = new Uint32Array(65536)
buckets[0] = 5
buckets[1000] = 12
const bytes = encode(buckets, 16, 20) // bucketDepth, batchDepth

// Decode back to Uint32Array
const { buckets: restored, bucketDepth, batchDepth } = decode(bytes)
```

### xxd display

```typescript
const hex = toXxd(bytes)
// 00000000: 0110 1401 0001 0001 0001 0001 0001 0001  ................
// 00000010: 0001 0001 0001 0001 0001 0001 0001 0205  ................

const roundTripped = fromXxd(hex) // back to Uint8Array
```

### Usage summary

```typescript
const { used, total } = summarize(buckets, 20)
// { used: 17, total: 1048576 }
```

## How the trie encoding works

The 65,536 buckets map to a binary trie of depth 16. Each bucket index is a 16-bit path through the trie. The encoding prunes all-zero subtrees.

### Wire format

```
[version: 1 byte] [bucketDepth: 1 byte] [batchDepth: 1 byte] [trie nodes...]
```

### Node types

| Tag | Meaning | Payload |
|-----|---------|---------|
| `0x00` | Zero — entire subtree is all zeros | none |
| `0x01` | Branch — two children follow | recurse left, then right |
| `0x02` | Data — single bucket counter | LEB128 varint |

### Example: empty batch (all zeros)

```
01 10 14 00
│  │  │  └─ 0x00: entire trie is zero (one node replaces 65,536 counters)
│  │  └──── batchDepth = 20
│  └─────── bucketDepth = 16
└────────── version = 1
```

**4 bytes** instead of 262,144.

### Example: one bucket used (bucket 0 = 5)

The path to bucket 0 is 16 left branches. Each non-zero path emits `0x01` (branch) with `0x00` for the zero sibling:

```
01 10 14                      ← header
01 01 01 01 01 01 01 01       ← 8 branch nodes, each with...
01 01 01 01 01 01 01 01       ← ...a zero right sibling
02 05                         ← data leaf: counter = 5
00 00 00 00 00 00 00 00       ← the 16 zero right siblings
00 00 00 00 00 00 00 00
```

**~37 bytes**. The trie descends 16 levels to reach bucket 0, pruning the entire right half at each level.

### Compression characteristics

The raw bucket array is 256 KB (65,536 × 4 bytes). The trie encoding ranges from 4 bytes for an empty batch to 192 KB for a completely full one. In practice, batches are sparse and compress well.

| Scenario | Trie bytes | vs raw |
|----------|-----------|--------|
| Empty (all zero) | 4 | 0.002% |
| Single bucket used | 37 | 0.01% |
| ~1% used (~656 buckets) | ~9,500 | 3.6% |
| ~25% used | ~91,000 | 35% |
| ~50% used | ~128,000 | 49% |
| 100% full (counter=16) | 196,610 | 75% |
| Theoretical max (counter=2^32-1) | 458,754 | 175% |

The trie exceeds the raw size only when every bucket holds a counter large enough to need multiple LEB128 bytes — a situation that does not arise in normal operation, where per-bucket counters are bounded by 2^(depth - bucketDepth).

## In the Book of Stamps file

When bucket state is present, it appears as an xxd hex dump between the Usage header and the private key:

```
-----BEGIN BOOK OF STAMPS-----
Version: 1
Batch-Id: a1042e10bd3abdf857ce801570692d592d82c120f9b27e2954b14b82ef56be67
Owner: 71c215e42d7e6067b8c82a4a1d7e048e2448c3b8
Depth: 20
Bucket-Depth: 16
Amount: 1000000000
Usage: 5/1048576 37 bytes
00000000: 0110 1401 0001 0001 0001 0001 0001 0001  ................
00000010: 0001 0001 0001 0001 0001 0001 0001 0205  ................
00000020: 0001 0001 00                              .....

Lu/lchuWwuG+2kfYbp2i4HBKChEZtFYLOcTsxcpcWOQ=
-----END BOOK OF STAMPS-----
```

A fresh batch with no usage simply shows:

```
Usage: 0/1048576
```

## Using with bee-js

A Book of Stamps contains everything needed to initialise a bee-js `Stamper` for client-side stamping. The `deserialize` function returns the batch metadata, private key, and bucket state; these map directly to the `Stamper` factory methods:

```typescript
import { Bee } from '@ethersphere/bee-js'
import { Stamper } from '@ethersphere/bee-js' // or equivalent
import { deserialize, toHex } from 'book-of-stamps'

// Parse the book
const book = deserialize(bookOfStampsText)
const signerKeyHex = toHex(book.privateKey)

// Initialise the stamper
const stamper = book.buckets
  ? Stamper.fromState(signerKeyHex, book.batchId, book.buckets, book.depth)
  : Stamper.fromBlank(signerKeyHex, book.batchId, book.depth)

// Upload using the batch
const bee = new Bee('http://localhost:1633')
// ... use stamper for client-side stamp assignment
```

When the session ends, the updated bucket state can be serialised back into a Book of Stamps for later resumption:

```typescript
import { serialize } from 'book-of-stamps'

const updatedText = serialize({
  ...book,
  buckets: stamper.buckets, // preserve stamping position
})
```

## Specification

The format is described in [SWIP-draft: Book of Stamps Portable Key File](https://github.com/significance/SWIPs/blob/feat/book-of-stamps-swip/SWIPs/SWIP-draft_book_of_stamps.md), covering the envelope structure, trie encoding algorithm, xxd notation, and security considerations.
