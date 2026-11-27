import { describe, expect, it } from 'vitest'
import { dragMode, elbowAxis, elbowFraction, elbowSegments, outerBend, outerOffset, outerSide, pathCorners } from '../../../../frontend/modeling/elbow'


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

describe('elbowSegments', () => {
  const start = { x: 0, y: 0 }
  const end = { x: 100, y: 50 }

  it('has a part leaving each box and a moving part between, for a sideways bend', () => {
    expect(elbowSegments('x', start, end, 40)).toEqual([
      { part: 'from', a: { x: 0, y: 0 }, b: { x: 40, y: 0 } },
      { part: 'middle', a: { x: 40, y: 0 }, b: { x: 40, y: 50 } },
      { part: 'to', a: { x: 40, y: 50 }, b: { x: 100, y: 50 } },
    ])
  })

  it('has the same parts for an up and down bend', () => {
    expect(elbowSegments('y', start, end, 20)).toEqual([
      { part: 'from', a: { x: 0, y: 0 }, b: { x: 0, y: 20 } },
      { part: 'middle', a: { x: 0, y: 20 }, b: { x: 100, y: 20 } },
      { part: 'to', a: { x: 100, y: 20 }, b: { x: 100, y: 50 } },
    ])
  })

  it('leaves out a part with no length', () => {
    expect(elbowSegments('x', start, { x: 100, y: 0 }, 0).map((s) => s.part)).toEqual(['to'])
  })
})

describe('outerSide', () => {
  it('is the direction the line goes out when both ends are on the same side', () => {
    expect(outerSide('bottom', 'bottom')).toEqual({ axis: 'y', sign: 1 })
    expect(outerSide('top', 'top')).toEqual({ axis: 'y', sign: -1 })
    expect(outerSide('right', 'right')).toEqual({ axis: 'x', sign: 1 })
    expect(outerSide('left', 'left')).toEqual({ axis: 'x', sign: -1 })
  })

  it('has no outer part when the sides differ', () => {
    expect(outerSide('bottom', 'top')).toBeNull()
    expect(outerSide('right', 'bottom')).toBeNull()
  })
})

describe('outerBend and outerOffset', () => {
  const start = { x: 0, y: 100 }
  const end = { x: 80, y: 160 }

  it('puts the outer part beyond the end that is further out', () => {
    expect(outerBend('y', 1, start, end, 20)).toBe(180)
    expect(outerBend('y', -1, start, end, 20)).toBe(80)
  })

  it('is the distance from the further end to the place, never less than the least', () => {
    expect(outerOffset('y', 1, start, end, 200)).toBe(40)
    expect(outerOffset('y', -1, start, end, 60)).toBe(40)
    expect(outerOffset('y', 1, start, end, 100)).toBe(10)
  })
})

describe('pathCorners', () => {
  it('finds the corners of a line with rounded corners', () => {
    expect(pathCorners('M100 100L 100,197Q 100,200 103,200L200 200')).toEqual([{ x: 100, y: 200 }])
    expect(pathCorners('M0 0L 17,0Q 20,0 20,3L 20,77Q 20,80 17,80L 53,80Q 50,80 50,83L50 100')).toHaveLength(3)
  })

  it('finds none in a straight line', () => {
    expect(pathCorners('M1,2L3,4')).toEqual([])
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
