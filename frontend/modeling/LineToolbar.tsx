import { useState } from 'react'
import { createPortal } from 'react-dom'
import { LINE_ENDS } from '../../shared/schema'
import type { LineEnd, Relationship, RelationshipType } from '../../shared/schema'
import ContextMenu, { below } from '../components/ContextMenu'
import type { ContextItem } from '../components/ContextMenu'
import { ChevronDownIcon, DashedLineIcon, ElbowLineIcon, StraightLineIcon } from '../components/icons'
import { setRelationshipType, updateRelationship } from '../core/model'
import { END_LABELS, END_SHAPES, KIND_LABELS } from './lineEnds'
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

type Props = { id: string; relationship: Relationship; look: Look; kinds: RelationshipType[]; x: number; y: number }

// Shown beside a selected line. It changes the kind of line, whether it is dashed, how thick it is, what is at
// each end, and whether it is straight or bends at right angles.
export default function LineToolbar({ id, relationship, look, kinds, x, y }: Props) {
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextItem[] } | null>(null)

  const openMenu = (button: HTMLElement, items: ContextItem[]) => setMenu({ ...below(button), items })
  const endItems = (field: 'startEnd' | 'endEnd', current: LineEnd): ContextItem[] =>
    LINE_ENDS.map((shape) => ({ label: END_LABELS[shape], checked: current === shape, onSelect: () => updateRelationship(id, { [field]: shape }) }))

  return (
    <div className="line-toolbar nodrag nopan" role="toolbar" aria-label="Line" style={{ transform: `translate(-50%, -100%) translate(${x}px, ${y - 14}px)` }}>
      {kinds.length > 1 && (
        <button
          className="line-kind"
          aria-haspopup="menu"
          onClick={(e) =>
            openMenu(
              e.currentTarget,
              kinds.map((kind) => ({ label: KIND_LABELS[kind], checked: relationship.type === kind, onSelect: () => setRelationshipType(id, kind) })),
            )
          }
        >
          {KIND_LABELS[relationship.type]}
          <ChevronDownIcon size={12} />
        </button>
      )}
      <button className="icon-button" aria-label="Dashed" aria-pressed={look.dashed} onClick={() => updateRelationship(id, { dashed: !look.dashed })}>
        <DashedLineIcon />
      </button>
      <input
        className="line-width"
        type="number"
        aria-label="Width"
        min={0.5}
        max={8}
        step={0.25}
        value={look.width}
        onChange={(e) => {
          const width = Number(e.target.value)
          if (width >= 0.5) updateRelationship(id, { width: Math.min(8, width) })
        }}
      />
      <button className="icon-button wide" aria-label="Start end" aria-haspopup="menu" onClick={(e) => openMenu(e.currentTarget, endItems('startEnd', look.start))}>
        <EndPicture shape={look.start} />
      </button>
      <button className="icon-button wide" aria-label="End end" aria-haspopup="menu" onClick={(e) => openMenu(e.currentTarget, endItems('endEnd', look.end))}>
        <EndPicture shape={look.end} />
      </button>
      {look.elbow ? (
        <button className="icon-button" aria-label="Straight" onClick={() => updateRelationship(id, { elbow: false, elbowAt: undefined, elbowOut: undefined })}>
          <StraightLineIcon />
        </button>
      ) : (
        <button className="icon-button" aria-label="Elbow" onClick={() => updateRelationship(id, { elbow: true })}>
          <ElbowLineIcon />
        </button>
      )}
      {menu && createPortal(<ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />, document.body)}
    </div>
  )
}
