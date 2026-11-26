import { useSyncExternalStore } from 'react'


/* =========================
   View settings
   ========================= */

// Settings about how things look, not about the project. They are remembered between launches.

const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))

const GRID_KEY = 'aekumi.grid'
const SNAP_KEY = 'aekumi.snap'
const SIDEBAR_KEY = 'aekumi.sidebarWidth'

// A switch that is on unless it was switched off.
function useSwitch(key: string) {
  const on = useSyncExternalStore(subscribe, () => localStorage.getItem(key) !== 'off')
  const setOn = (next: boolean) => {
    localStorage.setItem(key, next ? 'on' : 'off')
    listeners.forEach((l) => l())
  }
  return [on, setOn] as const
}

export const useGrid = () => useSwitch(GRID_KEY)
export const useSnap = () => useSwitch(SNAP_KEY)

export const SIDEBAR = { min: 160, max: 420, default: 216 }

const clampSidebar = (width: number) => Math.round(Math.min(SIDEBAR.max, Math.max(SIDEBAR.min, width)))

// The width is kept within its limits, even if the saved value is odd.
export function useSidebarWidth() {
  const width = useSyncExternalStore(subscribe, () => clampSidebar(Number(localStorage.getItem(SIDEBAR_KEY)) || SIDEBAR.default))
  const setWidth = (next: number) => {
    localStorage.setItem(SIDEBAR_KEY, String(clampSidebar(next)))
    listeners.forEach((l) => l())
  }
  return [width, setWidth] as const
}
