import { BaseEdge, getSmoothStepPath, Position, useInternalNode } from '@xyflow/react'
import type { EdgeProps, InternalNode } from '@xyflow/react'
import type { Anchor } from '../../shared/schema'
import { endpoints, pointOn } from './anchors'
import type { Rect } from './anchors'


/* =========================
   Anchored line
   ========================= */

const POSITION = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left }

// The measured box of a node, in diagram coordinates. Null until the node has been measured.
export function rectOf(node: InternalNode): Rect | null {
  const { width, height } = node.measured
  if (!width || !height) return null
  return { x: node.internals.positionAbsolute.x, y: node.internals.positionAbsolute.y, width, height }
}

// The spread holds a new place along the side for an end that shares it with other lines.
type EdgeData = { fromAnchor: Anchor | null; toAnchor: Anchor | null; spread?: { from?: number; to?: number } }

// Draws a line between two nodes. An end with no anchor of its own meets the side that faces the other
// node, so the line follows along the edges as the nodes are moved around.
export default function AnchoredEdge({ id, source, target, data, markerEnd }: EdgeProps) {
  const fromNode = useInternalNode(source)
  const toNode = useInternalNode(target)
  if (!fromNode || !toNode) return null

  const from = rectOf(fromNode)
  const to = rectOf(toNode)
  if (!from || !to) return null

  const { fromAnchor, toAnchor, spread } = data as EdgeData
  const found = endpoints(from, to, fromAnchor, toAnchor)
  const ends = {
    from: spread?.from === undefined ? found.from : { ...found.from, offset: spread.from },
    to: spread?.to === undefined ? found.to : { ...found.to, offset: spread.to },
  }
  const start = pointOn(from, ends.from)
  const end = pointOn(to, ends.to)
  const [path] = getSmoothStepPath({
    sourceX: start.x,
    sourceY: start.y,
    sourcePosition: POSITION[ends.from.side],
    targetX: end.x,
    targetY: end.y,
    targetPosition: POSITION[ends.to.side],
    borderRadius: 3,
  })

  return <BaseEdge id={id} path={path} markerEnd={markerEnd} interactionWidth={14} />
}
