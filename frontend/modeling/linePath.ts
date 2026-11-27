import type { Point } from './anchors'


/* =========================
   Line path
   ========================= */

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

// A point on the way from one point to another, this far from the first.
const towards = (from: Point, to: Point, by: number): Point => {
  const length = dist(from, to)
  return length === 0 ? from : { x: from.x + ((to.x - from.x) * by) / length, y: from.y + ((to.y - from.y) * by) / length }
}

// The path through the points, with each corner cut off a little by a curve.
export function roundedPath(points: Point[], radius: number): string {
  const at = (p: Point) => `${p.x},${p.y}`
  let path = `M${at(points[0])}`
  for (let i = 1; i < points.length - 1; i++) {
    const r = Math.min(radius, dist(points[i - 1], points[i]) / 2, dist(points[i], points[i + 1]) / 2)
    path += `L${at(towards(points[i], points[i - 1], r))}Q${at(points[i])} ${at(towards(points[i], points[i + 1], r))}`
  }
  return `${path}L${at(points[points.length - 1])}`
}

// Moves the two ends of a line in along their own parts, so the line stops short of the shapes at its ends. An end
// does not go past the corner of its part, and the result says how far each end really went.
export function trimEnds(points: Point[], start: number, end: number, corner = 3) {
  const last = points.length - 1
  let startBy = Math.max(0, Math.min(start, dist(points[0], points[1]) - corner))
  let endBy = Math.max(0, Math.min(end, dist(points[last], points[last - 1]) - corner))
  // On a line with one part, the two ends share it and must not cross.
  if (last === 1 && startBy + endBy > dist(points[0], points[1]) / 2) {
    const share = dist(points[0], points[1]) / 2 / (startBy + endBy)
    startBy *= share
    endBy *= share
  }
  const moved = [...points]
  moved[0] = towards(points[0], points[1], startBy)
  moved[last] = towards(points[last], points[last - 1], endBy)
  return { points: moved, start: startBy, end: endBy }
}
