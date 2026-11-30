import { describe, expect, it } from 'vitest'
import { EXPORT_LIMITS, exportFileName, planRaster, planVector } from '../../../shared/exportImage'


/* =========================
   How large an image can be
   ========================= */

const { scale: NORMAL, floor, maxPixels, maxSide, maxItems, maxUnits } = EXPORT_LIMITS

// The pixels of the picture that would be made, as the export makes it: whole pixels, rounded down.
const pixels = (width: number, height: number, scale: number) => Math.floor(width * scale) * Math.floor(height * scale)

describe('the size of a PNG or JPEG', () => {
  it('is the normal 2x for an ordinary diagram', () => {
    expect(planRaster(1000, 700, 40)).toEqual({ kind: 'ok', scale: NORMAL })
    expect(planRaster(3000, 2000, 400)).toEqual({ kind: 'ok', scale: NORMAL })
  })

  it('is still 2x right up to the pixel and side limits', () => {
    // 6 million units is 24 million pixels at 2x, and 8192 units is 16384 pixels.
    expect(planRaster(3000, 2000, 10)).toEqual({ kind: 'ok', scale: NORMAL })
    expect(planRaster(maxSide / NORMAL, 100, 10)).toEqual({ kind: 'ok', scale: NORMAL })
  })

  it('is reduced to fit the side limit when a diagram is very wide', () => {
    // A 100 box class diagram, 9560 wide: 2x would be 19120 pixels across.
    const plan = planRaster(9560, 550, 1188)
    expect(plan.kind).toBe('reduced')
    if (plan.kind !== 'reduced') return
    expect(Math.floor(9560 * plan.scale)).toBeLessThanOrEqual(maxSide)
    expect(plan.scale).toBeCloseTo(1.713, 3)
    expect(plan.percent).toBe(86)
  })

  it('is reduced to fit the pixel limit when a diagram is large', () => {
    // A 600 box diagram, 9560 by 2950.
    const plan = planRaster(9560, 2950, 7140)
    expect(plan.kind).toBe('reduced')
    if (plan.kind !== 'reduced') return
    expect(pixels(9560, 2950, plan.scale)).toBeLessThanOrEqual(maxPixels)
    expect(plan.scale).toBeCloseTo(0.922, 3)
    expect(plan.percent).toBe(46) // Of the normal resolution, not of the size.
  })

  it('never makes more pixels than the limit, for any size that is let through', () => {
    for (const [w, h] of [[500, 500], [2400, 2400], [3500, 3500], [5000, 5000], [7000, 7000], [9500, 9950], [16000, 1500], [20000, 20000], [99999, 200]]) {
      const plan = planRaster(w, h, 100)
      if (plan.kind === 'blocked') continue
      expect(pixels(w, h, plan.scale)).toBeLessThanOrEqual(maxPixels)
      expect(Math.floor(w * plan.scale)).toBeLessThanOrEqual(maxSide)
      expect(Math.floor(h * plan.scale)).toBeLessThanOrEqual(maxSide)
      expect(plan.scale).toBeGreaterThanOrEqual(floor)
    }
  })

  it('reaches the least resolution on the largest diagram that is let through, and blocks one a little larger', () => {
    // About 2000 boxes, 9560 by 9950 (95 million square units), is the last that fits at the least scale.
    const last = planRaster(9560, 9950, 100)
    expect(last.kind).toBe('reduced')
    if (last.kind === 'reduced') expect(last.percent).toBe(25)
    expect(planRaster(9560, 10100, 100)).toEqual({ kind: 'blocked', why: 'size' })
  })

  it('is blocked when a side passes the unit limit, even when the picture is thin', () => {
    expect(planRaster(maxUnits + 1, 100, 10)).toEqual({ kind: 'blocked', why: 'size' })
    expect(planRaster(100, maxUnits + 1, 10)).toEqual({ kind: 'blocked', why: 'size' })
  })

  it('is blocked, and not reduced, when there is too much to draw', () => {
    expect(planRaster(1000, 700, maxItems)).toEqual({ kind: 'ok', scale: NORMAL })
    expect(planRaster(1000, 700, maxItems + 1)).toEqual({ kind: 'blocked', why: 'items' })
  })
})

describe('the size of an SVG', () => {
  it('has no resolution, so it is only blocked for too many items or too large a side', () => {
    expect(planVector(9560, 9950, maxItems)).toEqual({ kind: 'ok' })
    expect(planVector(9560, 9950, maxItems + 1)).toEqual({ kind: 'blocked', why: 'items' })
    expect(planVector(maxUnits + 1, 100, 10)).toEqual({ kind: 'blocked', why: 'size' })
  })
})

describe('the limits', () => {
  it('are the conservative ones that were agreed', () => {
    expect(EXPORT_LIMITS).toEqual({ scale: 2, floor: 0.5, maxPixels: 24_000_000, maxSide: 16_384, maxItems: 20_000, maxUnits: 100_000 })
  })
})


/* =========================
   File names
   ========================= */

describe('the name a file is saved under', () => {
  it('is the name of the diagram', () => {
    expect(exportFileName('Orders')).toBe('Orders')
    expect(exportFileName('Grade trade in sequence')).toBe('Grade trade in sequence')
  })

  it('has no characters that a file name cannot have', () => {
    expect(exportFileName('A/B: "C" <D>|E?*\\F')).toBe('A B C D E F')
  })

  it('has no control characters, spaces at the ends or dots at the end', () => {
    expect(exportFileName('  Orders\n\t  ')).toBe('Orders')
    expect(exportFileName('Orders...')).toBe('Orders')
  })

  it('is Diagram when nothing is left, and is not a name Windows keeps for itself', () => {
    expect(exportFileName('')).toBe('Diagram')
    expect(exportFileName('///')).toBe('Diagram')
    expect(exportFileName('CON')).toBe('Diagram')
    expect(exportFileName('lpt1')).toBe('Diagram')
  })

  it('is not too long', () => {
    expect(exportFileName('x'.repeat(500)).length).toBe(100)
  })
})
