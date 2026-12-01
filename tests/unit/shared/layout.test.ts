import { describe, expect, it } from 'vitest'
import { layoutBoxes } from '../../../shared/layout'
import type { LayoutBox, LayoutEdge } from '../../../shared/layout'


/* =========================
   Helpers
   ========================= */

const box = (id: string, width = 160, height = 80): LayoutBox => ({ id, width, height })
const edge = (from: string, to: string): LayoutEdge => ({ from, to })

// A repeatable run of numbers, so a graph that fails can be made again.
const random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32

const overlaps = (boxes: LayoutBox[], places: Record<string, { x: number; y: number }>) =>
  boxes.some((a, i) =>
    boxes.slice(i + 1).some((b) => {
      const p = places[a.id]
      const q = places[b.id]
      return p.x < q.x + b.width && q.x < p.x + a.width && p.y < q.y + b.height && q.y < p.y + a.height
    }),
  )

const graph = (n: number, edgeCount: number, seed: number) => {
  const r = random(seed)
  const boxes = Array.from({ length: n }, (_, i) => box(`b${i}`, 100 + Math.floor(r() * 25) * 7, 30 + Math.floor(r() * 30) * 7))
  const edges = Array.from({ length: edgeCount }, () => edge(`b${Math.floor(r() * n)}`, `b${Math.floor(r() * n)}`))
  return { boxes, edges }
}


/* =========================
   Layout
   ========================= */

describe('layoutBoxes', () => {
  it('puts the box an edge leaves above the box it reaches, top to bottom', () => {
    const places = layoutBoxes([box('a'), box('b')], [edge('a', 'b')], 'TB')!
    expect(places.a.y).toBeLessThan(places.b.y)
  })

  it('puts the box an edge leaves to the left of the box it reaches, left to right', () => {
    const places = layoutBoxes([box('a'), box('b')], [edge('a', 'b')], 'LR')!
    expect(places.a.x).toBeLessThan(places.b.x)
  })

  it('starts at the top left corner, with every place on the grid', () => {
    const { boxes, edges } = graph(30, 40, 5)
    const places = layoutBoxes(boxes, edges, 'TB')!
    const all = Object.values(places)
    expect(Math.min(...all.map((p) => p.x))).toBe(0)
    expect(Math.min(...all.map((p) => p.y))).toBe(0)
    for (const p of all) {
      expect(p.x % 10).toBe(0)
      expect(p.y % 10).toBe(0)
    }
  })

  it('never lets two boxes overlap, whatever their sizes, once the places are on the grid', () => {
    for (const [n, edgeCount, seed] of [[10, 12, 1], [50, 60, 2], [100, 120, 3], [60, 10, 4], [40, 90, 5]]) {
      const { boxes, edges } = graph(n, edgeCount, seed)
      for (const direction of ['TB', 'LR'] as const) {
        const places = layoutBoxes(boxes, edges, direction)!
        expect(Object.keys(places)).toHaveLength(n)
        expect(overlaps(boxes, places)).toBe(false)
      }
    }
  })

  it('copes with a circle of edges, an edge to itself, the same edge twice and boxes with no edge at all', () => {
    const boxes = [box('a'), box('b'), box('c'), box('d')]
    const places = layoutBoxes(boxes, [edge('a', 'b'), edge('b', 'c'), edge('c', 'a'), edge('a', 'a'), edge('a', 'b')], 'TB')!
    expect(Object.keys(places).sort()).toEqual(['a', 'b', 'c', 'd'])
    expect(overlaps(boxes, places)).toBe(false)
  })

  it('leaves out an edge to a box that is not there, instead of making a box for it', () => {
    const places = layoutBoxes([box('a'), box('b')], [edge('a', 'ghost'), edge('ghost', 'b')], 'TB')!
    expect(Object.keys(places).sort()).toEqual(['a', 'b'])
  })

  it('gives the same answer every time it is asked', () => {
    const { boxes, edges } = graph(40, 50, 9)
    expect(layoutBoxes(boxes, edges, 'LR')).toEqual(layoutBoxes(boxes, edges, 'LR'))
  })

  it('is nothing at all when there is nothing to place, and one box at the corner', () => {
    expect(layoutBoxes([], [], 'TB')).toEqual({})
    expect(layoutBoxes([box('a')], [], 'TB')).toEqual({ a: { x: 0, y: 0 } })
  })

  it('fails with nothing, so the diagram can be left as it is, when a size cannot be used', () => {
    expect(layoutBoxes([box('a', Number.NaN), box('b')], [edge('a', 'b')], 'TB')).toBeNull()
    expect(layoutBoxes([box('a', 160, Number.POSITIVE_INFINITY)], [], 'TB')).toBeNull()
  })

  it('keeps a gap between boxes in the same row or column', () => {
    const boxes = [box('a'), box('b'), box('c')]
    const places = layoutBoxes(boxes, [edge('a', 'b'), edge('a', 'c')], 'TB')!
    const row = [places.b, places.c].sort((p, q) => p.x - q.x)
    expect(row[1].x - (row[0].x + 160)).toBeGreaterThanOrEqual(30)
  })
})
