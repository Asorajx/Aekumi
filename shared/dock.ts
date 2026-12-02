/* =========================
   Dock layout
   ========================= */

// Where the panels of the model workspace are: which side each is on, in what order, how wide each side is, how tall each panel is, and which are
// collapsed. It is plain data with functions that return a new layout, so it does not depend on how the panels are drawn.

export const PANELS = ['diagrams', 'palette', 'properties'] as const
export type PanelId = (typeof PANELS)[number]
export type Side = 'left' | 'right'
export const SIDES: Side[] = ['left', 'right']

export type Dock = { panels: PanelId[]; width: number; visible: boolean }
export type Layout = {
  version: 1
  sides: Record<Side, Dock>
  heights: Record<PanelId, number> // Relative to the other panels on the same side.
  collapsed: Record<PanelId, boolean>
}

export const LAYOUT_KEY = 'aekumi.layout'
export const WIDTH = { min: 200, max: 480, left: 216, right: 272 }
export const MIN_CANVAS = 480

const DEFAULT_SIDE: Record<PanelId, Side> = { diagrams: 'left', palette: 'right', properties: 'right' }

export const defaultLayout = (): Layout => ({
  version: 1,
  sides: {
    left: { panels: ['diagrams'], width: WIDTH.left, visible: true },
    right: { panels: ['palette', 'properties'], width: WIDTH.right, visible: true },
  },
  heights: { diagrams: 100, palette: 35, properties: 65 },
  collapsed: { diagrams: false, palette: false, properties: false },
})

const clampWidth = (width: number) => Math.round(Math.min(WIDTH.max, Math.max(WIDTH.min, width)))
const isPanel = (value: unknown): value is PanelId => PANELS.includes(value as PanelId)
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

// The side a panel is on, and its place in it.
export const sideOf = (layout: Layout, id: PanelId): Side => (layout.sides.left.panels.includes(id) ? 'left' : 'right')

// A side with no panels is not shown.
export const isEmpty = (layout: Layout, side: Side) => layout.sides[side].panels.length === 0


/* =========================
   Reading and repairing
   ========================= */

// A layout from saved data. Whatever is wrong with it is put right: a panel that is missing goes back to its own side, one that is there twice is
// kept once, and a number that is not usable is replaced. Anything that is not a layout at all gives null.
export function parseLayout(raw: unknown): Layout | null {
  if (typeof raw !== 'object' || raw === null || (raw as { version?: unknown }).version !== 1) return null
  const saved = raw as { sides?: Record<string, Partial<Dock>>; heights?: Record<string, unknown>; collapsed?: Record<string, unknown> }
  const layout = defaultLayout()
  const seen = new Set<PanelId>()
  for (const side of SIDES) {
    const from = saved.sides?.[side]
    const panels = Array.isArray(from?.panels) ? from.panels.filter((id): id is PanelId => isPanel(id) && !seen.has(id) && !!seen.add(id)) : []
    layout.sides[side] = {
      panels,
      width: isNumber(from?.width) ? clampWidth(from.width) : layout.sides[side].width,
      visible: typeof from?.visible === 'boolean' ? from.visible : true,
    }
  }
  for (const id of PANELS) {
    if (!seen.has(id)) layout.sides[DEFAULT_SIDE[id]].panels.push(id)
    const height = saved.heights?.[id]
    if (isNumber(height) && height > 0) layout.heights[id] = height
    if (typeof saved.collapsed?.[id] === 'boolean') layout.collapsed[id] = saved.collapsed[id] as boolean
  }
  return layout
}

// The layout from the saved data, or the default when there is none or it cannot be read.
export function loadLayout(read: (key: string) => string | null): Layout {
  try {
    return parseLayout(JSON.parse(read(LAYOUT_KEY) ?? 'null')) ?? defaultLayout()
  } catch {
    return defaultLayout()
  }
}


/* =========================
   Changing
   ========================= */

// Puts a panel at a place in a side (the end when no place is given). A side that gets a panel is shown.
export function movePanel(layout: Layout, id: PanelId, side: Side, at?: number): Layout {
  const sides = { left: { ...layout.sides.left }, right: { ...layout.sides.right } }
  for (const s of SIDES) sides[s].panels = sides[s].panels.filter((p) => p !== id)
  const panels = [...sides[side].panels]
  panels.splice(at === undefined ? panels.length : Math.max(0, Math.min(at, panels.length)), 0, id)
  sides[side] = { ...sides[side], panels, visible: true }
  return { ...layout, sides }
}

// Moves a panel one place up or down in its side. At the end of its side it stays.
export function nudgePanel(layout: Layout, id: PanelId, by: -1 | 1): Layout {
  const side = sideOf(layout, id)
  const at = layout.sides[side].panels.indexOf(id)
  return at + by < 0 || at + by >= layout.sides[side].panels.length ? layout : movePanel(layout, id, side, at + by)
}

export const setWidth = (layout: Layout, side: Side, width: number): Layout => ({ ...layout, sides: { ...layout.sides, [side]: { ...layout.sides[side], width: clampWidth(width) } } })

export const setVisible = (layout: Layout, side: Side, visible: boolean): Layout => ({ ...layout, sides: { ...layout.sides, [side]: { ...layout.sides[side], visible } } })

export const toggleCollapsed = (layout: Layout, id: PanelId): Layout => ({ ...layout, collapsed: { ...layout.collapsed, [id]: !layout.collapsed[id] } })

// Sets the heights of some panels. A height that is not above nothing is left as it was.
export const setHeights = (layout: Layout, heights: Partial<Record<PanelId, number>>): Layout => {
  const next = { ...layout.heights }
  for (const id of PANELS) if (isNumber(heights[id]) && heights[id]! > 0) next[id] = heights[id]!
  return { ...layout, heights: next }
}


/* =========================
   Fitting the window
   ========================= */

export type Fit = { left: number; right: number } // The width each side is drawn at, and 0 when it is not shown.

// The widths the sides are drawn at in a window. A side with panels that is shown keeps its saved width as long as the canvas keeps its minimum. When it
// does not, the sides are narrowed, and only then is one left out, the one that was not kept first. The saved layout is not changed, so the sides come
// back when there is room. A side that is being used can be named in keep.
export function fit(layout: Layout, windowWidth: number, keep?: Side, minCanvas = MIN_CANVAS): Fit {
  const shown = (side: Side) => layout.sides[side].visible && !isEmpty(layout, side)
  const widths: Fit = { left: shown('left') ? layout.sides.left.width : 0, right: shown('right') ? layout.sides.right.width : 0 }
  const room = windowWidth - minCanvas
  const over = () => widths.left + widths.right - room
  for (const side of SIDES) if (over() > 0 && widths[side]) widths[side] = Math.max(WIDTH.min, widths[side] - over())
  for (const side of keep === 'left' ? (['right', 'left'] as const) : (['left', 'right'] as const)) if (over() > 0) widths[side] = 0
  return widths
}
