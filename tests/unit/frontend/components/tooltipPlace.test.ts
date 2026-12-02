import { describe, expect, it } from 'vitest'
import { placeTooltip } from '../../../../frontend/components/tooltipPlace'


/* =========================
   Fixtures
   ========================= */

const view = { width: 1000, height: 700 }
const tip = { width: 100, height: 24 }
const anchor = (x: number, y: number, width = 24, height = 24) => ({ x, y, width, height })


/* =========================
   Place
   ========================= */

describe('placeTooltip', () => {
  it('goes below the thing, in the middle of it', () => {
    const p = placeTooltip(anchor(400, 100), tip, view)
    expect(p.placement).toBe('below')
    expect(p.y).toBe(100 + 24 + 6)
    expect(p.x).toBe(400 + 12 - 50)
  })

  it('goes above when there is no room below', () => {
    const p = placeTooltip(anchor(400, 680), tip, view)
    expect(p.placement).toBe('above')
    expect(p.y).toBe(680 - 6 - 24)
  })

  it('stays inside the window at the left and the right', () => {
    expect(placeTooltip(anchor(0, 100), tip, view).x).toBe(8)
    expect(placeTooltip(anchor(990, 100), tip, view).x).toBe(1000 - 100 - 8)
  })

  it('goes below at the top of the window, where a title bar button is', () => {
    const p = placeTooltip(anchor(900, 4, 28, 28), tip, view)
    expect(p.placement).toBe('below')
    expect(p.y).toBeGreaterThanOrEqual(0)
  })

  it('stays inside a window that is too small for it, on the side with more room', () => {
    const p = placeTooltip(anchor(100, 40, 24, 24), { width: 100, height: 80 }, { width: 300, height: 100 })
    expect(p.y).toBeGreaterThanOrEqual(8)
    expect(p.y + 80).toBeLessThanOrEqual(100 - 8)
  })

  it('stays inside the window at the bottom, even when it has to be above and the thing is large', () => {
    const p = placeTooltip(anchor(100, 300, 400, 380), tip, view)
    expect(p.y).toBeGreaterThanOrEqual(8)
    expect(p.y + 24).toBeLessThanOrEqual(700 - 8)
  })
})
