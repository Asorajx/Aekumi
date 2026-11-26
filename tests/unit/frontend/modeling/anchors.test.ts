import { describe, expect, it } from 'vitest'
import { centreOf, endpoints, facing, nearestOnEdge, pointOn } from '../../../../frontend/modeling/anchors'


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
