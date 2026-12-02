/* =========================
   Where a tooltip goes
   ========================= */

type Box = { x: number; y: number; width: number; height: number }
type Size = { width: number; height: number }

// How far a tooltip is from the thing it is about, and from the edge of the window.
const GAP = 6
const MARGIN = 8

const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), Math.max(low, high))

// Below the thing, in the middle of it, or above it when there is no room below. It never goes outside the window, and takes the side with
// more room when neither side has enough.
export function placeTooltip(anchor: Box, size: Size, view: Size): { x: number; y: number; placement: 'below' | 'above' } {
  const x = clamp(anchor.x + anchor.width / 2 - size.width / 2, MARGIN, view.width - size.width - MARGIN)
  const below = anchor.y + anchor.height + GAP
  const above = anchor.y - GAP - size.height
  const fitsBelow = below + size.height <= view.height - MARGIN
  const fitsAbove = above >= MARGIN
  const placement = fitsBelow || (!fitsAbove && view.height - (anchor.y + anchor.height) >= anchor.y) ? 'below' : 'above'
  return { x, y: clamp(placement === 'below' ? below : above, MARGIN, view.height - size.height - MARGIN), placement }
}
