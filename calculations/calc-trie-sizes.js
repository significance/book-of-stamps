const { encode } = require('./dist/trie.js')

// 1% used (656 random buckets)
const sparse = new Uint32Array(65536)
for (let i = 0; i < 656; i++) {
  sparse[Math.floor(Math.random() * 65536)] = Math.floor(Math.random() * 8) + 1
}
const sparseBytes = encode(sparse, 16, 20)
let sparseUsed = 0
for (let i = 0; i < sparse.length; i++) sparseUsed += sparse[i]
console.log('~1% used (' + sparseUsed + ' stamps, ~656 buckets):')
console.log('  Trie bytes:', sparseBytes.length.toLocaleString())

// 25% used
const quarter = new Uint32Array(65536)
for (let i = 0; i < 16384; i++) {
  quarter[Math.floor(Math.random() * 65536)] = Math.floor(Math.random() * 12) + 1
}
const quarterBytes = encode(quarter, 16, 20)
let quarterUsed = 0
for (let i = 0; i < quarter.length; i++) quarterUsed += quarter[i]
console.log('~25% used (' + quarterUsed + ' stamps):')
console.log('  Trie bytes:', quarterBytes.length.toLocaleString())

// 50% used
const half = new Uint32Array(65536)
for (let i = 0; i < 32768; i++) {
  half[Math.floor(Math.random() * 65536)] = Math.floor(Math.random() * 14) + 1
}
const halfBytes = encode(half, 16, 20)
let halfUsed = 0
for (let i = 0; i < half.length; i++) halfUsed += half[i]
console.log('~50% used (' + halfUsed + ' stamps):')
console.log('  Trie bytes:', halfBytes.length.toLocaleString())

// 100% full (every bucket = 16)
const full = new Uint32Array(65536).fill(16)
const fullBytes = encode(full, 16, 20)
console.log('100% full (every bucket = 16):')
console.log('  Trie bytes:', fullBytes.length.toLocaleString())
