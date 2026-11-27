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

// How far along the line the bend is for a pointer at this place: 0 at the first box, 1 at the second.
// With a grid, the pointer is moved to the nearest line of the grid first.
export function elbowFraction(axis: 'x' | 'y', start: Point, end: Point, pointer: Point, grid = 0): number | null {
  const span = end[axis] - start[axis]
  if (span === 0) return null
  const place = grid > 0 ? Math.round(pointer[axis] / grid) * grid : pointer[axis]
  return Math.min(1, Math.max(0, (place - start[axis]) / span))
}

// What a drag of the handle does, decided once the pointer has moved a little: moving across the moving part of
// the line moves the bend, and moving along it slides the ends to other crosses. A drag does one or the other.
export function dragMode(axis: 'x' | 'y', moved: Point, threshold: number): 'across' | 'along' | null {
  if (Math.hypot(moved.x, moved.y) < threshold) return null
  const across = axis === 'x' ? Math.abs(moved.x) : Math.abs(moved.y)
  const along = axis === 'x' ? Math.abs(moved.y) : Math.abs(moved.x)
  return across >= along ? 'across' : 'along'
}
