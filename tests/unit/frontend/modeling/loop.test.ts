import { describe, expect, it } from 'vitest'
import type { Anchor } from '../../../../shared/schema'
import { LABEL_CLEAR, LABEL_GAP, LOOP_FROM, LOOP_REACH, LOOP_TO, loopLabelAt, loopLabelPlace, loopRoute } from '../../../../frontend/modeling/loop'
import type { Point, Rect } from '../../../../frontend/modeling/anchors'


/* =========================
   The route of a line from a box to itself
   ========================= */

const box: Rect = { x: 100, y: 100, width: 200, height: 100 }
const SIDES = ['top', 'right', 'bottom', 'left'] as const

// Whether a point is inside the box, not on its edge.
const inside = (p: Point) => p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height

// Points along every part of the route, to see that none goes through the box.
const along = (route: Point[]) =>
  route.slice(1).flatMap((b, i) => {
    const a = route[i]
    return Array.from({ length: 21 }, (_, t) => ({ x: a.x + ((b.x - a.x) * t) / 20, y: a.y + ((b.y - a.y) * t) / 20 }))
  })

describe('loopRoute', () => {
  it('goes from the first cross out of the box, round a corner, and in to the second', () => {
    const route = loopRoute(box, LOOP_FROM, LOOP_TO)
    expect(route).toEqual([
      { x: 300, y: 125 }, // On the right side, a quarter of the way down.
      { x: 330, y: 125 },
      { x: 330, y: 70 }, // Outside the corner of the box.
      { x: 250, y: 70 },
      { x: 250, y: 100 }, // On the top, three quarters of the way across.
    ])
  })

  it('has only right angles, for every pair of crosses', () => {
    for (const a of SIDES)
      for (const b of SIDES)
        for (const offsets of [[0.25, 0.75], [0.5, 0.5], [0.75, 0.25]]) {
          const route = loopRoute(box, { side: a, offset: offsets[0] }, { side: b, offset: offsets[1] })
          route.slice(1).forEach((p, i) => expect(p.x === route[i].x || p.y === route[i].y, `${a} to ${b}`).toBe(true))
        }
  })

  it('never goes through the box, for every pair of crosses', () => {
    for (const a of SIDES)
      for (const b of SIDES) {
        const route = loopRoute(box, { side: a, offset: 0.25 }, { side: b, offset: 0.75 })
        expect(along(route).some(inside), `${a} to ${b}`).toBe(false)
      }
  })

  it('goes out of a side that both ends are on, and back in, as a U', () => {
    const route = loopRoute(box, { side: 'right', offset: 0.25 }, { side: 'right', offset: 0.75 })
    expect(route).toEqual([{ x: 300, y: 125 }, { x: 300 + LOOP_REACH, y: 125 }, { x: 300 + LOOP_REACH, y: 175 }, { x: 300, y: 175 }])
  })

  it('goes round the box when the crosses are on opposite sides', () => {
    const across = loopRoute(box, { side: 'right', offset: 0.5 }, { side: 'left', offset: 0.5 })
    expect(across.some((p) => p.y === 100 - LOOP_REACH)).toBe(true) // Over the top.
    const down = loopRoute(box, { side: 'top', offset: 0.5 }, { side: 'bottom', offset: 0.5 })
    expect(down.some((p) => p.x === 300 + LOOP_REACH)).toBe(true) // Down the right side.
  })

  it('keeps the same reach on every side', () => {
    for (const side of SIDES) {
      const anchor: Anchor = { side, offset: 0.5 }
      const route = loopRoute(box, anchor, { side, offset: 0.75 })
      const out = Math.max(Math.abs(route[1].x - route[0].x), Math.abs(route[1].y - route[0].y))
      expect(out).toBe(LOOP_REACH)
    }
  })

  it('can be made to reach further', () => {
    const route = loopRoute(box, LOOP_FROM, LOOP_TO, 50)
    expect(route[2]).toEqual({ x: 350, y: 50 })
  })

  it('does not change the box or the crosses it is given', () => {
    const copy = structuredClone({ box, LOOP_FROM, LOOP_TO })
    loopRoute(box, LOOP_FROM, LOOP_TO)
    expect({ box, LOOP_FROM, LOOP_TO }).toEqual(copy)
  })
})

describe('a loop whose two ends are on the same cross', () => {
  it('is still a loop with a width, and not a flat line', () => {
    for (const side of SIDES) {
      const same: Anchor = { side, offset: 0.5 }
      const route = loopRoute(box, same, same)
      expect(route[0]).not.toEqual(route[route.length - 1]) // The two ends are not on one point.
      expect(route.length).toBeGreaterThanOrEqual(4)
      expect(along(route).some(inside), side).toBe(false)
      route.slice(1).forEach((p, i) => expect(p.x === route[i].x || p.y === route[i].y).toBe(true))
    }
  })

  it('keeps both ends on the side they are on, and on the box', () => {
    const route = loopRoute(box, { side: 'right', offset: 0.25 }, { side: 'right', offset: 0.25 })
    expect(route[0].x).toBe(300)
    expect(route[route.length - 1].x).toBe(300)
    expect(route[0].y).not.toBe(route[route.length - 1].y)
  })

  it('leaves two different crosses alone', () => {
    expect(loopRoute(box, { side: 'right', offset: 0.25 }, { side: 'right', offset: 0.75 })[0]).toEqual({ x: 300, y: 125 })
  })
})

describe('loopLabelAt', () => {
  it('is outside the box, for every pair of crosses', () => {
    for (const a of SIDES)
      for (const b of SIDES) {
        const route = loopRoute(box, { side: a, offset: 0.25 }, { side: b, offset: 0.75 })
        expect(inside(loopLabelAt(route)), `${a} to ${b}`).toBe(false)
      }
  })

  it('is in the middle of the part that is furthest out', () => {
    expect(loopLabelAt(loopRoute(box, LOOP_FROM, LOOP_TO))).toEqual({ x: 290, y: 70 })
    const u = loopRoute(box, { side: 'right', offset: 0.25 }, { side: 'right', offset: 0.75 })
    expect(loopLabelAt(u)).toEqual({ x: 330, y: 150 })
  })
})


describe('loopLabelPlace', () => {
  const half = { x: 20, y: 7 }

  it('is the middle of the part that is furthest out, moved out by half its own size and a gap, so the name sits beside the line and not on it', () => {
    const top = loopLabelPlace(loopRoute(box, LOOP_FROM, LOOP_TO), box, [], half)
    expect(top).toEqual({ x: 290, y: 70 - (half.y + LABEL_GAP) })
    const u = loopRoute(box, { side: 'right', offset: 0.25 }, { side: 'right', offset: 0.75 })
    expect(loopLabelPlace(u, box, [], half)).toEqual({ x: 330 + half.x + LABEL_GAP, y: 150 })
  })

  it('is further from the box than the line is, and stays outside it, for every pair of crosses', () => {
    for (const a of SIDES)
      for (const b of SIDES) {
        const route = loopRoute(box, { side: a, offset: 0.25 }, { side: b, offset: 0.75 })
        const on = loopLabelAt(route)
        const place = loopLabelPlace(route, box, [], half)
        expect(inside(place), `${a} to ${b}`).toBe(false)
        expect(Math.hypot(place.x - on.x, place.y - on.y), `${a} to ${b}`).toBeGreaterThanOrEqual(half.y + LABEL_GAP)
        const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        expect(Math.hypot(place.x - middle.x, place.y - middle.y), `${a} to ${b}`).toBeGreaterThan(Math.hypot(on.x - middle.x, on.y - middle.y))
      }
  })

  it('keeps clear of the line beside a part that goes up and down, however wide the name is', () => {
    const u = loopRoute(box, { side: 'right', offset: 0.25 }, { side: 'right', offset: 0.75 })
    const wide = loopLabelPlace(u, box, [], { x: 50, y: 7 })
    expect(wide.x - 330).toBeGreaterThanOrEqual(50 + LABEL_GAP)
  })
})

describe('loopLabelPlace, with numbers at the ends', () => {
  const half = { x: 20, y: 7 }
  const route = loopRoute(box, LOOP_FROM, LOOP_TO)
  const usual = loopLabelPlace(route, box, [], half)
  const away = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)

  it('stays where it is when the numbers are clear of it', () => {
    expect(loopLabelPlace(route, box, [{ x: 100, y: 100 }, { x: 300, y: 125 }], half)).toEqual(usual)
  })

  it('moves to a place that is clear of a number that is too near, beside its own line', () => {
    const number = { x: usual.x + 5, y: usual.y + 8 }
    const place = loopLabelPlace(route, box, [number], half)
    expect(place).not.toEqual(usual)
    expect(away(place, number)).toBeGreaterThanOrEqual(LABEL_CLEAR)
    expect(inside(place)).toBe(false)
    const reach = Math.max(half.x, half.y) + LABEL_GAP + 12 + 0.001
    const near = route.slice(1).some((b, i) => {
      const a = route[i]
      const t = Math.max(0, Math.min(1, ((place.x - a.x) * (b.x - a.x) + (place.y - a.y) * (b.y - a.y)) / (Math.hypot(b.x - a.x, b.y - a.y) ** 2 || 1)))
      return away(place, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }) <= reach
    })
    expect(near).toBe(true)
  })

  it('is outside the box for every pair of crosses, with a number at each end', () => {
    for (const a of SIDES)
      for (const b of SIDES) {
        const r = loopRoute(box, { side: a, offset: 0.25 }, { side: b, offset: 0.75 })
        const place = loopLabelPlace(r, box, [r[0], r[r.length - 1]], half)
        expect(inside(place), `${a} to ${b}`).toBe(false)
      }
  })
})
