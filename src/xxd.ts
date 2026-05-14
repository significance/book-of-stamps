export function toXxd(data: Uint8Array): string {
  const lines: string[] = []
  for (let i = 0; i < data.length; i += 16) {
    const offset = i.toString(16).padStart(8, '0')
    const chunk = data.slice(i, Math.min(i + 16, data.length))

    // Hex pairs grouped by 2 bytes (4 hex chars per group)
    const hexParts: string[] = []
    for (let j = 0; j < 16; j += 2) {
      if (j < chunk.length) {
        let pair = chunk[j].toString(16).padStart(2, '0')
        if (j + 1 < chunk.length) {
          pair += chunk[j + 1].toString(16).padStart(2, '0')
        } else {
          pair += '  '
        }
        hexParts.push(pair)
      } else {
        hexParts.push('    ')
      }
    }
    const hex = hexParts.join(' ')

    // ASCII column
    let ascii = ''
    for (let j = 0; j < chunk.length; j++) {
      const b = chunk[j]
      ascii += (b >= 0x20 && b <= 0x7e) ? String.fromCharCode(b) : '.'
    }

    lines.push(`${offset}: ${hex}  ${ascii}`)
  }
  return lines.join('\n')
}

export function fromXxd(text: string): Uint8Array {
  const bytes: number[] = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    // Format: "00000000: 0110 1400 ..."
    const colonIdx = trimmed.indexOf(':')
    if (colonIdx === -1) continue
    const rest = trimmed.slice(colonIdx + 1)
    // Split on double-space to separate hex from ASCII
    const hexPart = rest.split('  ')[0].trim()
    // Parse hex groups
    for (const group of hexPart.split(' ')) {
      if (!group || group.trim() === '') continue
      for (let i = 0; i < group.length; i += 2) {
        const hex = group.slice(i, i + 2).trim()
        if (hex.length === 2 && /^[0-9a-fA-F]{2}$/.test(hex)) {
          bytes.push(parseInt(hex, 16))
        }
      }
    }
  }
  return new Uint8Array(bytes)
}
