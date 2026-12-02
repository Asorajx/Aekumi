import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { SIDES, WIDTH, defaultLayout, movePanel, nudgePanel, setHeights, setWidth, sideOf, toggleCollapsed } from '../../shared/dock'
import type { Layout, PanelId, Side } from '../../shared/dock'
import ContextMenu, { below, grouped } from '../components/ContextMenu'
import { ChevronDownIcon, ChevronRightIcon, CloseIcon, MoreIcon } from '../components/icons'
import { changeLayout } from '../core/layout'
import { hosts, templateHost } from './dockHosts'
import Resizer from './Resizer'


/* =========================
   Panels
   ========================= */

const TITLES: Record<PanelId, string> = { diagrams: 'Diagrams', palette: 'Palette', properties: 'Properties' }

// The smallest height of a panel that is open, so its heading and some of what is in it can always be seen.
const MIN_HEIGHT = 96

// Puts an element in this one. The panels are drawn into elements of their own, which are moved here, so what is in them is kept.
export function Attach({ host, ...props }: { host: HTMLElement } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { ref.current!.appendChild(host) }, [host])
  return <div ref={ref} {...props} />
}


/* =========================
   Dragging a panel
   ========================= */

// Where the panel that is being dragged would go: the side and the place in it, the line that shows it, and where the pointer is.
type Drag = { id: PanelId; side: Side | null; index: number; line: { left: number; top: number; width: number } | null; x: number; y: number }

const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))
let drag: Drag | null = null
const setDrag = (next: Drag | null) => { drag = next; listeners.forEach((l) => l()) }
const useDrag = () => useSyncExternalStore(subscribe, () => drag)

const ZONE = 160 // The width of the place to drop a panel at a side that has no panels.

// The edge of the workspace that a side that is not shown uses to take a panel.
const zoneOf = (side: Side) => {
  const box = document.querySelector('.workspace-row')!.getBoundingClientRect()
  return { left: side === 'left' ? box.left : box.right - ZONE, top: box.top, width: ZONE, height: box.height }
}

// Which side the pointer is over, and the place in it, from the panels that are there.
function target(id: PanelId, x: number, y: number, shown: Record<Side, boolean>): Drag {
  for (const side of SIDES) {
    const dock = shown[side] ? document.querySelector<HTMLElement>(`[data-dock="${side}"]`) : null
    const box = dock ? dock.getBoundingClientRect() : { ...zoneOf(side), right: 0, bottom: 0 }
    const right = dock ? box.right : box.left + box.width
    const bottom = dock ? box.bottom : box.top + box.height
    if (x < box.left || x > right || y < box.top || y > bottom) continue
    const others = dock ? [...dock.querySelectorAll<HTMLElement>('[data-panel]')].filter((p) => p.dataset.panel !== id) : []
    const index = others.filter((p) => { const r = p.getBoundingClientRect(); return y > r.top + r.height / 2 }).length
    if (!dock) return { id, side, index: 0, line: null, x, y }
    const before = others[index - 1]?.getBoundingClientRect().bottom ?? others[index]?.getBoundingClientRect().top ?? box.top + 8
    const after = others[index]?.getBoundingClientRect().top ?? before
    return { id, side, index, line: { left: box.left + 8, top: (before + after) / 2, width: box.width - 16 }, x, y }
  }
  return { id, side: null, index: 0, line: null, x, y }
}

// Starts dragging a panel by its heading. Nothing happens until the pointer has moved a little, so a click on the heading is still a click.
// Letting go drops the panel, and Escape, or letting go outside the sides, leaves it where it was.
function startDrag(id: PanelId, event: React.PointerEvent, shown: Record<Side, boolean>) {
  const startX = event.clientX
  const startY = event.clientY
  let began = false

  const onMove = (e: PointerEvent) => {
    if (!began && Math.hypot(e.clientX - startX, e.clientY - startY) < 5) return
    began = true
    document.body.classList.add('dock-dragging')
    setDrag(target(id, e.clientX, e.clientY, shown))
  }
  const finish = (drop: boolean) => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    window.removeEventListener('keydown', onKey, true)
    document.body.classList.remove('dock-dragging')
    const end = drag
    if (began) {
      setDrag(null)
      // The click that ends a drag is not a click on whatever is under the pointer.
      const stop = (e: Event) => e.stopPropagation()
      window.addEventListener('click', stop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', stop, true))
    }
    if (drop && end?.side) changeLayout((l) => movePanel(l, id, end.side!, end.index))
  }
  const onUp = () => finish(true)
  const onCancel = () => finish(false)
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    finish(false)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
  window.addEventListener('keydown', onKey, true)
}

// What shows while a panel is dragged: the panel under the pointer, the line where it would go, and a place to drop it at a side that has no panels.
export function DockDrag({ shown }: { shown: Record<Side, boolean> }) {
  const current = useDrag()
  if (!current) return null
  return createPortal(
    <>
      {SIDES.filter((side) => !shown[side]).map((side) => {
        const zone = zoneOf(side)
        return <div key={side} className="dock-zone" data-active={current.side === side ? '' : undefined} style={zone} />
      })}
      {current.line && <div className="dock-line" style={current.line} />}
      <div className="dock-ghost" style={{ left: current.x + 12, top: current.y + 12 }}>{TITLES[current.id]}</div>
    </>,
    document.body,
  )
}


/* =========================
   Dock
   ========================= */

type DockProps = {
  side: Side
  layout: Layout
  width: number
  shown: Record<Side, boolean> // Which sides are drawn, for the places a panel can be dropped.
  actions: Partial<Record<PanelId, React.ReactNode>> // The buttons at the end of the heading of a panel.
}

// One side of the model: the panels that are on it, one above the other, each with a heading that moves it and a line between it and the next
// that sets how tall each is.
export default function Dock({ side, layout, width, shown, actions }: DockProps) {
  const { panels } = layout.sides[side]
  const surface = useRef<HTMLDivElement>(null)

  // The panels that are open on each side of a line, which are the two that the line sets the heights of.
  const openAround = (at: number) => {
    const above = panels.slice(0, at).reverse().find((id) => !layout.collapsed[id])
    const under = panels.slice(at).find((id) => !layout.collapsed[id])
    return above && under ? ([above, under] as const) : null
  }

  // Moves the line by some pixels, from the heights the two panels have now.
  const resize = (above: PanelId, under: PanelId, change: number, from?: { a: number; b: number }) => {
    const a = from?.a ?? surface.current!.querySelector<HTMLElement>(`[data-panel="${above}"]`)!.offsetHeight
    const b = from?.b ?? surface.current!.querySelector<HTMLElement>(`[data-panel="${under}"]`)!.offsetHeight
    if (a + b < MIN_HEIGHT * 2) return
    const next = Math.min(a + b - MIN_HEIGHT, Math.max(MIN_HEIGHT, a + change)) / (a + b)
    changeLayout((l) => {
      const total = l.heights[above] + l.heights[under]
      return setHeights(l, { [above]: total * next, [under]: total * (1 - next) })
    })
  }

  const dragLine = (e: React.PointerEvent<HTMLDivElement>, above: PanelId, under: PanelId) => {
    e.preventDefault()
    const line = e.currentTarget
    line.setPointerCapture(e.pointerId)
    const from = { a: surface.current!.querySelector<HTMLElement>(`[data-panel="${above}"]`)!.offsetHeight, b: surface.current!.querySelector<HTMLElement>(`[data-panel="${under}"]`)!.offsetHeight }
    const startY = e.clientY
    const onMove = (m: PointerEvent) => resize(above, under, m.clientY - startY, from)
    const onUp = () => { line.removeEventListener('pointermove', onMove); line.removeEventListener('pointerup', onUp) }
    line.addEventListener('pointermove', onMove)
    line.addEventListener('pointerup', onUp)
  }

  const resizer = (
    <Resizer
      width={width}
      onChange={(next) => changeLayout((l) => setWidth(l, side, next))}
      min={WIDTH.min}
      max={WIDTH.max}
      initial={defaultLayout().sides[side].width}
      label={`Resize ${side} panels`}
      edge={side === 'left' ? 'right' : 'left'}
    />
  )

  return (
    <>
      {side === 'right' && resizer}
      <div className="dock" data-dock={side} style={{ width }}>
        <div className="dock-surface" ref={surface}>
          {panels.map((id, at) => {
            const around = at > 0 ? openAround(at) : null
            return (
              <Panel key={id} id={id} layout={layout} shown={shown} actions={actions[id]} before={at > 0 && (
                <div
                  className="dock-divider"
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label="Resize panels"
                  tabIndex={around ? 0 : -1}
                  data-resizable={around ? '' : undefined}
                  onPointerDown={(e) => around && dragLine(e, around[0], around[1])}
                  onDoubleClick={() => around && changeLayout((l) => setHeights(l, { [around[0]]: defaultLayout().heights[around[0]], [around[1]]: defaultLayout().heights[around[1]] }))}
                  onKeyDown={(e) => {
                    if (!around || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
                    e.preventDefault()
                    resize(around[0], around[1], e.key === 'ArrowUp' ? -16 : 16)
                  }}
                />
              )} />
            )
          })}
        </div>
      </div>
      {side === 'left' && resizer}
    </>
  )
}

type PanelProps = { id: PanelId; layout: Layout; shown: Record<Side, boolean>; actions?: React.ReactNode; before: React.ReactNode }

// A panel: its heading, and under it what it holds, which scrolls by itself. Collapsing it leaves only the heading.
function Panel({ id, layout, shown, actions, before }: PanelProps) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const dragging = useDrag()?.id === id
  const collapsed = layout.collapsed[id]
  const side = sideOf(layout, id)
  const place = layout.sides[side].panels.indexOf(id)
  const last = layout.sides[side].panels.length - 1
  const title = TITLES[id]

  return (
    <>
      {before}
      <section className="dock-panel" data-panel={id} data-collapsed={collapsed ? '' : undefined} data-dragging={dragging ? '' : undefined} aria-label={title} style={collapsed ? undefined : { flex: `${layout.heights[id]} 1 0` }}>
        <header className="dock-head" onPointerDown={(e) => e.button === 0 && !(e.target as HTMLElement).closest('button') && startDrag(id, e, shown)} onClick={(e) => !(e.target as HTMLElement).closest('button') && changeLayout((l) => toggleCollapsed(l, id))}>
          <button className="icon-button" aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${title}`} aria-expanded={!collapsed} onClick={() => changeLayout((l) => toggleCollapsed(l, id))}>
            {collapsed ? <ChevronRightIcon /> : <ChevronDownIcon />}
          </button>
          <h2>{title}</h2>
          {actions}
          <button className="icon-button" aria-label={`${title} options`} aria-haspopup="menu" onClick={(e) => setMenu(below(e.currentTarget))}><MoreIcon /></button>
        </header>
        <Attach className="dock-body" host={hosts[id]} hidden={collapsed} />
        {menu && (
          <ContextMenu
            x={menu.x}
            y={menu.y}
            onClose={() => setMenu(null)}
            items={grouped(
              [
                { label: 'Move to left', disabled: side === 'left', onSelect: () => changeLayout((l) => movePanel(l, id, 'left')) },
                { label: 'Move to right', disabled: side === 'right', onSelect: () => changeLayout((l) => movePanel(l, id, 'right')) },
              ],
              [
                { label: 'Move up', disabled: place === 0, onSelect: () => changeLayout((l) => nudgePanel(l, id, -1)) },
                { label: 'Move down', disabled: place === last, onSelect: () => changeLayout((l) => nudgePanel(l, id, 1)) },
              ],
              [{ label: collapsed ? 'Expand' : 'Collapse', onSelect: () => changeLayout((l) => toggleCollapsed(l, id)) }],
            )}
          />
        )}
      </section>
    </>
  )
}



/* =========================
   Template dock
   ========================= */

// While the template is open it is at the right in place of the panels there, which come back when it is closed.
export function TemplateDock({ width, onChange, onClose, min, max, initial }: { width: number; onChange: (width: number) => void; onClose: () => void; min: number; max: number; initial: number }) {
  return (
    <>
      <Resizer width={width} onChange={onChange} min={min} max={max} initial={initial} label="Resize template" edge="left" />
      <div className="dock" data-dock="template" style={{ width }}>
        <div className="dock-surface">
          <section className="dock-panel" aria-label="Template">
            <header className="dock-head">
              <h2>Template</h2>
              <button className="icon-button" aria-label="Close template" onClick={onClose}><CloseIcon /></button>
            </header>
            <Attach className="dock-body" host={templateHost} />
          </section>
        </div>
      </div>
    </>
  )
}
