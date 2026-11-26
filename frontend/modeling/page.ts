/* =========================
   Page
   ========================= */

// The canvas is a sheet of paper, A4 landscape, that grows by whole pages when the content needs more room.

export const PAGE = { width: 1123, height: 794 }

// Lines are drawn every 40 units at normal zoom.
export const GRID = 40

type Rect = { x: number; y: number; width: number; height: number }

// The pages that cover every rectangle, with at least one page.
export function pageBounds(rects: Rect[]): Rect {
  if (rects.length === 0) return { x: 0, y: 0, ...PAGE }
  const left = Math.min(...rects.map((r) => r.x))
  const top = Math.min(...rects.map((r) => r.y))
  const right = Math.max(...rects.map((r) => r.x + r.width))
  const bottom = Math.max(...rects.map((r) => r.y + r.height))
  const span = (low: number, high: number, size: number) => {
    const start = Math.floor(low / size) * size
    return { start, length: Math.max(1, Math.ceil((high - start) / size)) * size }
  }
  const x = span(left, right, PAGE.width)
  const y = span(top, bottom, PAGE.height)
  return { x: x.start, y: y.start, width: x.length, height: y.length }
}

// The distance between grid lines in diagram units. It doubles or halves as you zoom, so the squares on
// screen stay a similar size, like the grid in draw.io.
export function gridStep(zoom: number) {
  let step = GRID
  while (step * zoom < 20) step *= 2
  while (step * zoom >= 80 && step > 10) step /= 2
  return step
}
