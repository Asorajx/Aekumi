import { useContext } from 'react'
import { useReactFlow } from '@xyflow/react'
import type { Anchor } from '../../shared/schema'
import { canReconnect, reconnectRelationship } from '../core/model'
import { anchorFromHandle, nearestOnEdge, pointOn } from './anchors'
import type { Point } from './anchors'
import { rectOf } from './AnchoredEdge'
import { whileDragging } from './canvasKeys'
import { ConnectingContext } from './connecting'
import type { Drag } from './ElbowHandle'


/* =========================
   Line end handle
   ========================= */

type Props = { diagramId: string; id: string; end: 'from' | 'to'; at: Point; onDrag: (drag: Drag | null) => void }

// How close, in pixels, the pointer has to be to a cross for the end to snap to it.
const SNAP = 24

// The handle on each end of a selected line. Drag it to another class to join the line to that class instead. An end
// snaps to a cross that is near the pointer. Dropped on the class itself, it faces the other class, and with Ctrl held
// it goes exactly where it is dropped on the edge. Dropping it anywhere else leaves the line as it was.
export default function EndHandle({ diagramId, id, end, at, onDrag }: Props) {
  const { screenToFlowPosition, getInternalNode } = useReactFlow()
  const setConnecting = useContext(ConnectingContext)

  // The class under the pointer, and the cross of it that is near the pointer, if there is one. Only classes the
  // end can be moved to count, so a cross on the wrong class does not take the place of a right one.
  const targetAt = (x: number, y: number) => {
    let near: { d: number; elementId: string; anchor: Anchor } | null = null
    for (const handle of document.querySelectorAll<HTMLElement>('.react-flow__handle[data-handleid]')) {
      const elementId = handle.closest('.react-flow__node')?.getAttribute('data-id')
      const anchor = anchorFromHandle(handle.getAttribute('data-handleid'))
      if (!elementId || !anchor || !canReconnect(id, end, elementId)) continue
      const box = handle.getBoundingClientRect()
      const d = Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y)
      if (d <= SNAP && (!near || d < near.d)) near = { d, elementId, anchor }
    }
    if (near) return near
    const node = document.elementsFromPoint(x, y).find((el) => el.classList.contains('react-flow__node'))
    const elementId = node?.getAttribute('data-id')
    return elementId && canReconnect(id, end, elementId) ? { elementId, anchor: null } : null
  }

  const grab = (e: React.PointerEvent) => {
    e.stopPropagation()
    setConnecting(true)
    const move = (event: PointerEvent) => {
      const target = targetAt(event.clientX, event.clientY)
      const box = target && getInternalNode(target.elementId)
      const rect = box && rectOf(box)
      // Over a cross, the end is drawn on it.
      if (target?.anchor && rect) onDrag({ moving: { end, point: pointOn(rect, target.anchor), side: target.anchor.side } })
      else onDrag({ moving: { end, point: screenToFlowPosition({ x: event.clientX, y: event.clientY }) } })
    }
    const stop = whileDragging(() => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', release)
      setConnecting(false)
      onDrag(null)
    })
    const release = (event: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      stop()
      setConnecting(false)
      onDrag(null)
      const target = targetAt(event.clientX, event.clientY)
      if (!target) return
      const box = getInternalNode(target.elementId)
      const rect = box && rectOf(box)
      const exact = event.ctrlKey && !target.anchor && rect ? nearestOnEdge(rect, screenToFlowPosition({ x: event.clientX, y: event.clientY })) : null
      const own = end === 'from' ? 'fromAnchor' : 'toAnchor'
      const drawn = end === 'from' ? 'drawnFrom' : 'drawnTo'
      reconnectRelationship(diagramId, id, end, target.elementId, exact ? { [own]: exact } : target.anchor ? { [drawn]: target.anchor } : {})
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', release, { once: true })
  }

  return <div className="line-end-handle nodrag nopan" style={{ transform: `translate(-50%, -50%) translate(${at.x}px, ${at.y}px)` }} onPointerDown={grab} />
}
