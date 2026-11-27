import type { Anchor } from '../../shared/schema'
import type { Point } from './anchors'


/* =========================
   Elbow lines
   ========================= */

type Side = Anchor['side']

// An elbow line between opposite sides has one part in the middle that can be moved: sideways when the line goes
// from the left or right of a box, and up or down when it goes from the top or bottom. A line with one corner, or
// one that goes round a box, has nothing to move.
export function elbowAxis(from: Side, to: Side): 'x' | 'y' | null {
  if ((from === 'right' && to === 'left') || (from === 'left' && to === 'right')) return 'x'
  if ((from === 'bottom' && to === 'top') || (from === 'top' && to === 'bottom')) return 'y'
  return null
}

// How far out the outer part of a line is by default, and the least it can be moved in to.
export const OUTER = 20
const OUTER_LEAST = 10

// A line with both ends on the same side of their boxes goes out from them, along the outer part, and back in.
// This gives the way it goes out: along the y axis downwards or upwards, or along the x axis to the right or left.
export function outerSide(from: Side, to: Side): { axis: 'x' | 'y'; sign: 1 | -1 } | null {
  if (from !== to) return null
  return { axis: from === 'top' || from === 'bottom' ? 'y' : 'x', sign: from === 'bottom' || from === 'right' ? 1 : -1 }
}

// Where the outer part is on its axis, when it is this far beyond the end that is further out.
export function outerBend(axis: 'x' | 'y', sign: 1 | -1, start: Point, end: Point, offset: number): number {
  return sign > 0 ? Math.max(start[axis], end[axis]) + offset : Math.min(start[axis], end[axis]) - offset
}

// How far beyond the end that is further out the outer part is, when it is at this place.
export function outerOffset(axis: 'x' | 'y', sign: 1 | -1, start: Point, end: Point, place: number): number {
  const out = sign * (place - (sign > 0 ? Math.max(start[axis], end[axis]) : Math.min(start[axis], end[axis])))
  return Math.max(OUTER_LEAST, out)
}

// How far along the line the bend is for a pointer at this place: 0 at the first box, 1 at the second.
// With a grid, the pointer is moved to the nearest line of the grid first.
export function elbowFraction(axis: 'x' | 'y', start: Point, end: Point, pointer: Point, grid = 0): number | null {
  const span = end[axis] - start[axis]
  if (span === 0) return null
  const place = grid > 0 ? Math.round(pointer[axis] / grid) * grid : pointer[axis]
  return Math.min(1, Math.max(0, (place - start[axis]) / span))
}

// The three straight parts of an elbow line that can be grabbed: the part leaving the first box, the moving part
// in the middle, and the part reaching the second box. The bend is where the moving part is, on the axis. A part
// with no length is left out.
export function elbowSegments(axis: 'x' | 'y', start: Point, end: Point, bend: number) {
  const first = axis === 'x' ? { x: bend, y: start.y } : { x: start.x, y: bend }
  const last = axis === 'x' ? { x: bend, y: end.y } : { x: end.x, y: bend }
  const parts = [
    { part: 'from' as const, a: start, b: first },
    { part: 'middle' as const, a: first, b: last },
    { part: 'to' as const, a: last, b: end },
  ]
  return parts.filter((s) => s.a.x !== s.b.x || s.a.y !== s.b.y)
}

// The corners of a path that has rounded corners, as the smooth step line draws it. Each corner is drawn as a curve
// whose control point is the corner itself.
export function pathCorners(path: string): Point[] {
  return [...path.matchAll(/Q\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }))
}

// What a drag of the handle does, decided once the pointer has moved a little: moving across the moving part of
// the line moves the bend, and moving along it slides the ends to other crosses. A drag does one or the other.
export function dragMode(axis: 'x' | 'y', moved: Point, threshold: number): 'across' | 'along' | null {
  if (Math.hypot(moved.x, moved.y) < threshold) return null
  const across = axis === 'x' ? Math.abs(moved.x) : Math.abs(moved.y)
  const along = axis === 'x' ? Math.abs(moved.y) : Math.abs(moved.x)
  return across >= along ? 'across' : 'along'
}
