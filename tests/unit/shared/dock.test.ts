import { describe, expect, it } from 'vitest'
import { PANELS, WIDTH, defaultLayout, fit, isEmpty, loadLayout, movePanel, nudgePanel, parseLayout, setHeights, setVisible, setWidth, sideOf, toggleCollapsed } from '../../../shared/dock'
import type { Layout } from '../../../shared/dock'


/* =========================
   Dock layout
   ========================= */

const saved = (values: Record<string, string>) => (key: string) => values[key] ?? null
const everyPanelOnce = (layout: Layout) => expect([...layout.sides.left.panels, ...layout.sides.right.panels].sort()).toEqual([...PANELS].sort())

describe('default', () => {
  it('has the diagrams on the left, and the palette above the properties on the right', () => {
    const layout = defaultLayout()
    expect(layout.sides.left.panels).toEqual(['diagrams'])
    expect(layout.sides.right.panels).toEqual(['palette', 'properties'])
    expect(layout.heights.palette / (layout.heights.palette + layout.heights.properties)).toBeCloseTo(0.35)
  })
})

describe('moving', () => {
  it('puts a panel on the other side at a place, and keeps every panel once', () => {
    const layout = movePanel(defaultLayout(), 'diagrams', 'right', 1)
    expect(layout.sides.right.panels).toEqual(['palette', 'diagrams', 'properties'])
    expect(isEmpty(layout, 'left')).toBe(true)
    everyPanelOnce(layout)
  })

  it('reorders in the same side, and a place past the end is the end', () => {
    expect(movePanel(defaultLayout(), 'palette', 'right', 9).sides.right.panels).toEqual(['properties', 'palette'])
    expect(nudgePanel(defaultLayout(), 'properties', -1).sides.right.panels).toEqual(['properties', 'palette'])
    expect(nudgePanel(defaultLayout(), 'palette', -1)).toEqual(defaultLayout())
  })

  it('shows a side that gets a panel', () => {
    const layout = movePanel(setVisible(defaultLayout(), 'left', false), 'palette', 'left')
    expect(layout.sides.left.visible).toBe(true)
    expect(sideOf(layout, 'palette')).toBe('left')
  })

  it('does not change the layout it was given', () => {
    const layout = defaultLayout()
    movePanel(layout, 'diagrams', 'right')
    expect(layout).toEqual(defaultLayout())
  })
})

describe('sizes', () => {
  it('keeps the width of a side between its smallest and largest', () => {
    expect(setWidth(defaultLayout(), 'left', 10).sides.left.width).toBe(WIDTH.min)
    expect(setWidth(defaultLayout(), 'right', 9999).sides.right.width).toBe(WIDTH.max)
    expect(setWidth(defaultLayout(), 'right', 300.4).sides.right.width).toBe(300)
  })

  it('sets heights and ignores one that is not above nothing', () => {
    const layout = setHeights(defaultLayout(), { palette: 50, properties: 0, diagrams: NaN })
    expect(layout.heights).toEqual({ diagrams: 100, palette: 50, properties: 65 })
  })

  it('collapses and expands a panel', () => {
    const layout = toggleCollapsed(defaultLayout(), 'palette')
    expect(layout.collapsed.palette).toBe(true)
    expect(toggleCollapsed(layout, 'palette').collapsed.palette).toBe(false)
  })
})

describe('saved data', () => {
  it('comes back as it was saved', () => {
    const layout = setWidth(movePanel(defaultLayout(), 'diagrams', 'right', 0), 'right', 330)
    expect(parseLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout)
  })

  it('is put right when it is wrong', () => {
    const layout = parseLayout({
      version: 1,
      sides: { left: { panels: ['palette', 'palette', 'nothing'], width: 'wide', visible: 'yes' }, right: { panels: ['palette', 'diagrams'], width: 5000 } },
      heights: { palette: -3, properties: 80 },
      collapsed: { palette: 1, diagrams: true },
    })!
    expect(layout.sides.left.panels).toEqual(['palette'])
    expect(layout.sides.right.panels).toEqual(['diagrams', 'properties'])
    expect(layout.sides.left.width).toBe(WIDTH.left)
    expect(layout.sides.right.width).toBe(WIDTH.max)
    expect(layout.heights).toEqual({ diagrams: 100, palette: 35, properties: 80 })
    expect(layout.collapsed).toEqual({ diagrams: true, palette: false, properties: false })
    everyPanelOnce(layout)
  })

  it('is the default when there is none, and when it cannot be used', () => {
    expect(loadLayout(saved({}))).toEqual(defaultLayout())
    for (const text of ['', 'not json', 'null', '[]', '{"version":2}']) expect(loadLayout(saved({ 'aekumi.layout': text }))).toEqual(defaultLayout())
  })
})

describe('fitting the window', () => {
  it('keeps the saved widths when the canvas has room', () => {
    expect(fit(defaultLayout(), 1400)).toEqual({ left: WIDTH.left, right: WIDTH.right })
  })

  it('does not draw a side that is hidden or empty', () => {
    expect(fit(setVisible(defaultLayout(), 'left', false), 1400)).toEqual({ left: 0, right: WIDTH.right })
    expect(fit(movePanel(defaultLayout(), 'diagrams', 'right'), 1400)).toEqual({ left: 0, right: WIDTH.right })
  })

  it('narrows the sides before it leaves one out, and does not change the layout', () => {
    const layout = defaultLayout()
    const { left, right } = fit(layout, 960)
    expect(left).toBeGreaterThanOrEqual(WIDTH.min)
    expect(right).toBeGreaterThanOrEqual(WIDTH.min)
    expect(960 - left - right).toBeGreaterThanOrEqual(480)
    expect(layout).toEqual(defaultLayout())
  })

  it('leaves out the side that is not being used when even the narrowest sides do not fit', () => {
    expect(fit(defaultLayout(), 800, 'left')).toEqual({ left: WIDTH.min, right: 0 })
    expect(fit(defaultLayout(), 800, 'right')).toEqual({ left: 0, right: WIDTH.min })
  })
})
