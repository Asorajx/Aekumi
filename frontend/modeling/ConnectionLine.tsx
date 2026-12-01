import { useEffect, useState } from 'react'
import { useReactFlow } from '@xyflow/react'
import type { ConnectionLineComponentProps } from '@xyflow/react'
import { refusal } from '../../shared/relationshipRules'
import { useModel } from '../core/model'
import type { Anchor } from '../../shared/schema'
import { anchorAt, anchorFromHandle, pointOn } from './anchors'
import type { Rect } from './anchors'
import { rectOf, EndMarker } from './AnchoredEdge'
import { connection } from './connecting'
import { trimEnds } from './linePath'


/* =========================
   Line being drawn
   ========================= */

// How the line looks as soon as it exists, and the size its arrowhead will have.
const SIZE = 12

// How far, in pixels, the pointer has to be from where the line started before its own box is counted at all, since the line starts on it.
const OWN_DISTANCE = 40

// The line shown while one is dragged out from an arrow or a cross. It is straight, from the edge of the box to the pointer, and it
// ends with an arrowhead. Over a cross of another box it ends on that cross. Over a box, or a cross of one, that the rules do not
// allow a line to, it is red and dashed, and says why.
export default function ConnectionLine(props: ConnectionLineComponentProps) {
  if (connection.cancelled) return null
  const fromRect = rectOf(props.fromNode)
  const fromAnchor = anchorFromHandle(props.fromHandle?.id)
  return fromRect && fromAnchor ? <Line {...props} fromRect={fromRect} fromAnchor={fromAnchor} /> : null
}

// Whether Ctrl is down, so the line changes as soon as it is pressed or let go of, without the pointer moving.
function useCtrlHeld() {
  const [held, setHeld] = useState(() => document.documentElement.classList.contains('ctrl-held'))
  useEffect(() => {
    const track = (e: KeyboardEvent) => e.key === 'Control' && setHeld(e.type === 'keydown')
    window.addEventListener('keydown', track)
    window.addEventListener('keyup', track)
    return () => {
      window.removeEventListener('keydown', track)
      window.removeEventListener('keyup', track)
    }
  }, [])
  return held
}

function Line({ fromNode, fromRect, fromAnchor, toNode, toHandle, toX, toY }: ConnectionLineComponentProps & { fromRect: Rect; fromAnchor: Anchor }) {
  const { elements } = useModel()
  const { flowToScreenPosition, getZoom, getInternalNode } = useReactFlow()
  const start = pointOn(fromRect, fromAnchor)
  // The box the pointer is over, or the one a cross near it belongs to.
  const screen = flowToScreenPosition({ x: toX, y: toY })
  const overId = toNode?.id ?? document.elementsFromPoint(screen.x, screen.y).find((el) => el.classList.contains('react-flow__node'))?.getAttribute('data-id')
  // The box the line comes from is only refused once the pointer is well away from where the line started, since it starts on that box.
  const own = overId === fromNode.id && Math.hypot(toX - start.x, toY - start.y) * getZoom() > OWN_DISTANCE
  const reason = overId && elements[overId] && elements[fromNode.id] ? refusal(elements[fromNode.id].type, elements[overId].type, own) : null
  const refused = !!reason
  // Over a box it may join, the line ends where it will be placed: on the cross it is over, or else on the nearest cross of the nearest edge,
  // or with Ctrl held exactly under the pointer on the edge. Anywhere else it ends at the pointer.
  const free = useCtrlHeld()
  const overNode = overId && overId !== fromNode.id && !refused ? (toNode ?? getInternalNode(overId)) : null
  const overRect = overNode && rectOf(overNode)
  const handled = !free && overRect ? anchorFromHandle(toHandle?.id) : null
  const placed = overRect ? (handled ?? anchorAt(overRect, { x: toX, y: toY }, free)) : null
  const end = overRect && placed ? pointOn(overRect, placed) : { x: toX, y: toY }
  const trimmed = trimEnds([start, end], 0, SIZE / 2)

  // Marks the box it comes from while it is refused, so its crosses can turn red too.
  useEffect(() => {
    const box = document.querySelector(`.react-flow__node[data-id="${fromNode.id}"]`)
    if (own && refused) box?.setAttribute('data-self-refused', '')
    return () => box?.removeAttribute('data-self-refused')
  }, [own, refused, fromNode.id])
  const [a, b] = [trimmed.points[0], trimmed.points[1]]

  return (
    <g style={{ color: reason ? 'var(--danger)' : 'var(--text-faint)' }}>
      <defs>
        <EndMarker id="connection-end" shape="arrow" size={SIZE} reach={trimmed.end} />
      </defs>
      <path d={`M${a.x},${a.y}L${b.x},${b.y}`} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray={reason ? '4 3' : undefined} markerEnd="url(#connection-end)" />
      {reason && (
        <foreignObject x={toX} y={toY + 18} width={1} height={1} style={{ overflow: 'visible' }}>
          <div className="refusal-tip">{reason}</div>
        </foreignObject>
      )}
    </g>
  )
}

