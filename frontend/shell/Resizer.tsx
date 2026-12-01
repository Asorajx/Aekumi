import { useState } from 'react'


/* =========================
   Resizer
   ========================= */

// A draggable edge. It sits at the right edge of the sidebar, or with edge left at the left edge of a panel at the right of the window, which is made
// wider by dragging it to the left. Double-click resets it, and the arrow keys nudge it.
type Props = { width: number; onChange: (width: number) => void; min: number; max: number; initial: number; label: string; edge?: 'right' | 'left' }

export default function Resizer({ width, onChange, min, max, initial, label, edge = 'right' }: Props) {
  const [dragging, setDragging] = useState(false)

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
        setDragging(true)
      }}
      onPointerMove={(e) => {
        if (!dragging) return
        const box = e.currentTarget.parentElement!.getBoundingClientRect()
        onChange(edge === 'right' ? e.clientX - box.left : box.right - e.clientX)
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
