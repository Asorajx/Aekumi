import { STEP } from './grid'


/* =========================
   Wireframe
   ========================= */

// The pure parts of working on a wireframe: the tree of parts, which part a box is inside, and where a dragged box lines up with the others.

export type Rect = { x: number; y: number; width: number; height: number }
export type Guides = { x: number[]; y: number[] }

// Every part under one part, at any depth, in the order they are found.
export function descendants(parents: Record<string, string | null | undefined>, id: string): string[] {
  const found: string[] = []
  const walk = (of: string) => {
    for (const [child, parent] of Object.entries(parents)) {
      if (parent === of) {
        found.push(child)
        walk(child)
      }
    }
  }
  walk(id)
  return found
}

const inside = (outer: Rect, inner: Rect) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height

// The container a box is inside: the smallest one that holds it wholly. A box is never inside itself or a part of itself, and only a container
// can hold others. Nothing is returned when no container holds it.
export function parentFor(box: Rect & { id: string }, containers: (Rect & { id: string })[], parents: Record<string, string | null | undefined>): string | null {
  const own = new Set([box.id, ...descendants(parents, box.id)])
  let best: (Rect & { id: string }) | null = null
  for (const c of containers) {
    if (own.has(c.id) || !inside(c, box)) continue
    if (!best || c.width * c.height < best.width * best.height) best = c
  }
  return best?.id ?? null
}

// The three places on one side of a box that can line up: its start, its middle and its end.
const points = (start: number, size: number) => [start, start + size / 2, start + size]

// Where a box goes along one side to line up with the others, within the distance asked for. A place off the grid is never used, so what is saved
// stays on it. It gives the new start, and the places of the lines that now line up.
function snapAlong(start: number, size: number, others: number[], near: number): { start: number; lines: number[] } {
  let best: number | null = null
  for (const mine of points(start, size)) {
    for (const theirs of others) {
      const move = theirs - mine
      if (Math.abs(move) > near || (start + move) % STEP !== 0) continue
      if (best === null || Math.abs(move) < Math.abs(best)) best = move
    }
  }
  const snapped = start + (best ?? 0)
  const lines = points(snapped, size).filter((mine) => others.some((theirs) => Math.abs(theirs - mine) < 0.5))
  return { start: snapped, lines: [...new Set(lines)] }
}

// A dragged box is moved onto the edges and middles of the other boxes when it is near them, along each side on its own.
export function alignGuides(moving: Rect, others: Rect[], near: number): { x: number; y: number; guides: Guides } {
  const across = snapAlong(moving.x, moving.width, others.flatMap((o) => points(o.x, o.width)), near)
  const down = snapAlong(moving.y, moving.height, others.flatMap((o) => points(o.y, o.height)), near)
  return { x: across.start, y: down.start, guides: { x: across.lines, y: down.lines } }
}
