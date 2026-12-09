import { useSyncExternalStore } from 'react'


/* =========================
   Presenting a screen
   ========================= */

// Presenting shows one screen of a wireframe on its own, with the rest of the app hidden. It is not saved: the app never starts presenting. "shown"
// holds the parts that clicks have shown or hidden since the screen was reached.
export type Present = { diagramId: string; screenId: string; shown: Record<string, boolean> } | null

let state: Present = null
let fullscreen = false
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))

function set(next: Present) {
  const was = state !== null
  state = next
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('presenting', next !== null)
  // The window fills the screen while presenting. Where that is not allowed, the app is still hidden and the window stays as it is.
  if (typeof document !== 'undefined' && !was && next) document.documentElement.requestFullscreen?.().catch(() => {})
  if (typeof document !== 'undefined' && was && !next && document.fullscreenElement) document.exitFullscreen().catch(() => {})
  listeners.forEach((l) => l())
}

export const startPresent = (diagramId: string, screenId: string) => set({ diagramId, screenId, shown: {} })
export const endPresent = () => set(null)
export const getPresent = () => state

// A click that goes to a screen. A part that was shown or hidden on the screen before is as it started.
export const goToScreen = (diagramId: string, screenId: string) => state && set({ diagramId, screenId, shown: {} })

export const setShown = (id: string, on: boolean) => state && set({ ...state, shown: { ...state.shown, [id]: on } })

export const usePresent = () => useSyncExternalStore(subscribe, () => state)

// Leaving full screen with Escape ends presenting too. This only follows a full screen that began while presenting.
if (typeof document !== 'undefined') {
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) fullscreen = true
    else if (fullscreen) {
      fullscreen = false
      if (state) set(null)
    }
  })
}
