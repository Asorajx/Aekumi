import { onGrid } from './grid'


/* =========================
   Align and distribute
   ========================= */

// A box as it is drawn: where it is, and the size it has.
export type Box = { id: string; x: number; y: number; width: number; height: number }
export type Move = { id: string; x: number; y: number }
export type Alignment = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom'

// Positions are saved on the grid, so a box whose size is not a whole number of steps can end up half a step from where its edge or
// centre should be.

// Where each box goes to line up with the others. The size of each box is used, so edges and centres line up, and not just corners.
export function align(boxes: Box[], how: Alignment): Move[] {
  const left = Math.min(...boxes.map((b) => b.x))
  const right = Math.max(...boxes.map((b) => b.x + b.width))
  const top = Math.min(...boxes.map((b) => b.y))
  const bottom = Math.max(...boxes.map((b) => b.y + b.height))
  return boxes.map((b) => {
    if (how === 'left') return { id: b.id, x: onGrid(left), y: b.y }
    if (how === 'right') return { id: b.id, x: onGrid(right - b.width), y: b.y }
    if (how === 'centre') return { id: b.id, x: onGrid((left + right) / 2 - b.width / 2), y: b.y }
    if (how === 'top') return { id: b.id, x: b.x, y: onGrid(top) }
    if (how === 'bottom') return { id: b.id, x: b.x, y: onGrid(bottom - b.height) }
    return { id: b.id, x: b.x, y: onGrid((top + bottom) / 2 - b.height / 2) }
  })
}

// Where each box goes to leave the same gap between one box and the next. The first and last box stay where they are. The boxes
// are taken in the order they lie in. Fewer than three are left as they are.
export function distribute(boxes: Box[], direction: 'horizontal' | 'vertical'): Move[] {
  const across = direction === 'horizontal'
  const start = (b: Box) => (across ? b.x : b.y)
  const size = (b: Box) => (across ? b.width : b.height)
  const order = [...boxes].sort((a, b) => start(a) - start(b))
  const places = new Map(boxes.map((b) => [b.id, start(b)]))
  if (boxes.length >= 3) {
    const last = order[order.length - 1]
    const gap = (start(last) + size(last) - start(order[0]) - order.reduce((sum, b) => sum + size(b), 0)) / (order.length - 1)
    let next = start(order[0])
    for (const b of order) {
      places.set(b.id, onGrid(next))
      next += size(b) + gap
    }
  }
  return boxes.map((b) => (across ? { id: b.id, x: places.get(b.id)!, y: b.y } : { id: b.id, x: b.x, y: places.get(b.id)! }))
}
