import { getSmoothStepPath, Position } from '@xyflow/react'
import type { ConnectionLineComponentProps } from '@xyflow/react'
import { anchorFromHandle, pointOn } from './anchors'
import { rectOf, EndMarker } from './AnchoredEdge'
import { pathCorners } from './elbow'
import { connection } from './connecting'
import { roundedPath, trimEnds } from './linePath'


/* =========================
   Line being drawn
   ========================= */

const POSITION = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left }
const OPPOSITE = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' } as const

// How the line looks as soon as it exists, and the size its arrowhead will have.
const SIZE = 12

// The line shown while one is dragged out from an arrow or a cross. It starts at the edge of the class, bends at
// right angles and ends with an arrowhead, like the line that will be made. Over a cross of another class it ends
// on that cross, and anywhere else it follows the pointer.
export default function ConnectionLine({ fromNode, fromHandle, toNode, toHandle, toX, toY }: ConnectionLineComponentProps) {
  if (connection.cancelled) return null
  const fromRect = rectOf(fromNode)
  const fromAnchor = anchorFromHandle(fromHandle?.id)
  if (!fromRect || !fromAnchor) return null

  const start = pointOn(fromRect, fromAnchor)
  const toRect = toNode && toNode.id !== fromNode.id ? rectOf(toNode) : null
  const toAnchor = toRect ? anchorFromHandle(toHandle?.id) : null
  const end = toRect && toAnchor ? pointOn(toRect, toAnchor) : { x: toX, y: toY }
  const toSide = toAnchor?.side ?? OPPOSITE[fromAnchor.side]

  const [path] = getSmoothStepPath({
    sourceX: start.x,
    sourceY: start.y,
    sourcePosition: POSITION[fromAnchor.side],
    targetX: end.x,
    targetY: end.y,
    targetPosition: POSITION[toSide],
    borderRadius: 3,
  })
  const trimmed = trimEnds([start, ...pathCorners(path), end], 0, SIZE / 2)

  return (
    <g style={{ color: 'var(--text-faint)' }}>
      <defs>
        <EndMarker id="connection-end" shape="arrow" size={SIZE} reach={trimmed.end} />
      </defs>
      <path d={roundedPath(trimmed.points, 3)} fill="none" stroke="currentColor" strokeWidth={1} markerEnd="url(#connection-end)" />
    </g>
  )
}
