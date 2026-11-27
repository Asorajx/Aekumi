import { describe, expect, it } from 'vitest'
import type { Relationship } from '../../../../shared/schema'
import { keepEnds, crossesBox, runsAlong } from '../../../../frontend/modeling/keepEnds'


/* =========================
   Lines that stay put
   ========================= */

const box = (x: number, y: number) => ({ x, y, width: 100, height: 50 })
const line = (extra: Partial<Relationship> = {}): Relationship => ({ id: 'r', type: 'association', from: 'a', to: 'b', properties: {}, ...extra }) as Relationship

describe('crossesBox', () => {
  it('is true for a line that goes through the box, and false for one that only touches it or misses it', () => {
    expect(crossesBox([{ x: 0, y: 25 }, { x: 400, y: 25 }], box(150, 0))).toBe(true)
    expect(crossesBox([{ x: 0, y: 0 }, { x: 400, y: 0 }], box(150, 0))).toBe(false)
    expect(crossesBox([{ x: 0, y: 200 }, { x: 400, y: 200 }], box(150, 0))).toBe(false)
  })
})

describe('runsAlong', () => {
  it('is true when two lines lie on top of each other, and false when they only cross', () => {
    expect(runsAlong([{ x: 0, y: 10 }, { x: 100, y: 10 }], [{ x: 50, y: 10 }, { x: 200, y: 10 }])).toBe(true)
    expect(runsAlong([{ x: 0, y: 10 }, { x: 100, y: 10 }], [{ x: 50, y: 0 }, { x: 50, y: 50 }])).toBe(false)
    expect(runsAlong([{ x: 0, y: 10 }, { x: 100, y: 10 }], [{ x: 0, y: 30 }, { x: 100, y: 30 }])).toBe(false)
  })
})

describe('keepEnds', () => {
  it('keeps the sides a line had when a box moves and nothing is in the way', () => {
    const before = { a: box(0, 0), b: box(300, 0) }
    const after = { a: box(0, 0), b: box(300, 120) }
    expect(keepEnds(before, after, new Set(['b']), [line()])).toEqual({
      r: { drawnFrom: { side: 'right', offset: 0.5 }, drawnTo: { side: 'left', offset: 0.5 } },
    })
  })

  it('lets the ends choose again when the line would go through another box', () => {
    const before = { a: box(0, 0), b: box(300, 300), c: box(150, 0) }
    const after = { a: box(0, 0), b: box(300, 0), c: box(150, 0) }
    const drawn = { drawnFrom: { side: 'right' as const, offset: 0.5 }, drawnTo: { side: 'left' as const, offset: 0.5 } }
    expect(keepEnds(before, after, new Set(['b']), [line(drawn)])).toEqual({ r: { drawnFrom: undefined, drawnTo: undefined } })
  })

  it('does not count a frame the line passes through, such as a system boundary round both ends', () => {
    const before = { a: box(20, 20), b: box(300, 120), frame: { x: 0, y: 0, width: 500, height: 300 } }
    const after = { a: box(20, 20), b: box(300, 20), frame: before.frame }
    const drawn = { drawnFrom: { side: 'right' as const, offset: 0.5 }, drawnTo: { side: 'left' as const, offset: 0.5 } }
    expect(keepEnds(before, after, new Set(['b']), [line(drawn)])).toEqual({ r: { drawnFrom: undefined, drawnTo: undefined } }) // A frame is a box like any other...
    expect(keepEnds(before, after, new Set(['b']), [line(drawn)], new Set(['frame']))).toEqual({}) // ...unless it is named as a frame.
  })

  it('lets the ends choose again when the line would lie on top of another line', () => {
    const before = { a: box(0, 0), b: box(300, 300), c: box(0, 100), d: box(300, 100) }
    const after = { a: box(0, 0), b: box(300, 0), c: box(0, 0), d: box(300, 0) }
    const other = line({ id: 's', from: 'c', to: 'd' })
    const drawn = { drawnFrom: { side: 'right' as const, offset: 0.5 }, drawnTo: { side: 'left' as const, offset: 0.5 } }
    expect(keepEnds(before, after, new Set(['b']), [line(drawn), other]).r).toEqual({ drawnFrom: undefined, drawnTo: undefined })
  })

  it('says nothing about a line that is not on a box that moved, or that is already as it should be', () => {
    const boxes = { a: box(0, 0), b: box(300, 0) }
    const drawn = { drawnFrom: { side: 'right' as const, offset: 0.5 }, drawnTo: { side: 'left' as const, offset: 0.5 } }
    expect(keepEnds(boxes, boxes, new Set(['x']), [line()])).toEqual({})
    expect(keepEnds(boxes, boxes, new Set(['b']), [line(drawn)])).toEqual({})
  })
})
