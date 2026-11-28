/* =========================
   What is on screen
   ========================= */

type Box = { x: number; y: number; width: number; height: number }

// Whether a box is wholly inside the part of the diagram that is on screen, with a little room to spare at the edges.
// Choosing something that is already in view should not move the view.
export function isInView(box: Box, view: Box, margin = 8): boolean {
  return box.x >= view.x + margin && box.y >= view.y + margin && box.x + box.width <= view.x + view.width - margin && box.y + box.height <= view.y + view.height - margin
}
