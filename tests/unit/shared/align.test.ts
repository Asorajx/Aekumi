import { describe, expect, it } from 'vitest'
import { align, distribute } from '../../../shared/align'
import type { Box } from '../../../shared/align'


/* =========================
   Align and distribute
   ========================= */

// Three boxes of different sizes, none in line with another.
const boxes: Box[] = [
  { id: 'a', x: 100, y: 200, width: 160, height: 80 },
  { id: 'b', x: 340, y: 120, width: 240, height: 120 },
  { id: 'c', x: 220, y: 360, width: 120, height: 60 },
]

const at = (moves: { id: string; x: number; y: number }[], id: string) => moves.find((m) => m.id === id)!

describe('align', () => {
  it('lines the left edges up with the leftmost box', () => {
    const moves = align(boxes, 'left')
    expect(moves.map((m) => m.x)).toEqual([100, 100, 100])
    expect(moves.map((m) => m.y)).toEqual([200, 120, 360]) // The other direction is left alone.
  })

  it('lines the right edges up with the rightmost edge, using each box width', () => {
    const moves = align(boxes, 'right')
    for (const box of boxes) expect(at(moves, box.id).x + box.width).toBe(580)
  })

  it('puts the centres on the middle of the space the boxes cover', () => {
    const moves = align(boxes, 'centre')
    for (const box of boxes) expect(at(moves, box.id).x + box.width / 2).toBe(340) // Between 100 and 580.
  })

  it('lines the top edges up with the highest box', () => {
    expect(align(boxes, 'top').map((m) => m.y)).toEqual([120, 120, 120])
  })

  it('lines the bottom edges up with the lowest edge, using each box height', () => {
    const moves = align(boxes, 'bottom')
    for (const box of boxes) expect(at(moves, box.id).y + box.height).toBe(420)
  })

  it('puts the middles on the middle of the space the boxes cover', () => {
    const moves = align(boxes, 'middle')
    for (const box of boxes) expect(at(moves, box.id).y + box.height / 2).toBe(270) // Between 120 and 420.
  })

  it('keeps every position on the grid, within half a step of the exact one', () => {
    const odd: Box[] = [
      { id: 'a', x: 100, y: 100, width: 171.8, height: 91 },
      { id: 'b', x: 400, y: 300, width: 133, height: 57 },
    ]
    for (const how of ['left', 'centre', 'right', 'top', 'middle', 'bottom'] as const)
      for (const m of align(odd, how)) {
        expect(m.x % 10).toBe(0)
        expect(m.y % 10).toBe(0)
      }
    const right = align(odd, 'right')
    expect(Math.abs(right[0].x + 171.8 - (right[1].x + 133))).toBeLessThanOrEqual(5)
  })

  it('does not change the input', () => {
    const before = structuredClone(boxes)
    align(boxes, 'right')
    expect(boxes).toEqual(before)
  })
})

describe('distribute', () => {
  it('makes the gaps between boxes equal, keeping the first and last where they are', () => {
    const row: Box[] = [
      { id: 'a', x: 0, y: 0, width: 100, height: 50 },
      { id: 'b', x: 150, y: 10, width: 200, height: 50 },
      { id: 'c', x: 400, y: 20, width: 50, height: 50 },
      { id: 'd', x: 900, y: 30, width: 100, height: 50 },
    ]
    const moves = distribute(row, 'horizontal')
    expect(at(moves, 'a').x).toBe(0)
    expect(at(moves, 'd').x).toBe(900)
    // 1000 across, 450 of boxes, so three gaps of 183.33, which lands on the grid at steps of 10.
    const gaps = [at(moves, 'b').x - 100, at(moves, 'c').x - (at(moves, 'b').x + 200), 900 - (at(moves, 'c').x + 50)]
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(10)
    expect(moves.map((m) => m.y)).toEqual([0, 10, 20, 30]) // The other direction is left alone.
  })

  it('gives exactly equal gaps when the sizes allow it', () => {
    const row: Box[] = [
      { id: 'a', x: 0, y: 0, width: 100, height: 50 },
      { id: 'b', x: 120, y: 0, width: 100, height: 50 },
      { id: 'c', x: 500, y: 0, width: 100, height: 50 },
    ]
    const moves = distribute(row, 'horizontal')
    expect(at(moves, 'b').x).toBe(250) // 600 across, 300 of boxes, two gaps of 150.
  })

  it('works from the order the boxes lie in, not the order they are given', () => {
    const row: Box[] = [
      { id: 'c', x: 500, y: 0, width: 100, height: 50 },
      { id: 'a', x: 0, y: 0, width: 100, height: 50 },
      { id: 'b', x: 120, y: 0, width: 100, height: 50 },
    ]
    expect(at(distribute(row, 'horizontal'), 'b').x).toBe(250)
  })

  it('distributes downwards by height', () => {
    const column: Box[] = [
      { id: 'a', x: 0, y: 0, width: 50, height: 100 },
      { id: 'b', x: 10, y: 120, width: 50, height: 100 },
      { id: 'c', x: 20, y: 500, width: 50, height: 100 },
    ]
    const moves = distribute(column, 'vertical')
    expect(at(moves, 'b').y).toBe(250)
    expect(moves.map((m) => m.x)).toEqual([0, 10, 20])
  })

  it('needs three boxes, and leaves fewer as they are', () => {
    expect(distribute(boxes.slice(0, 2), 'horizontal').map((m) => [m.x, m.y])).toEqual([[100, 200], [340, 120]])
  })
})
