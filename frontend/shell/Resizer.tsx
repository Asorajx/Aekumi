import { useState } from 'react'
import { SIDEBAR } from '../core/viewSettings'


/* =========================
   Resizer
   ========================= */

type Props = { width: number; onChange: (width: number) => void }

// The draggable edge of the sidebar. Double-click resets it, and the arrow keys nudge it.
export default function Resizer({ width, onChange }: Props) {
  const [dragging, setDragging] = useState(false)

  return (
    <div
      className={`resizer${dragging ? ' dragging' : ''}`}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-valuenow={width}
      aria-valuemin={SIDEBAR.min}
      aria-valuemax={SIDEBAR.max}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        setDragging(true)
      }}
      onPointerMove={(e) => dragging && onChange(e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left)}
      onPointerUp={() => setDragging(false)}
      onDoubleClick={() => onChange(SIDEBAR.default)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onChange(width - 16)
        else if (e.key === 'ArrowRight') onChange(width + 16)
        else return
        e.preventDefault()
      }}
    />
  )
}
