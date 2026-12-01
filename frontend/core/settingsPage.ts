import { useSyncExternalStore } from 'react'


/* =========================
   Settings page
   ========================= */

// Whether the Settings page is open over the app. It is not saved: the app always starts on the project. Opening it changes nothing underneath.
let open = false
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))

function show(next: boolean) {
  if (open === next) return
  open = next
  listeners.forEach((l) => l())
}

// For the keys of the diagram underneath, which must not act while Settings is open.
export const isSettingsOpen = () => open

export const openSettings = () => show(true)
export const closeSettings = () => show(false)
export const toggleSettings = () => show(!open)
export const useSettingsOpen = () => useSyncExternalStore(subscribe, () => open)
