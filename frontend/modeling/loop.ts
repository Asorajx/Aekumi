import type { Anchor } from '../../shared/schema'
import { pointOn } from './anchors'
import type { Point, Rect } from './anchors'


/* =========================
   A line from a box to itself
   ========================= */

// How far a line from a box to itself reaches out of the box.
export const LOOP_REACH = 30

// Where such a line leaves and comes back when it has no crosses of its own: out of the right side near the top, and in at the top near the
// right, which is a loop round the top right corner.
export const LOOP_FROM: Anchor = { side: 'right', offset: 0.25 }
export const LOOP_TO: Anchor = { side: 'top', offset: 0.75 }

export const sameCross = (a: Anchor, b: Anchor) => a.side === b.side && a.offset === b.offset

// The cross for the second end of a loop when it would be on the same cross as the first: the next place along the same side, a quarter of
// the way one way or the other, so the loop is never a flat line. A cross that is already somewhere else is left as it is.
export const apartFrom = (from: Anchor, to: Anchor): Anchor => (sameCross(from, to) ? { side: to.side, offset: to.offset > 0.5 ? to.offset - 0.25 : to.offset + 0.25 } : to)

const OUT = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } }

// The corners of the line from one cross of a box out and back to another. It leaves at right angles to the side it is on, stays outside the
// box, and has only right angles. Both crosses on one side make a U. Crosses on sides that meet go round the corner they share. Crosses on
// opposite sides go round the box, over the top for left and right, and down the right side for top and bottom.
export function loopRoute(box: Rect, from: Anchor, first: Anchor, reach = LOOP_REACH): Point[] {
  const to = apartFrom(from, first)
  const start = pointOn(box, from)
  const end = pointOn(box, to)
  const a = OUT[from.side]
  const b = OUT[to.side]
  const outFrom = { x: start.x + a.x * reach, y: start.y + a.y * reach }
  const outTo = { x: end.x + b.x * reach, y: end.y + b.y * reach }
  if (from.side === to.side) return [start, outFrom, outTo, end]
  const horizontal = (side: Anchor['side']) => side === 'left' || side === 'right'
  if (horizontal(from.side) !== horizontal(to.side)) return [start, outFrom, horizontal(from.side) ? { x: outFrom.x, y: outTo.y } : { x: outTo.x, y: outFrom.y }, outTo, end]
  // Opposite sides.
  const round = horizontal(from.side) ? { y: box.y - reach } : { x: box.x + box.width + reach }
  return [start, outFrom, { ...outFrom, ...round }, { ...outTo, ...round }, outTo, end]
}

// Where the name of the line is written: in the middle of the part of it that is furthest out.
export function loopLabelAt(route: Point[]): Point {
  const parts = route.length - 1
  const a = route[Math.floor(parts / 2)]
  const b = route[Math.floor(parts / 2) + 1]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

// The name of a loop is moved out from the line by half its own size and this much more, so it sits beside the line and not on it. When the numbers at
// the ends are too near, it is moved this much further.
export const LABEL_GAP = 5
export const LABEL_MORE = 12

// How near the name may be to the middle of a number or a role at an end before it is moved.
export const LABEL_CLEAR = 36

// Where the name of the line is written, given half its width and half its height: beside the part of the line that is furthest out, moved out
// away from the box. When that is too near the numbers and roles at the ends, which are given as the places they are written at, it is moved
// further out, and then to another part of its own line, and the place that is clear is used, or the one that is furthest from them all.
export function loopLabelPlace(route: Point[], box: Rect, avoid: Point[] = [], half: Point = { x: 20, y: 7 }): Point {
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const beside = (a: Point, b: Point, more: number): Point => {
    const on = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    return a.y === b.y ? { x: on.x, y: on.y + Math.sign(on.y - middle.y) * (half.y + LABEL_GAP + more) } : { x: on.x + Math.sign(on.x - middle.x) * (half.x + LABEL_GAP + more), y: on.y }
  }
  const nearest = (p: Point) => Math.min(Infinity, ...avoid.map((a) => Math.hypot(a.x - p.x, a.y - p.y)))
  const parts = route.slice(0, -1).map((a, i) => ({ a, b: route[i + 1] })).filter(({ a, b }) => a.x !== b.x || a.y !== b.y)
  const furthest = Math.floor((route.length - 1) / 2)
  const ordered = [route[furthest], ...parts.map((p) => p.a).filter((a) => a !== route[furthest])].map((a) => parts.find((p) => p.a === a)!)
  const candidates = [0, LABEL_MORE].flatMap((more) => ordered.map(({ a, b }) => beside(a, b, more)))
  return candidates.find((p) => nearest(p) >= LABEL_CLEAR) ?? candidates.reduce((best, p) => (nearest(p) > nearest(best) ? p : best))
}
