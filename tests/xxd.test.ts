import { describe, it, expect } from 'vitest'
import { toXxd, fromXxd } from '../src/xxd'

describe('toXxd', () => {
  it('formats empty array', () => {
    expect(toXxd(new Uint8Array([]))).toBe('')
  })

  it('formats single line', () => {
    const data = new Uint8Array([0x01, 0x10, 0x14, 0x00])
    const result = toXxd(data)
    expect(result).toContain('00000000:')
    expect(result).toContain('0110 1400')
  })

  it('formats multiple lines', () => {
    const data = new Uint8Array(20)
    for (let i = 0; i < 20; i++) data[i] = i
    const lines = toXxd(data).split('\n')
    expect(lines.length).toBe(2)
    expect(lines[0]).toMatch(/^00000000:/)
    expect(lines[1]).toMatch(/^00000010:/)
  })

  it('shows printable ASCII', () => {
    const data = new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f]) // "Hello"
    const result = toXxd(data)
    expect(result).toContain('Hello')
  })

  it('shows dots for non-printable bytes', () => {
    const data = new Uint8Array([0x00, 0x01, 0xff])
    const result = toXxd(data)
    expect(result).toContain('...')
  })
})

describe('fromXxd', () => {
  it('parses xxd output', () => {
    const xxd = '00000000: 0110 1400                                ....'
    const data = fromXxd(xxd)
    expect(data).toEqual(new Uint8Array([0x01, 0x10, 0x14, 0x00]))
  })

  it('parses multiline', () => {
    const xxd = [
      '00000000: 0001 0203 0405 0607 0809 0a0b 0c0d 0e0f  ................',
      '00000010: 1011 1213                                  ....',
    ].join('\n')
    const data = fromXxd(xxd)
    expect(data.length).toBe(20)
    for (let i = 0; i < 20; i++) expect(data[i]).toBe(i)
  })

  it('ignores blank lines', () => {
    const xxd = '\n00000000: ff00\n\n'
    const data = fromXxd(xxd)
    expect(data).toEqual(new Uint8Array([0xff, 0x00]))
  })
})

describe('round-trip', () => {
  it('fromXxd(toXxd(data)) === data', () => {
    const original = new Uint8Array(50)
    for (let i = 0; i < 50; i++) original[i] = (i * 7 + 13) & 0xff
    const result = fromXxd(toXxd(original))
    expect(result).toEqual(original)
  })

  it('round-trips 256 bytes', () => {
    const original = new Uint8Array(256)
    for (let i = 0; i < 256; i++) original[i] = i
    const result = fromXxd(toXxd(original))
    expect(result).toEqual(original)
  })
})
