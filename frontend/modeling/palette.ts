import { useEffect, useSyncExternalStore } from 'react'
import type { ContextItem } from '../components/ContextMenu'


/* =========================
   Palette
   ========================= */

// What can be added to the diagram on screen, for the Palette in the sidebar. It is what the Add menu of the diagram lists, so the two never differ and
// each rule about what can be added where stays with the diagram. A diagram is given where on the screen an item was dropped, and decides what that means.
type Source = { items: (screen?: { x: number; y: number }) => ContextItem[] }

export const PALETTE_TYPE = 'application/x-aekumi-palette'

let source: Source | null = null
let signature = ''
const listeners = new Set<() => void>()

// The items with the separators taken out and the items of a group in line, so an item is known by its place in this list.
const flat = (items: ContextItem[]) => items.flatMap((item) => (item === 'separator' ? [] : 'items' in item ? item.items : [item]))

// A diagram gives its items on every render. The sidebar only draws again when what is listed has changed, and an item is looked up as it is clicked,
// so what it does is never out of date.
export function usePaletteSource(items: Source['items']) {
  useEffect(() => {
    source = { items }
    const next = JSON.stringify(flat(items()).map((i) => [i.label, i.disabled, i.detail]))
    if (next === signature) return
    signature = next
    listeners.forEach((l) => l())
  })
  useEffect(() => () => {
    source = null
    signature = ''
    listeners.forEach((l) => l())
  }, [])
}

// What the Palette lists now. It is empty when no diagram is on screen.
export function usePalette() {
  useSyncExternalStore((cb) => (listeners.add(cb), () => void listeners.delete(cb)), () => signature)
  return source?.items() ?? []
}

// Adds the item that is at this place in the list, where on the screen it was dropped when it was dragged.
export function addFromPalette(index: number, screen?: { x: number; y: number }) {
  const item = source && flat(source.items(screen))[index]
  if (item && !item.disabled) item.onSelect()
}
