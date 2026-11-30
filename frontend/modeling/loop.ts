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
