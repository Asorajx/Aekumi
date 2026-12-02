import { useSyncExternalStore } from 'react'
import { LAYOUT_KEY, defaultLayout, isEmpty, loadLayout, setVisible } from '../../shared/dock'
import type { Layout, Side } from '../../shared/dock'


/* =========================
   Workspace layout
   ========================= */

// Where the panels of the model are. It is remembered between launches. Whether the template is open is not, and it never changes the layout.

const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))
const emit = () => listeners.forEach((l) => l())

let layout: Layout = loadLayout((key) => localStorage.getItem(key))
let template = false

export const useLayout = () => useSyncExternalStore(subscribe, () => layout)

export function changeLayout(change: (layout: Layout) => Layout) {
  const next = change(layout)
  if (next === layout) return
  layout = next
  localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
  emit()
}

// Puts the panels back where they start. Nothing else that is saved is changed.
export const resetLayout = () => changeLayout(() => defaultLayout())

export const useTemplateOpen = () => useSyncExternalStore(subscribe, () => template)

export function setTemplateOpen(open: boolean) {
  if (open === template) return
  template = open
  emit()
}

// Shows or hides a side, unless it has no panels. The template is at the right while it is open, so there it is closed instead.
export function toggleSide(side: Side) {
  if (side === 'right' && template) setTemplateOpen(false)
  else changeLayout((l) => (isEmpty(l, side) ? l : setVisible(l, side, !l.sides[side].visible)))
}

// The width of the window, for fitting the sides to it.
export function useWindowWidth() {
  return useSyncExternalStore(
    (cb) => (window.addEventListener('resize', cb), () => window.removeEventListener('resize', cb)),
    () => window.innerWidth,
  )
}
