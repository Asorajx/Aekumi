import { useEffect } from 'react'
import { isSettingsOpen } from '../core/settingsPage'


/* =========================
   Zooming from outside the canvas
   ========================= */

// What can be asked of the view of the diagram that is open: from the View menu, and from the keyboard. Every kind of diagram
// has a canvas, and each one listens here and does it with its own picture.
export type ViewCommand = 'zoomIn' | 'zoomOut' | 'actualSize' | 'fit' | 'zoomToSelection' | 'present'

export const VIEW_KEYS: Record<string, ViewCommand> = { '=': 'zoomIn', '+': 'zoomIn', '-': 'zoomOut', '0': 'actualSize', '1': 'fit', '2': 'zoomToSelection' }

const listeners = new Set<(command: ViewCommand) => void>()

export const runViewCommand = (command: ViewCommand) => listeners.forEach((l) => l(command))

// A canvas asks to be told, for as long as it is on screen.
export function useViewCommands(handle: (command: ViewCommand) => void) {
  useEffect(() => {
    listeners.add(handle)
    return () => void listeners.delete(handle)
  })
}

// Ctrl and = or + zooms in, Ctrl and - zooms out, Ctrl and 0 is actual size, Ctrl and 1 fits the diagram, Ctrl and 2 zooms to
// what is picked. Typing in a field is left alone.
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (isSettingsOpen() || !(e.ctrlKey || e.metaKey) || e.altKey || (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')) return
    const command = VIEW_KEYS[e.key]
    if (!command) return
    e.preventDefault()
    e.stopImmediatePropagation()
    runViewCommand(command)
  }, true)
}
