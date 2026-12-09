import { describe, expect, it } from 'vitest'
import { alignGuides } from '../../../shared/wireframe'


const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })


/* =========================
   Alignment guides
   ========================= */

describe('alignGuides', () => {
  const other = { id: 'o', ...rect(200, 100, 100, 50) }

  it('snaps a box whose left edge is near the left edge of another, and says where the line is', () => {
    const g = alignGuides(rect(203, 300, 80, 40), [other], 6)
    expect(g.x).toBe(200)
    expect(g.guides.x).toEqual([200])
  })

  it('snaps centres to centres', () => {
    const g = alignGuides(rect(213, 300, 80, 40), [other], 6)
    expect(g.x).toBe(210)
    expect(g.guides.x).toEqual([250])
  })

  it('snaps the top and bottom edges as well, each way on its own', () => {
    const g = alignGuides(rect(500, 108, 80, 40), [other], 6)
    expect(g.x).toBe(500)
    expect(g.y).toBe(110)
    expect(g.guides.y).toEqual([150])
    expect(g.guides.x).toEqual([])
  })

  it('leaves a box alone that is further away than the distance asked for', () => {
    const g = alignGuides(rect(220, 300, 80, 40), [other], 6)
    expect(g.x).toBe(220)
    expect(g.guides.x).toEqual([300])
  })

  it('never lands off the grid, so an edge that is not on it is not used', () => {
    const odd = { id: 'o', ...rect(203, 100, 100, 50) }
    expect(alignGuides(rect(205, 300, 80, 40), [odd], 6).x).toBe(205)
  })

  it('does nothing with nothing to line up with', () => {
    expect(alignGuides(rect(33, 44, 80, 40), [], 6)).toEqual({ x: 33, y: 44, guides: { x: [], y: [] } })
  })
})
