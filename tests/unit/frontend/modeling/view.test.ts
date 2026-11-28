import { describe, expect, it } from 'vitest'
import { isInView } from '../../../../frontend/modeling/view'


/* =========================
   What is on screen
   ========================= */

const view = { x: 0, y: 0, width: 800, height: 600 }

describe('isInView', () => {
  it('is true for a box that is wholly inside the view', () => {
    expect(isInView({ x: 100, y: 100, width: 200, height: 100 }, view)).toBe(true)
  })

  it('is false when any part of the box is outside', () => {
    expect(isInView({ x: -20, y: 100, width: 200, height: 100 }, view)).toBe(false)
    expect(isInView({ x: 700, y: 100, width: 200, height: 100 }, view)).toBe(false)
    expect(isInView({ x: 100, y: 550, width: 200, height: 100 }, view)).toBe(false)
  })

  it('is false for a box that is bigger than the view', () => {
    expect(isInView({ x: 0, y: 0, width: 900, height: 100 }, view)).toBe(false)
  })

  it('leaves a margin, so a box right at the edge counts as outside', () => {
    expect(isInView({ x: 2, y: 100, width: 200, height: 100 }, view)).toBe(false)
    expect(isInView({ x: 2, y: 100, width: 200, height: 100 }, view, 0)).toBe(true)
  })
})
