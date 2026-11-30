import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LineEnd, Relationship, RelationshipType } from '../../shared/schema'
import ContextMenu, { below } from '../components/ContextMenu'
import type { ContextItem } from '../components/ContextMenu'
import { DashedLineIcon, ElbowLineIcon, StraightLineIcon } from '../components/icons'
import { setRelationshipType, updateLine } from '../core/model'
import { END_LABELS, END_SHAPES, endChoices, KIND_LABELS } from './lineEnds'
import type { Look } from './lineStyle'


/* =========================
   Line toolbar
   ========================= */

// A small picture of what is at one end of a line, with the line coming in from the left.
function EndPicture({ shape }: { shape: LineEnd }) {
  const end = shape === 'none' ? null : END_SHAPES[shape]
  const fill = end?.fill === 'line' ? 'currentColor' : end?.fill === 'page' ? 'var(--surface)' : 'none'
  return (
    <svg className="icon" width={24} height={16} viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path d="M2 8h12" />
      {end && (
        <g transform="translate(11 2) scale(1)">
          <path d={end.path} fill={fill} strokeLinejoin="round" />
        </g>
      )}
    </svg>
  )
}

type Props = { diagramId: string; id: string; relationship: Relationship; look: Look; kinds: RelationshipType[]; x: number; y: number }

// Shown beside a selected line. It changes whether the line is dashed, how thick it is, what is at each end, and
// whether it is straight or bends at right angles. The shapes at the ends also name the kinds of line, such as
// Diamond (Aggregation), and choosing one changes the kind.
export default function LineToolbar({ diagramId, id, relationship, look, kinds, x, y }: Props) {
  const before = useRef('') // The width when its field was entered, for Escape.
  const [typed, setTyped] = useState<string | null>(null) // What is in the width field while it is being typed in, which can be blank.
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextItem[] } | null>(null)

  const openMenu = (button: HTMLElement, items: ContextItem[]) => setMenu({ ...below(button), items })
  const endItems = (field: 'startEnd' | 'endEnd', current: LineEnd): ContextItem[] =>
    endChoices(kinds, field === 'startEnd' ? 'start' : 'end').map(({ shape, kind }) =>
      kind
        ? { label: `${END_LABELS[shape]} (${KIND_LABELS[kind]})`, checked: relationship.type === kind && current === shape, onSelect: () => setRelationshipType(id, kind) }
        : { label: END_LABELS[shape], checked: current === shape, onSelect: () => updateLine(diagramId, id, { [field]: shape }) },
    )

  return (
    <div className="line-toolbar nodrag nopan" role="toolbar" aria-label="Line" style={{ transform: `translate(-50%, -100%) translate(${x}px, ${y - 14}px)` }}>
      <div className="line-group">
        <button className="icon-button" aria-label="Dashed" aria-pressed={look.dashed} onClick={() => updateLine(diagramId, id, { dashed: !look.dashed })}>
          <DashedLineIcon />
        </button>
        <input
          className="line-width field-plain"
          type="number"
          aria-label="Width"
          min={0.5}
          max={8}
          step={0.25}
          value={typed ?? look.width}
          onFocus={(e) => (before.current = e.target.value)}
          onBlur={() => setTyped(null)}
          onChange={(e) => {
            setTyped(e.target.value)
            const width = Number(e.target.value)
            if (e.target.value !== '' && width >= 0.5) updateLine(diagramId, id, { width: Math.min(8, width) })
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { updateLine(diagramId, id, { width: Number(before.current) }); e.currentTarget.blur() }
            else if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      </div>
      <div className="line-group">
        <button className="icon-button wide" aria-label="Start end" aria-haspopup="menu" onClick={(e) => openMenu(e.currentTarget, endItems('startEnd', look.start))}>
          <EndPicture shape={look.start} />
        </button>
        <button className="icon-button wide" aria-label="End end" aria-haspopup="menu" onClick={(e) => openMenu(e.currentTarget, endItems('endEnd', look.end))}>
          <EndPicture shape={look.end} />
        </button>
      </div>
      {/* A line from a box to itself always goes round the outside at right angles. */}
      {relationship.from !== relationship.to && (
      <div className="line-group">
        {look.elbow ? (
          <button className="icon-button" aria-label="Straight" onClick={() => updateLine(diagramId, id, { elbow: false, elbowAt: undefined, elbowOut: undefined })}>
            <StraightLineIcon />
          </button>
        ) : (
          <button className="icon-button" aria-label="Elbow" onClick={() => updateLine(diagramId, id, { elbow: true })}>
            <ElbowLineIcon />
          </button>
        )}
      </div>
      )}
      {menu && createPortal(<ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />, document.body)}
    </div>
  )
}
