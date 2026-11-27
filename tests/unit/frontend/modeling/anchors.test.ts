import { describe, expect, it } from 'vitest'
import { anchorFromHandle, centreOf, endpoints, facing, nearestOnEdge, pointOn, spreadEnds } from '../../../../frontend/modeling/anchors'


/* =========================
   Fixtures
   ========================= */

// A 100 by 60 node with its top left corner at the origin.
const node = { x: 0, y: 0, width: 100, height: 60 }
const at = (x: number, y: number) => ({ x, y })


/* =========================
   Tests
   ========================= */

describe('pointOn', () => {
  it('finds the point for an anchor on each side', () => {
    expect(pointOn(node, { side: 'top', offset: 0.5 })).toEqual(at(50, 0))
    expect(pointOn(node, { side: 'bottom', offset: 0.25 })).toEqual(at(25, 60))
    expect(pointOn(node, { side: 'left', offset: 0.5 })).toEqual(at(0, 30))
    expect(pointOn(node, { side: 'right', offset: 0.75 })).toEqual(at(100, 45))
  })
})

describe('facing', () => {
  it('uses the side that faces the other node', () => {
    expect(facing(node, at(400, 30)).side).toBe('right')
    expect(facing(node, at(-300, 30)).side).toBe('left')
    expect(facing(node, at(50, 300)).side).toBe('bottom')
    expect(facing(node, at(50, -300)).side).toBe('top')
  })

  it('switches side as the other node moves round, so a line follows the edge', () => {
    const sides = [at(400, 30), at(50, 300), at(-300, 30), at(50, -300)].map((p) => facing(node, p).side)
    expect(sides).toEqual(['right', 'bottom', 'left', 'top'])
  })

  it('picks the anchor point nearest to where the line leaves', () => {
    expect(facing(node, at(400, 30)).offset).toBe(0.5) // Straight across.
    expect(facing(node, at(400, -200)).side).toBe('top') // Mostly upward, so it leaves from the top.
    expect(facing(node, at(200, 90))).toEqual({ side: 'right', offset: 0.75 }) // Leaves the right side low down.
  })

  it('faces a point straight above or below the centre', () => {
    expect(facing(node, centreOf(node))).toEqual({ side: 'right', offset: 0.5 })
  })
})

describe('nearestOnEdge', () => {
  it('places an anchor anywhere along the nearest side, not only at the anchor points', () => {
    expect(nearestOnEdge(node, at(30, -20))).toEqual({ side: 'top', offset: 0.3 })
    expect(nearestOnEdge(node, at(130, 12))).toEqual({ side: 'right', offset: 0.2 })
  })

  it('moves a point inside the node out to the nearest edge', () => {
    expect(nearestOnEdge(node, at(90, 30))).toEqual({ side: 'right', offset: 0.5 })
    expect(nearestOnEdge(node, at(40, 5))).toEqual({ side: 'top', offset: 0.4 })
  })
})

describe('endpoints', () => {
  const far = { x: 500, y: 0, width: 100, height: 60 }

  it('lets both ends face each other when neither has its own anchor', () => {
    expect(endpoints(node, far, null, null)).toEqual({ from: { side: 'right', offset: 0.5 }, to: { side: 'left', offset: 0.5 } })
  })

  it('keeps an end the user placed, and makes the other end face it', () => {
    const placed = { side: 'bottom' as const, offset: 0.9 }
    const result = endpoints(node, far, null, placed)
    expect(result.to).toEqual(placed)
    expect(result.from.side).toBe('right')
  })
})


describe('spreadEnds', () => {
  const box = (x: number, y: number) => ({ x, y, width: 100, height: 60 })
  const line = (id: string, fromId: string, from: typeof node, toId: string, to: typeof node, own: object = {}) => ({ id, fromId, from, toId, to, ...own })

  it('leaves a single line where it is', () => {
    expect(spreadEnds([line('1', 'a', box(0, 0), 'b', box(400, 0))])).toEqual({})
  })

  it('spreads lines that end on the same side of a box, so they do not lie on top of each other', () => {
    const result = spreadEnds([line('1', 'a', box(0, 0), 'b', box(400, 0)), line('2', 'c', box(0, 200), 'b', box(400, 0))])
    expect(result['1'].to).toBeCloseTo(1 / 3)
    expect(result['2'].to).toBeCloseTo(2 / 3)
  })

  it('puts the line from the box that is higher up above the other, so the lines do not cross', () => {
    const result = spreadEnds([line('1', 'c', box(0, 200), 'b', box(400, 0)), line('2', 'a', box(0, 0), 'b', box(400, 0))])
    expect(result['2'].to).toBeLessThan(result['1'].to!)
  })

  it('spreads both ends of lines between the same two boxes', () => {
    const result = spreadEnds([line('1', 'a', box(0, 0), 'b', box(400, 0)), line('2', 'a', box(0, 0), 'b', box(400, 0))])
    expect(result['1']).toEqual({ from: 1 / 3, to: 1 / 3 })
    expect(result['2']).toEqual({ from: 2 / 3, to: 2 / 3 })
  })

  it('leaves out an end that was placed by hand', () => {
    const own = { toAnchor: { side: 'left' as const, offset: 0.9 } }
    expect(spreadEnds([line('1', 'a', box(0, 0), 'b', box(400, 0), own), line('2', 'c', box(0, 200), 'b', box(400, 0))])).toEqual({})
  })

  it('does not spread lines that end on different sides', () => {
    expect(spreadEnds([line('1', 'a', box(0, 0), 'b', box(400, 0)), line('2', 'c', box(400, -300), 'b', box(400, 0))])).toEqual({})
  })
})


describe('anchorFromHandle', () => {
  it('reads the side and place of a cross', () => {
    expect(anchorFromHandle('top-0.25')).toEqual({ side: 'top', offset: 0.25 })
    expect(anchorFromHandle('left-0.5')).toEqual({ side: 'left', offset: 0.5 })
  })

  it('reads an arrow as the middle of its side', () => {
    expect(anchorFromHandle('arrow-right')).toEqual({ side: 'right', offset: 0.5 })
  })

  it('has no anchor when there is no handle, or it is not one of ours', () => {
    expect(anchorFromHandle(null)).toBeNull()
    expect(anchorFromHandle(undefined)).toBeNull()
    expect(anchorFromHandle('something-else')).toBeNull()
  })
})
