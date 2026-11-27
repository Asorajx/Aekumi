import { describe, expect, it } from 'vitest'
import { roundedPath, trimEnds } from '../../../../frontend/modeling/linePath'


/* =========================
   Line path
   ========================= */

describe('roundedPath', () => {
  it('is a straight line for two points', () => {
    expect(roundedPath([{ x: 0, y: 0 }, { x: 100, y: 0 }], 3)).toBe('M0,0L100,0')
  })

  it('rounds each corner a little', () => {
    expect(roundedPath([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }], 3)).toBe('M0,0L47,0Q50,0 50,3L50,50')
  })
})

describe('trimEnds', () => {
  it('moves the two ends in along the line', () => {
    expect(trimEnds([{ x: 0, y: 0 }, { x: 100, y: 0 }], 10, 20)).toEqual({ points: [{ x: 10, y: 0 }, { x: 80, y: 0 }], start: 10, end: 20 })
  })

  it('moves the ends along their own parts when the line has corners', () => {
    const { points } = trimEnds([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }], 10, 10)
    expect(points).toEqual([{ x: 10, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 40 }])
  })

  it('does not go past the corner of a short part, and says how far it went', () => {
    const { points, end } = trimEnds([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 10 }], 0, 100)
    expect(points[2]).toEqual({ x: 50, y: 3 })
    expect(end).toBe(7)
  })

  it('keeps the two ends of a short straight line from crossing', () => {
    const { points } = trimEnds([{ x: 0, y: 0 }, { x: 20, y: 0 }], 30, 30)
    expect(points[0].x).toBeLessThanOrEqual(points[1].x)
  })
})
