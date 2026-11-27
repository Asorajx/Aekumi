import { useReactFlow } from '@xyflow/react'
import type { Anchor } from '../../shared/schema'
import { useSnap } from '../core/viewSettings'
import { updateRelationship } from '../core/model'
import { slotNear } from './anchors'
import type { Point, Rect } from './anchors'
import { dragMode, elbowFraction } from './elbow'
import { GRID } from './page'


/* =========================
   Elbow handle
   ========================= */

// What a drag has changed so far: where the bend is, or the crosses the ends have moved to.
export type Drag = { fraction?: number; fromAnchor?: Anchor; toAnchor?: Anchor }

type Props = {
  id: string
  axis: 'x' | 'y'
  start: Point
  end: Point
  at: Point
  fromBox: Rect
  toBox: Rect
  fromSide: Anchor['side']
  toSide: Anchor['side']
  onDrag: (drag: Drag | null) => void
}

// How far the pointer moves before it is clear which way the drag goes.
const START = 6

// The handle in the middle of the moving part of a selected elbow line. Drag it across the line to move the
// bend, which snaps to the grid when snapping is on. Drag it along the line to slide both ends to the crosses
// under it, which keeps them there. A drag does one of these, not both. Double-click it to put the bend back in
// the middle and let the ends choose their crosses again. The line follows the pointer while the handle is
// dragged, and the change is saved when it is let go, as one step.
export default function ElbowHandle({ id, axis, start, end, at, fromBox, toBox, fromSide, toSide, onDrag }: Props) {
  const { screenToFlowPosition } = useReactFlow()
  const [snap] = useSnap()

  const grab = (e: React.PointerEvent) => {
    e.stopPropagation()
    const origin = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    let mode: 'across' | 'along' | null = null
    let latest: Drag | null = null
    const move = (event: PointerEvent) => {
      const pointer = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      mode = mode ?? dragMode(axis, { x: pointer.x - origin.x, y: pointer.y - origin.y }, START)
      if (mode === 'across') {
        const fraction = elbowFraction(axis, start, end, pointer, snap ? GRID / 2 : 0)
        if (fraction !== null) latest = { fraction }
      } else if (mode === 'along') {
        latest = { fromAnchor: slotNear(fromBox, fromSide, pointer), toAnchor: slotNear(toBox, toSide, pointer) }
      }
      if (latest) onDrag(latest)
    }
    const release = () => {
      window.removeEventListener('pointermove', move)
      // Only what the drag changed is saved, so moving the bend does not undo crosses that were set, and the other way round.
      if (latest) updateRelationship(id, latest.fraction === undefined ? { fromAnchor: latest.fromAnchor, toAnchor: latest.toAnchor } : { elbowAt: latest.fraction })
      onDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', release, { once: true })
  }

  return (
    <div
      className="elbow-handle nodrag nopan"
      style={{ transform: `translate(-50%, -50%) translate(${at.x}px, ${at.y}px)` }}
      onPointerDown={grab}
      onDoubleClick={() => updateRelationship(id, { elbowAt: undefined, fromAnchor: undefined, toAnchor: undefined, drawnFrom: undefined, drawnTo: undefined })}
    />
  )
}
