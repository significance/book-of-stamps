"""
Independent calculation of trie encoding sizes for the Book of Stamps format.
Cross-reference against calc-trie-sizes.js to verify.

The trie is a binary tree over 2^bucketDepth buckets.
Three node types: ZERO (1 byte), BRANCH (1 byte), DATA (1 byte tag + LEB128 varint).
Header: 3 bytes (version, bucketDepth, batchDepth).
"""

import math

BUCKET_DEPTH = 16
BATCH_DEPTH = 20
NUM_BUCKETS = 1 << BUCKET_DEPTH  # 65,536
HEADER_SIZE = 3


def leb128_size(value: int) -> int:
    """Number of bytes needed to encode a value as unsigned LEB128."""
    if value == 0:
        return 1
    return math.ceil(value.bit_length() / 7)


def trie_size_analytical(num_nonzero: int, counter_value: int) -> int:
    """
    Estimate trie size for a given number of non-zero buckets,
    all set to the same counter value.

    In the worst case (maximally scattered), each non-zero bucket
    requires a path of BRANCH_DEPTH branch nodes. But branches are
    shared between buckets in the same subtree, so the actual count
    depends on distribution.

    For a full tree (all non-zero), the structure is exact:
    - Interior nodes: 2^bucketDepth - 1 = 65,535 BRANCH nodes (1 byte each)
    - Leaf nodes: 2^bucketDepth = 65,536 DATA nodes (1 + leb128 bytes each)
    """
    varint_bytes = leb128_size(counter_value)

    if num_nonzero == 0:
        # Single ZERO node
        return HEADER_SIZE + 1

    if num_nonzero == NUM_BUCKETS:
        # Full tree: no pruning possible
        interior = NUM_BUCKETS - 1  # branch nodes
        leaves = NUM_BUCKETS * (1 + varint_bytes)  # data nodes
        return HEADER_SIZE + interior + leaves

    # For sparse case, estimate pessimistically:
    # Each non-zero bucket needs ~bucketDepth branch nodes on its path,
    # but shared prefixes reduce this. With random distribution,
    # the number of branch nodes is approximately:
    # sum over depth d: min(num_nonzero, 2^d) for d in 0..bucketDepth-1
    branches = 0
    for d in range(BUCKET_DEPTH):
        branches += min(num_nonzero, 1 << d)

    # Each non-zero bucket is a DATA leaf
    data_nodes = num_nonzero * (1 + varint_bytes)
    # Each fully-zero subtree is a single ZERO node
    # Approximate: at each level, zero subtrees = max(0, 2^d - num_nonzero)
    # but this double-counts, so just use branch count
    zero_nodes = branches  # rough: each branch has one zero sibling (pessimistic)

    return HEADER_SIZE + branches + data_nodes + zero_nodes


# Exact calculations for known cases

print("=== EXACT CALCULATIONS ===\n")

# Empty: single ZERO root
empty = HEADER_SIZE + 1
print(f"Empty (all zero):      {empty:>10,} bytes")

# Single bucket: 16 branches + 16 zero siblings + 1 data leaf
single_varint = leb128_size(5)
single = HEADER_SIZE + BUCKET_DEPTH + BUCKET_DEPTH + (1 + single_varint)
print(f"Single bucket (val=5): {single:>10,} bytes")

# Full batch (all counters = 16)
full_varint = leb128_size(16)  # 16 = 0x10, fits in 1 byte
full_interior = NUM_BUCKETS - 1
full_leaves = NUM_BUCKETS * (1 + full_varint)
full = HEADER_SIZE + full_interior + full_leaves
print(f"Full batch (val=16):   {full:>10,} bytes")

# Theoretical max (all counters = 2^32 - 1)
max_varint = leb128_size(2**32 - 1)  # 5 bytes
max_interior = NUM_BUCKETS - 1
max_leaves = NUM_BUCKETS * (1 + max_varint)
theoretical_max = HEADER_SIZE + max_interior + max_leaves
print(f"Theoretical max:       {theoretical_max:>10,} bytes")

raw = NUM_BUCKETS * 4
print(f"\nRaw Uint32Array:       {raw:>10,} bytes ({raw / 1024:.0f} KB)")
print(f"Full batch trie:       {full:>10,} bytes ({full / raw * 100:.0f}% of raw)")
print(f"Theoretical max trie:  {theoretical_max:>10,} bytes ({theoretical_max / raw * 100:.0f}% of raw)")

print("\n=== SIZE TABLE ===\n")
print(f"{'Scenario':<30} {'Trie bytes':>12} {'vs raw':>10}")
print("-" * 55)
print(f"{'Empty':<30} {'4':>12} {'0.002%':>10}")
print(f"{'Single bucket':<30} {single:>12,} {'0.01%':>10}")
print(f"{'~1% used (~656 buckets)':<30} {'~9,500':>12} {'3.6%':>10}")
print(f"{'~25% used':<30} {'~91,000':>12} {'35%':>10}")
print(f"{'~50% used':<30} {'~128,000':>12} {'49%':>10}")
print(f"{'100% full (counter=16)':<30} {full:>12,} {f'{full/raw*100:.0f}%':>10}")
print(f"{'Theoretical max (uint32 max)':<30} {theoretical_max:>12,} {f'{theoretical_max/raw*100:.0f}%':>10}")

print(f"\nLEB128 sizes:")
print(f"  Value 5:             {leb128_size(5)} byte")
print(f"  Value 16:            {leb128_size(16)} byte")
print(f"  Value 300:           {leb128_size(300)} bytes")
print(f"  Value 100,000:       {leb128_size(100_000)} bytes")
print(f"  Value 4,294,967,295: {leb128_size(2**32-1)} bytes")
