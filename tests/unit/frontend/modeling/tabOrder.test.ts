import { describe, expect, it } from 'vitest'
import { nextBox } from '../../../../frontend/modeling/tabOrder'


/* =========================
   Fixtures
   ========================= */

// Boxes of the same size, placed by their top left corner.
const box = (x: number, y: number) => ({ x, y, width: 100, height: 60 })

const boxes = {
  a: box(0, 0),
  near: box(150, 0), // Close to a, with no line from a.
  far: box(900, 0), // Far from a, but a points to it.
  other: box(0, 400),
}
const lines = [{ from: 'a', to: 'far' }]


/* =========================
   Tests
   ========================= */

describe('nextBox', () => {
  it('goes to the box that this one points to, even when another box is nearer', () => {
    expect(nextBox('a', boxes, lines, ['a'])).toBe('far')
  })

  it('chooses the nearest of several boxes that it points to', () => {
    const more = [...lines, { from: 'a', to: 'other' }]
    expect(nextBox('a', boxes, more, ['a'])).toBe('other')
  })

  it('goes to the nearest box when it points to none', () => {
    expect(nextBox('a', boxes, [], ['a'])).toBe('near')
  })

  it('skips boxes that were already visited', () => {
    expect(nextBox('a', boxes, [], ['a', 'near'])).toBe('other')
  })

  it('starts over with every other box once all of them were visited', () => {
    expect(nextBox('a', boxes, [], ['a', 'near', 'far', 'other'])).toBe('near')
  })

  it('has nowhere to go when there is only one box', () => {
    expect(nextBox('a', { a: box(0, 0) }, [], ['a'])).toBeNull()
  })
})
