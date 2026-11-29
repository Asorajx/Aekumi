import { useState } from 'react'
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, Position, useInternalNode } from '@xyflow/react'
import type { EdgeProps, InternalNode } from '@xyflow/react'
import { allowedRelationshipTypes } from '../../shared/relationshipRules'
import type { Anchor, LineEnd } from '../../shared/schema'
import { useModel } from '../core/model'
import { endpoints, pointOn } from './anchors'
import type { Point, Rect } from './anchors'
import { elbowAxis, elbowSegments, OUTER, outerBend, outerSide, pathCorners } from './elbow'
import ElbowHandle from './ElbowHandle'
import EndHandle from './EndHandle'
import type { Drag } from './ElbowHandle'
import { END_SHAPES, LINE_LABELS } from './lineEnds'
import { roundedPath, trimEnds } from './linePath'
import LineToolbar from './LineToolbar'
import { useSeveralPicked } from './picking'
import { lineOf } from './lineStyle'
import type { DrawnLine } from './lineStyle'


/* =========================
   Anchored line
   ========================= */

const POSITION = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left }
const OPPOSITE = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' } as const

// How far from the end of a line its role and multiplicity are, along the line and to the side of it.
const END_TEXT_ALONG = 22
const END_TEXT_ASIDE = 12

// The measured box of a node, in diagram coordinates. Null until the node has been measured.
export function rectOf(node: InternalNode): Rect | null {
  const { width, height } = node.measured
  if (!width || !height) return null
  return { x: node.internals.positionAbsolute.x, y: node.internals.positionAbsolute.y, width, height, ...(node.type === 'usecase' && { ellipse: true }) }
}

// The spread holds a new place along the side for an end that shares it with other lines.
// The line is the relationship as this diagram draws it, and the diagram it is in.
type EdgeData = { diagramId: string; line: DrawnLine; fromAnchor: Anchor | null; toAnchor: Anchor | null; spread?: { from?: number; to?: number } }

// The shape at one end of a line. It is drawn in the colour of the line, and it grows with the line's width. The line
// stops partway into it, so a thick line never shows beside the narrow tip. The reach is how far the line stopped short.
export function EndMarker({ id, shape, size, reach }: { id: string; shape: Exclude<LineEnd, 'none'>; size: number; reach: number }) {
  const { path, fill } = END_SHAPES[shape]
  return (
    <marker id={id} viewBox="0 0 12 12" refX={12 - (reach * 12) / size} refY={6} markerUnits="userSpaceOnUse" markerWidth={size} markerHeight={size} orient="auto-start-reverse">
      <path d={path} fill={fill === 'line' ? 'currentColor' : fill === 'page' ? 'var(--surface)' : 'none'} stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </marker>
  )
}

// Draws a line between two nodes. An end with no anchor of its own meets the side that faces the other
// node, so the line follows along the edges as the nodes are moved around. A selected line has a toolbar.
export default function AnchoredEdge({ id, source, target, data, selected: picked }: EdgeProps) {
  // With several things picked, no line shows its toolbar or handles.
  const several = useSeveralPicked()
  const selected = picked && !several
  const { elements } = useModel()
  const [dragged, setDragged] = useState<Drag | null>(null) // What the handle has changed while it is dragged.
  const fromNode = useInternalNode(source)
  const toNode = useInternalNode(target)
  const { spread, diagramId, line: relationship, ...kept } = data as EdgeData
  if (!relationship || !fromNode || !toNode) return null

  const from = rectOf(fromNode)
  const to = rectOf(toNode)
  if (!from || !to) return null

  const fromAnchor = dragged?.fromAnchor ?? kept.fromAnchor
  const toAnchor = dragged?.toAnchor ?? kept.toAnchor
  const found = endpoints(from, to, fromAnchor, toAnchor)
  // An end that has a cross of its own keeps it. The others share the crosses on their side with other lines.
  const ends = {
    from: fromAnchor || spread?.from === undefined ? found.from : { ...found.from, offset: spread.from },
    to: toAnchor || spread?.to === undefined ? found.to : { ...found.to, offset: spread.to },
  }
  // An end that is being dragged follows the pointer, and meets its class from the side that faces the other end.
  const moving = dragged?.moving
  const sides = {
    from: moving?.end === 'from' ? (moving.side ?? OPPOSITE[ends.to.side]) : ends.from.side,
    to: moving?.end === 'to' ? (moving.side ?? OPPOSITE[ends.from.side]) : ends.to.side,
  }
  const start = moving?.end === 'from' ? moving.point : pointOn(from, ends.from)
  const end = moving?.end === 'to' ? moving.point : pointOn(to, ends.to)

  const look = lineOf(relationship)
  // While the end is over something it cannot be moved to, the line shows it, in red.
  const refused = !!moving?.refused
  const outer = look.elbow ? outerSide(sides.from, sides.to) : null
  const offset = dragged?.out ?? relationship.elbowOut ?? OUTER
  const axis = look.elbow ? (elbowAxis(sides.from, sides.to) ?? outer?.axis ?? null) : null
  const [path, middleX, middleY] = look.elbow
    ? getSmoothStepPath({
        sourceX: start.x,
        sourceY: start.y,
        sourcePosition: POSITION[sides.from],
        targetX: end.x,
        targetY: end.y,
        targetPosition: POSITION[sides.to],
        borderRadius: 3,
        offset,
        stepPosition: dragged?.fraction ?? relationship.elbowAt ?? 0.5,
      })
    : [`M${start.x},${start.y}L${end.x},${end.y}`, (start.x + end.x) / 2, (start.y + end.y) / 2]

  // The parts of the line that can be grabbed. A line with one corner has a part at each box, and no moving part.
  const bend = outer ? outerBend(outer.axis, outer.sign, start, end, offset) : axis === 'x' ? middleX : middleY
  const corners = look.elbow ? pathCorners(path) : []
  const segments = axis
    ? elbowSegments(axis, start, end, bend)
    : corners.length === 1
      ? [
          { part: 'from' as const, a: start, b: corners[0] },
          { part: 'to' as const, a: corners[0], b: end },
        ]
      : []

  // The role and the multiplicity at each end are a little way along the line from it, on either side of it: the multiplicity on one
  // side, and the role on the other.
  const endTexts: { key: string; text: string; x: number; y: number }[] = []
  const addEndTexts = (at: Point, towards: Point, name: 'start' | 'end', multiplicity?: string, role?: string) => {
    const length = Math.hypot(towards.x - at.x, towards.y - at.y) || 1
    const d = { x: (towards.x - at.x) / length, y: (towards.y - at.y) / length }
    const base = { x: at.x + d.x * END_TEXT_ALONG, y: at.y + d.y * END_TEXT_ALONG }
    if (multiplicity) endTexts.push({ key: `${name}-multiplicity`, text: multiplicity, x: base.x - d.y * END_TEXT_ASIDE, y: base.y + d.x * END_TEXT_ASIDE })
    if (role) endTexts.push({ key: `${name}-role`, text: role, x: base.x + d.y * END_TEXT_ASIDE, y: base.y - d.x * END_TEXT_ASIDE })
  }
  addEndTexts(start, corners[0] ?? end, 'start', relationship.fromMultiplicity, relationship.fromRole)
  addEndTexts(end, corners[corners.length - 1] ?? start, 'end', relationship.toMultiplicity, relationship.toRole)

  // The toolbar sits above the highest point of the line, so it never covers a part that can be dragged.
  const top = Math.min(start.y, end.y, ...corners.map((c) => c.y))

  // The ends grow a little with the width of the line.
  const size = 10 + look.width * 2
  // The line stops halfway into a filled or hollow shape, where the shape is wider than the line. An open arrow has
  // no inside, so its line goes to the tip.
  const reaches = (shape: LineEnd) => (shape === 'none' || shape === 'open' ? 0 : size / 2)
  const trimmed = trimEnds([start, ...corners, end], reaches(look.start), reaches(look.end))
  const startId = `${id}-start`
  const endId = `${id}-end`

  return (
    <>
      <defs style={refused ? { color: 'var(--danger)' } : undefined}>
        {look.start !== 'none' && <EndMarker id={startId} shape={look.start} size={size} reach={trimmed.start} />}
        {look.end !== 'none' && <EndMarker id={endId} shape={look.end} size={size} reach={trimmed.end} />}
      </defs>
      <BaseEdge
        id={id}
        path={roundedPath(trimmed.points, 3)}
        markerStart={look.start === 'none' ? undefined : `url(#${startId})`}
        markerEnd={look.end === 'none' ? undefined : `url(#${endId})`}
        style={{ strokeWidth: look.width, strokeDasharray: refused ? '4 3' : look.dashed ? '8 5' : undefined, color: refused ? 'var(--danger)' : undefined }}
        interactionWidth={14}
      />
      {(relationship.label || LINE_LABELS[relationship.type] || endTexts.length > 0) && (
        <EdgeLabelRenderer>
          {(relationship.label || LINE_LABELS[relationship.type]) && (
            <div className="line-label nodrag nopan" style={{ transform: `translate(-50%, -50%) translate(${middleX}px, ${middleY}px)` }}>
              {relationship.label || LINE_LABELS[relationship.type]}
            </div>
          )}
          {endTexts.map((t) => (
            <div key={t.key} className="line-label line-end-text nodrag nopan" data-end={t.key} style={{ transform: `translate(-50%, -50%) translate(${t.x}px, ${t.y}px)` }}>
              {t.text}
            </div>
          ))}
        </EdgeLabelRenderer>
      )}
      {moving?.refused && (
        <EdgeLabelRenderer>
          <div className="refusal-tip nodrag nopan" style={{ transform: `translate(-50%, 0) translate(${moving.point.x}px, ${moving.point.y + 18}px)` }}>
            {moving.refused}
          </div>
        </EdgeLabelRenderer>
      )}
      {selected && (
        <EdgeLabelRenderer>
          {!moving && segments.length > 0 && (
            <ElbowHandle
              diagramId={diagramId}
              id={id}
              axis={axis ?? undefined}
              segments={segments}
              start={start}
              end={end}
              outer={outer?.sign}
              fromBox={from}
              toBox={to}
              fromSide={sides.from}
              toSide={sides.to}
              onDrag={setDragged}
            />
          )}
          <EndHandle diagramId={diagramId} id={id} end="from" at={start} onDrag={setDragged} />
          <EndHandle diagramId={diagramId} id={id} end="to" at={end} onDrag={setDragged} />
          <LineToolbar
            diagramId={diagramId}
            id={id}
            relationship={relationship}
            look={look}
            kinds={allowedRelationshipTypes(elements[relationship.from].type, elements[relationship.to].type)}
            x={middleX}
            y={top}
          />
        </EdgeLabelRenderer>
      )}
    </>
  )
}
