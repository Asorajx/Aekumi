import { useRef, useState } from 'react'


/* =========================
   Resizer
   ========================= */

// A draggable edge. It sits at the right edge of the sidebar, or with edge left at the left edge of a panel at the right of the window, which is made
// wider by dragging it to the left. Double-click resets it, and the arrow keys nudge it.
type Props = { width: number; onChange: (width: number) => void; min: number; max: number; initial: number; label: string; edge?: 'right' | 'left' }

export default function Resizer({ width, onChange, min, max, initial, label, edge = 'right' }: Props) {
  const [dragging, setDragging] = useState(false)
  const grab = useRef(0) // How far from the edge the pointer was when it took hold, so the edge does not jump to it.

  // The distance of the pointer from the far side. A panel at the right is measured from its own edge, so a gap around it does not count as part of its width.
  const measure = (e: React.PointerEvent<HTMLElement>) => {
    const box = (edge === 'left' ? e.currentTarget.nextElementSibling : null)?.getBoundingClientRect() ?? e.currentTarget.parentElement!.getBoundingClientRect()
    return edge === 'right' ? e.clientX - box.left : box.right - e.clientX
  }

  return (
    <div
      className={`resizer${dragging ? ' dragging' : ''}`}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        grab.current = measure(e) - width
        setDragging(true)
      }}
      onPointerMove={(e) => {
        if (!dragging) return
        onChange(measure(e) - grab.current)
      }}
      onPointerUp={() => setDragging(false)}
      onDoubleClick={() => onChange(initial)}
      onKeyDown={(e) => {
        const grow = edge === 'right' ? 'ArrowRight' : 'ArrowLeft'
        const shrink = edge === 'right' ? 'ArrowLeft' : 'ArrowRight'
        if (e.key === shrink) onChange(width - 16)
        else if (e.key === grow) onChange(width + 16)
        else return
        e.preventDefault()
      }}
    />
  )
}
