import { useViewport } from '@xyflow/react'
import { gridStep } from './page'


/* =========================
   Sheet
   ========================= */

// The white page the diagram sits on, drawn under the nodes and moving with the view. The grid is
// inside the page only.
export default function Sheet({ page, grid }: { page: { x: number; y: number; width: number; height: number }; grid: boolean }) {
  const { x: tx, y: ty, zoom } = useViewport()
  const step = gridStep(zoom)
  const offset = (v: number) => ((((-v) % step) + step) % step) * zoom
  return (
    <div
      className="page"
      style={{ left: tx + page.x * zoom, top: ty + page.y * zoom, width: page.width * zoom, height: page.height * zoom }}
    >
      {grid && (
        <div
          className="page-grid"
          style={{ backgroundSize: `${step * zoom}px ${step * zoom}px`, backgroundPosition: `${offset(page.x)}px ${offset(page.y)}px` }}
        />
      )}
    </div>
  )
}
