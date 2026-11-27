import { centreOf } from './anchors'
import type { Rect } from './anchors'


/* =========================
   Tab order
   ========================= */

// Which box Tab goes to after the last field of the current one. It prefers a box that the current one points to,
// and otherwise the nearest box. Boxes that were already visited are skipped, so Tab does not bounce between two
// boxes, and once every box has been visited it starts over. It returns null when there is no other box.
export function nextBox(current: string, boxes: Record<string, Rect>, lines: { from: string; to: string }[], visited: string[]): string | null {
  const others = Object.keys(boxes).filter((id) => id !== current)
  if (others.length === 0) return null

  const unvisited = others.filter((id) => !visited.includes(id))
  const choices = unvisited.length > 0 ? unvisited : others
  const pointedTo = choices.filter((id) => lines.some((line) => line.from === current && line.to === id))

  const here = centreOf(boxes[current])
  const distance = (id: string) => {
    const there = centreOf(boxes[id])
    return Math.hypot(there.x - here.x, there.y - here.y)
  }
  const nearest = (ids: string[]) => ids.reduce((best, id) => (distance(id) < distance(best) ? id : best))

  return nearest(pointedTo.length > 0 ? pointedTo : choices)
}
