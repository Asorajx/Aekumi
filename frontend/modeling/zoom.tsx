import { useEffect, useSyncExternalStore } from 'react'
import { useViewport } from '@xyflow/react'


/* =========================
   Zoom of the open diagram
   ========================= */

// The zoom of the diagram on screen, so the status bar can show it. The canvas reports it, and nothing else writes it.
let zoom = 1
const listeners = new Set<() => void>()

const setZoom = (next: number) => {
  if (next === zoom) return
  zoom = next
  listeners.forEach((l) => l())
}

export const useZoom = () => useSyncExternalStore((cb) => (listeners.add(cb), () => void listeners.delete(cb)), () => zoom)

// Put inside a canvas. It draws nothing, and reports the zoom of that canvas while it is on screen.
export function ZoomReporter() {
  const { zoom: current } = useViewport()
  useEffect(() => setZoom(current), [current])
  return null
}
