import { Fragment, useEffect, useRef, useState } from 'react'
import ContextMenu, { below, grouped } from '../components/ContextMenu'
import {
  ActorIcon, BlockIcon, BoundaryIcon, ChevronRightIcon, ClassIcon, ComponentIcon, DatabaseIcon, ExternalIcon, PlusIcon,
  ScreenIcon, SearchIcon, UseCaseIcon,
} from '../components/icons'
import { DIAGRAM_KINDS } from '../../shared/diagramKinds'
import { DIAGRAM_TYPES, isNote } from '../../shared/schema'
import type { ElementType } from '../../shared/schema'
import { createFromItems } from '../modeling/derivedActions'
import { usageItem } from '../modeling/usageItems'
import { DIAGRAM_VIEWS } from '../modeling/diagramViews'
import { addDiagram, createDerivedDiagram, renameDiagram, useModel } from '../core/model'
import { askAndDeleteDiagram, askAndDeleteElement } from '../core/confirmDelete'
import { describeUsage } from '../core/usage'


/* =========================
   Icons
   ========================= */

type IconComponent = typeof ClassIcon

// A picture of what each element is, so a diagram is not mistaken for a thing in it. The pictures of the diagrams are with their views.

// A note is only on its diagram, so the sidebar never lists one and has no picture for it.
const ELEMENT_ICONS: Record<Exclude<ElementType, 'note'>, IconComponent> = {
  class: ClassIcon,
  actor: ActorIcon,
  use_case: UseCaseIcon,
  system_boundary: BoundaryIcon,
  system: BlockIcon,
  container: BlockIcon,
  component: ComponentIcon,
  external_system: ExternalIcon,
  datastore: DatabaseIcon,
  screen: ScreenIcon,
}

// The name of a row with its icon. A name that is too long for the sidebar is cut short with an ellipsis, and the
// whole name is its title.
function RowLabel({ icon: Icon, name }: { icon: IconComponent; name: string }) {
  return (
    <>
      <Icon />
      <span className="row-text" title={name}>{name}</span>
    </>
  )
}


/* =========================
   Diagram row
   ========================= */

type RowProps = { id: string; active: boolean; open: boolean; onToggle: () => void; onOpen: () => void; onOpenId: (id: string) => void }

// The name of a row while it is renamed. It looks the same as before, with only a caret in it. Enter or clicking
// away saves, and Escape puts the old name back.
function RowName({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  const done = useRef(false)

  useEffect(() => {
    const el = ref.current!
    el.focus()
    window.getSelection()?.selectAllChildren(el)
    window.getSelection()?.collapseToEnd()
  }, [])

  const finish = (save: boolean) => {
    if (done.current) return
    done.current = true
    onDone(save ? (ref.current!.textContent ?? '').trim() || null : null)
  }

  return (
    <span
      ref={ref}
      className="row-main"
      role="textbox"
      aria-label="Diagram name"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); finish(true) }
        else if (e.key === 'Escape') finish(false)
      }}
    >
      {name}
    </span>
  )
}

// A folder in the tree. The arrow shows or hides its elements, and a click opens the diagram.
// Double-click renames the name where it is, and right-click opens a menu to create from it, rename or delete it.
function DiagramRow({ id, active, open, onToggle, onOpen, onOpenId }: RowProps) {
  const { diagrams } = useModel()
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const diagram = diagrams[id]

  return (
    <li
      className={active ? 'active' : ''}
      onContextMenu={(e) => {
        e.preventDefault()
        setMenu({ x: e.clientX, y: e.clientY })
      }}
    >
      <button className="tree-arrow" aria-label={`${open ? 'Collapse' : 'Expand'} ${diagram.name}`} aria-expanded={open} onClick={onToggle}>
        <ChevronRightIcon size={12} />
      </button>
      {editing ? (
        <RowName
          name={diagram.name}
          onDone={(name) => {
            if (name && name !== diagram.name) renameDiagram(id, name)
            setEditing(false)
          }}
        />
      ) : (
        <button className="row-main" onClick={onOpen} onDoubleClick={() => setEditing(true)}>
          <RowLabel icon={DIAGRAM_VIEWS[diagram.type].icon} name={diagram.name} />
        </button>
      )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={grouped(
            [
              { label: 'Rename', onSelect: () => setEditing(true) },
              ...(diagram.type === 'usecase' ? [{ label: 'Create class diagram', onSelect: () => onOpenId(createDerivedDiagram(id)) }] : []),
            ],
            [{ label: 'Delete', danger: true, onSelect: () => askAndDeleteDiagram(id) }],
          )}
        />
      )}
    </li>
  )
}


/* =========================
   Sidebar
   ========================= */

type Props = {
  view: 'model' | 'board'
  onView: (view: 'model' | 'board') => void
  activeId: string
  selected: string | null
  onOpenDiagram: (id: string) => void
  onOpenTask: (id: string) => void
  onSelect: (elementId: string, diagramId?: string) => void
}

// Where an element is not on any diagram.
const LOOSE = ''

// The model as a tree: each diagram is a folder holding the elements drawn on it. Elements that are not on any
// diagram are listed at the end. An element on several diagrams appears in each.
export default function Sidebar({ view, onView, activeId, selected, onOpenDiagram, onOpenTask, onSelect }: Props) {
  const { diagrams, elements, relationships, tasks } = useModel()
  const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null)
  const [query, setQuery] = useState('')
  const [addMenu, setAddMenu] = useState<{ x: number; y: number } | null>(null)
  const [closed, setClosed] = useState<Set<string>>(new Set())

  const q = query.trim().toLowerCase()
  const matches = (name: string) => !q || name.toLowerCase().includes(q)

  // The folders to show. A folder whose own name matches shows everything in it, and otherwise only the matches.
  const placed = new Set(Object.values(diagrams).flatMap((d) => d.nodes.map((n) => n.elementId)))
  const listed = (e: string) => elements[e] && !isNote(elements[e])
  const folders = [
    ...Object.values(diagrams).map((d) => ({ id: d.id, ids: d.nodes.map((n) => n.elementId).filter(listed), own: matches(d.name) })),
    { id: LOOSE, ids: Object.keys(elements).filter((e) => !placed.has(e) && listed(e)), own: false },
  ]
    .map((f) => ({ ...f, shown: f.own ? f.ids : f.ids.filter((e) => matches(elements[e].name)) }))
    .filter((f) => (f.id === LOOSE ? f.shown.length > 0 : !q || f.own || f.shown.length > 0))

  const toggle = (id: string) =>
    setClosed((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  // The elements of a folder hang off a line down from it, each on a branch. The line is traced in the accent colour to the one that is picked.
  const elementRow = (folderId: string, elementId: string, at: number, ids: string[]) => {
    const isPicked = (e: string) => e === selected && (folderId === activeId || folderId === LOOSE)
    const picked = ids.findIndex(isPicked)
    const place = ids.length === 1 ? 'only' : at === 0 ? 'first' : at === ids.length - 1 ? 'last' : 'middle'
    const trace = picked < 0 || at > picked ? undefined : at === picked ? 'end' : 'through'
    return (
      <li
        key={`${folderId}-${elementId}`}
        className={`tree-child${isPicked(elementId) ? ' active' : ''}`}
        onContextMenu={(ev) => {
          ev.preventDefault()
          setMenu({ x: ev.clientX, y: ev.clientY, id: elementId })
        }}
      >
        <span className="branch" data-place={place} aria-hidden="true" />
        <span className="branch trace" data-place={place} data-trace={trace} aria-hidden="true" />
        <button className="row-main" onClick={() => onSelect(elementId, folderId || undefined)}>
          <RowLabel icon={ELEMENT_ICONS[elements[elementId].type as keyof typeof ELEMENT_ICONS]} name={elements[elementId].name} />
        </button>
      </li>
    )
  }

  return (
    <aside className="sidebar">
      <div className="segmented">
        <button aria-pressed={view === 'model'} onClick={() => onView('model')}>Model</button>
        <button aria-pressed={view === 'board'} onClick={() => onView('board')}>Board</button>
      </div>

      <label className="sidebar-search">
        <SearchIcon />
        <input
          type="search"
          aria-label="Search"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
        />
      </label>

      {q && folders.length === 0 && <p className="sidebar-empty">No results</p>}

      {(!q || folders.length > 0) && (
        <div>
          <div className="section-label sidebar-title">
            Diagrams
            <button
              className="icon-button"
              aria-label="Add diagram"
              aria-haspopup="menu"
              onClick={(e) => setAddMenu(below(e.currentTarget))}
            >
              <PlusIcon />
            </button>
          </div>
          <ul>
            {folders.map((f) => {
              const open = !!q || !closed.has(f.id)
              return (
                <Fragment key={f.id}>
                  {f.id === LOOSE ? (
                    <li className="tree-label">Not on a diagram</li>
                  ) : (
                    <DiagramRow id={f.id} active={f.id === activeId} open={open} onToggle={() => toggle(f.id)} onOpen={() => onOpenDiagram(f.id)} onOpenId={onOpenDiagram} />
                  )}
                  {open && f.shown.map((e, i) => elementRow(f.id, e, i, f.shown))}
                </Fragment>
              )
            })}
          </ul>
        </div>
      )}
      {addMenu && (
        <ContextMenu
          x={addMenu.x}
          y={addMenu.y}
          onClose={() => setAddMenu(null)}
          items={[
            ...DIAGRAM_TYPES.map((type) => ({ label: DIAGRAM_KINDS[type].label, onSelect: () => onOpenDiagram(addDiagram(type)) })),
          ]}
        />
      )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={grouped(
            [...createFromItems(elements[menu.id], onOpenDiagram), usageItem({ diagrams, tasks }, menu.id, activeId, (id, diagramId) => onSelect(id, diagramId), onOpenTask)],
            [{ label: 'Delete from model', danger: true, detail: describeUsage({ diagrams, tasks, relationships }, menu.id), onSelect: () => askAndDeleteElement(menu.id) }],
          )}
        />
      )}
    </aside>
  )
}
