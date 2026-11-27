import { describe, expect, it } from 'vitest'
import { dragMode, elbowAxis, elbowFraction } from '../../../../frontend/modeling/elbow'


/* =========================
   Elbow lines
   ========================= */

describe('elbowAxis', () => {
  it('moves the bend sideways when the line goes from one side of a box to the opposite side of the other', () => {
    expect(elbowAxis('right', 'left')).toBe('x')
    expect(elbowAxis('left', 'right')).toBe('x')
  })

  it('moves the bend up and down when the line goes from the bottom to the top, or the other way', () => {
    expect(elbowAxis('bottom', 'top')).toBe('y')
    expect(elbowAxis('top', 'bottom')).toBe('y')
  })

  it('has no bend to move when the line has a single corner, or goes round', () => {
    expect(elbowAxis('right', 'top')).toBeNull()
    expect(elbowAxis('right', 'right')).toBeNull()
  })
})

describe('elbowFraction', () => {
  const start = { x: 0, y: 0 }
  const end = { x: 200, y: 100 }

  it('is how far along the line the pointer is, across for a sideways bend', () => {
    expect(elbowFraction('x', start, end, { x: 50, y: 999 })).toBe(0.25)
  })

  it('is how far along the line the pointer is, down for an up and down bend', () => {
    expect(elbowFraction('y', start, end, { x: 999, y: 75 })).toBe(0.75)
  })

  it('stays between the two boxes', () => {
    expect(elbowFraction('x', start, end, { x: -500, y: 0 })).toBe(0)
    expect(elbowFraction('x', start, end, { x: 900, y: 0 })).toBe(1)
  })

  it('has no answer when the two ends are level with each other', () => {
    expect(elbowFraction('x', { x: 10, y: 0 }, { x: 10, y: 100 }, { x: 10, y: 50 })).toBeNull()
  })
})

describe('elbowFraction with a grid', () => {
  it('snaps the pointer to the grid first', () => {
    expect(elbowFraction('x', { x: 0, y: 0 }, { x: 200, y: 100 }, { x: 57, y: 0 }, 20)).toBe(0.3)
  })

  it('does not snap when there is no grid', () => {
    expect(elbowFraction('x', { x: 0, y: 0 }, { x: 200, y: 100 }, { x: 50, y: 0 })).toBe(0.25)
  })
})

describe('dragMode', () => {
  it('waits until the pointer has moved a little', () => {
    expect(dragMode('x', { x: 2, y: 3 }, 6)).toBeNull()
  })

  it('moves the bend when the drag is across the moving part, and slides the ends when it is along it', () => {
    expect(dragMode('x', { x: 20, y: 4 }, 6)).toBe('across')
    expect(dragMode('x', { x: 4, y: 20 }, 6)).toBe('along')
    expect(dragMode('y', { x: 20, y: 4 }, 6)).toBe('along')
    expect(dragMode('y', { x: 4, y: 20 }, 6)).toBe('across')
  })
})
