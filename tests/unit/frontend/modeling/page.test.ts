import { describe, expect, it } from 'vitest'
import { PAGE, gridStep, pageBounds } from '../../../../frontend/modeling/page'


/* =========================
   Page
   ========================= */

const box = (x: number, y: number, width = 100, height = 60) => ({ x, y, width, height })

describe('page bounds', () => {
  it('is one page when empty', () => {
    expect(pageBounds([])).toEqual({ x: 0, y: 0, ...PAGE })
  })

  it('stays one page while the content fits', () => {
    expect(pageBounds([box(10, 10), box(500, 400)])).toEqual({ x: 0, y: 0, ...PAGE })
  })

  it('grows by whole pages to the right and down', () => {
    expect(pageBounds([box(10, 10), box(PAGE.width - 50, PAGE.height + 10)])).toEqual({ x: 0, y: 0, width: PAGE.width * 2, height: PAGE.height * 2 })
  })

  it('grows to the left and up', () => {
    expect(pageBounds([box(-20, -20)])).toEqual({ x: -PAGE.width, y: -PAGE.height, width: PAGE.width * 2, height: PAGE.height * 2 })
  })
})

describe('grid step', () => {
  it('is 40 at normal zoom', () => {
    expect(gridStep(1)).toBe(40)
  })

  it('keeps squares between 20 and 80 pixels on screen', () => {
    for (const zoom of [0.1, 0.25, 0.5, 1, 2, 4]) {
      const size = gridStep(zoom) * zoom
      expect(size).toBeGreaterThanOrEqual(20)
      expect(size).toBeLessThan(80)
    }
  })
})
