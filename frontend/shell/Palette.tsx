import { Fragment, useState } from 'react'
import { GridIcon, ListIcon, SearchIcon } from '../components/icons'
import { usePaletteView } from '../core/viewSettings'
import { addFromPalette, PALETTE_TYPE, usePalette } from '../modeling/palette'


/* =========================
   Previews
   ========================= */

// A small drawing of what an item adds, in the lines of the app. It is chosen by the name of the item, so a new kind of item without a drawing of its own
// still has a plain box.
const KINDS: [RegExp, string][] = [
  [/^boundary class$/, 'boundary-class'], [/^control class$/, 'control-class'], [/^entity class$/, 'entity-class'], [/class$/, 'class'],
  [/^actor$/, 'actor'], [/^use case$/, 'usecase'], [/boundary$/, 'boundary'], [/^system$/, 'system'], [/^container$/, 'container'],
  [/^component$/, 'component'], [/^external system$/, 'external'], [/^datastore$/, 'datastore'], [/^screen$/, 'screen'],
  [/^note$/, 'note'], [/^text$/, 'text'], [/^activation bar$/, 'bar'], [/^(alt|loop|opt)$/, 'fragment'],
]

// The faint fill of the heading of a box, as the boxes of a diagram have.
const HEAD = { fill: 'currentColor', fillOpacity: 0.12, stroke: 'none' }

function Preview({ name }: { name: string }) {
  const kind = KINDS.find(([pattern]) => pattern.test(name.toLowerCase()))?.[1] ?? 'box'
  return (
    <svg className="palette-preview" viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind.endsWith('class') && <><rect x="12" y="4" width="40" height="32" rx="2" /><path d="M12 15h40M12 26h40" /><path d="M12 6.5A2.5 2.5 0 0 1 14.5 4h35A2.5 2.5 0 0 1 52 6.5V15H12z" {...HEAD} /><path d="M20 9.5h14M17 20h18M17 31h18" strokeWidth={1} /></>}
      {kind === 'boundary-class' && <><circle cx="45" cy="9.5" r="2.5" /><path d="M40 9.5h2.5" /></>}
      {kind === 'control-class' && <><circle cx="45" cy="9.5" r="2.5" /><path d="M44 6l2-1.5M44 6l2 1.5" strokeWidth={1} /></>}
      {kind === 'entity-class' && <><circle cx="45" cy="8.5" r="2.5" /><path d="M42 12.5h6" /></>}
      {kind === 'actor' && <><circle cx="32" cy="9" r="4" /><path d="M32 13v13M23 18h18M32 26l-7 10M32 26l7 10" /></>}
      {kind === 'usecase' && <ellipse cx="32" cy="20" rx="22" ry="12" />}
      {kind === 'boundary' && <><rect x="8" y="5" width="48" height="30" rx="2" strokeDasharray="4 3" /><path d="M14 11h14" /></>}
      {kind === 'system' && <><rect x="8" y="5" width="48" height="30" rx="3" /><path d="M8 14h48" /><path d="M8 8a3 3 0 0 1 3-3h42a3 3 0 0 1 3 3v6H8z" {...HEAD} /></>}
      {kind === 'container' && <><rect x="8" y="6" width="48" height="28" rx="3" /><rect x="16" y="14" width="32" height="14" rx="2" /></>}
      {kind === 'component' && <><rect x="12" y="6" width="44" height="28" rx="2" /><rect x="7" y="12" width="10" height="5" rx="1" /><rect x="7" y="23" width="10" height="5" rx="1" /></>}
      {kind === 'external' && <><rect x="8" y="6" width="48" height="28" rx="3" strokeDasharray="4 3" /><path d="M18 20h28" /></>}
      {kind === 'datastore' && <><path d="M14 10v20c0 3 8 5 18 5s18-2 18-5V10" /><ellipse cx="32" cy="10" rx="18" ry="5" /></>}
      {kind === 'screen' && <><rect x="8" y="6" width="48" height="28" rx="2" /><path d="M8 13h48" /><path d="M8 8.5A2.5 2.5 0 0 1 10.5 6h43A2.5 2.5 0 0 1 56 8.5V13H8z" {...HEAD} /></>}
      {kind === 'note' && <><path d="M14 5h28l8 8v22H14z" /><path d="M42 5v8h8M20 21h24M20 27h18" strokeWidth={1} /></>}
      {kind === 'text' && <path d="M22 32l10-24 10 24M26 24h12" />}
      {kind === 'bar' && <><path d="M32 3v34" strokeDasharray="3 3" /><rect x="28" y="12" width="8" height="18" /></>}
      {kind === 'fragment' && <><rect x="6" y="6" width="52" height="28" /><path d="M6 14h14l4-4" /></>}
      {kind === 'box' && <rect x="10" y="8" width="44" height="24" rx="3" />}
    </svg>
  )
}


/* =========================
   Palette
   ========================= */

type Entry = { label: string; detail?: string; disabled?: boolean }

// The label of an Add item without the word Add, as a name.
const name = (label: string) => label.replace(/^Add /, '').replace(/^./, (c) => c.toUpperCase())

// The headings, in the order they are shown.
const CATEGORIES = ['Elements', 'Fragments', 'Annotations', 'Existing elements'] as const

const categoryOf = (item: Entry, group?: string): (typeof CATEGORIES)[number] =>
  item.detail === 'Existing' ? 'Existing elements' : group === 'Fragment' ? 'Fragments' : /^(note|text)$/i.test(name(item.label)) ? 'Annotations' : 'Elements'

// The buttons that choose the grid or the list, at the end of the heading of the Palette.
export function PaletteViews() {
  const [view, setView] = usePaletteView()
  return (
    <span className="palette-views" role="group" aria-label="View">
      <button className="icon-button" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><GridIcon /></button>
      <button className="icon-button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}><ListIcon /></button>
    </span>
  )
}

// The things that can be added to the diagram on screen, as drawings in a grid or as a list, as chosen. A click adds one as the Add menu does, and it
// can be dragged to the place it should go. Both views are the same items, so they add the same way.
export default function Palette() {
  const items = usePalette()
  const [view] = usePaletteView()
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase()

  // The items in one line, each with its place in it, which is how one is found when it is clicked or dropped, and with its heading.
  const entries: { item: Entry; at: number; category: (typeof CATEGORIES)[number] }[] = []
  for (const item of items) {
    if (item === 'separator') continue
    if ('items' in item) item.items.forEach((child) => entries.push({ item: child, at: entries.length, category: categoryOf(child, item.label) }))
    else entries.push({ item, at: entries.length, category: categoryOf(item) })
  }
  const shown = (category: string) => entries.filter((e) => e.category === category && (!words || name(e.item.label).toLowerCase().includes(words)))
  const headings = CATEGORIES.filter((c) => shown(c).length)

  return (
    <div className="palette">
      <label className="sidebar-search">
        <SearchIcon />
        <input type="search" aria-label="Search palette" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} />
      </label>
      {headings.map((heading) => (
        <Fragment key={heading}>
          <div className="section-label">
            {heading}
          </div>
          <div className={`palette-${view}`}>
            {shown(heading).map(({ item, at }) => (
              <button
                key={at}
                className="palette-item"
                disabled={item.disabled}
                draggable={!item.disabled}
                data-tip={item.detail ? `${name(item.label)}: ${item.detail}` : undefined}
                onDragStart={(e) => { e.dataTransfer.setData(PALETTE_TYPE, String(at)); e.dataTransfer.effectAllowed = 'copy' }}
                onClick={() => addFromPalette(at)}
              >
                <Preview name={name(item.label)} />
                <span>{name(item.label)}</span>
              </button>
            ))}
          </div>
        </Fragment>
      ))}
    </div>
  )
}
