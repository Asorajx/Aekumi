import { Graph, layout } from '@dagrejs/dagre'
import { onGrid } from './grid'


/* =========================
   Layout
   ========================= */

// The one place that lays out boxes. It is given boxes and the edges between them, and says where each box goes, or nothing when it cannot.
// Nothing else imports the layout library, so it can be replaced here alone.

export type LayoutBox = { id: string; width: number; height: number }
export type LayoutEdge = { from: string; to: string }
export type Direction = 'TB' | 'LR'
export type Place = { x: number; y: number }

// The room kept between boxes in the same row or column, and between one row or column and the next.
export const BOX_GAP = 40
export const RANK_GAP = 80

const usable = (value: number) => Number.isFinite(value) && value >= 0

const overlap = (boxes: LayoutBox[], places: Record<string, Place>) =>
  boxes.some((a, i) =>
    boxes.slice(i + 1).some((b) => {
      const p = places[a.id]
      const q = places[b.id]
      return p.x < q.x + b.width && q.x < p.x + a.width && p.y < q.y + b.height && q.y < p.y + a.height
    }),
  )

// Where each box goes, as its top left corner on the grid, with the top left of the whole group at 0, 0. The box an edge leaves is placed
// above (TB) or to the left of (LR) the box it reaches. An edge to a box that is not given, and an edge to the same box, are left out.
export function layoutBoxes(boxes: LayoutBox[], edges: LayoutEdge[], direction: Direction): Record<string, Place> | null {
  if (boxes.length === 0) return {}
  if (!boxes.every((b) => usable(b.width) && usable(b.height))) return null
  try {
    const graph = new Graph()
    graph.setGraph({ rankdir: direction, nodesep: BOX_GAP, ranksep: RANK_GAP, marginx: 0, marginy: 0 })
    graph.setDefaultEdgeLabel(() => ({}))
    for (const b of boxes) graph.setNode(b.id, { width: b.width, height: b.height })
    const known = new Set(boxes.map((b) => b.id))
    for (const e of edges) if (e.from !== e.to && known.has(e.from) && known.has(e.to)) graph.setEdge(e.from, e.to)
    layout(graph)

    const corners = boxes.map((b) => {
      const node = graph.node(b.id)
      return { id: b.id, x: node.x - b.width / 2, y: node.y - b.height / 2 }
    })
    if (!corners.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y))) return null
    const left = Math.min(...corners.map((c) => c.x))
    const top = Math.min(...corners.map((c) => c.y))
    const places = Object.fromEntries(corners.map((c) => [c.id, { x: onGrid(c.x - left), y: onGrid(c.y - top) }]))
    return overlap(boxes, places) ? null : places
  } catch {
    return null
  }
}
