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

// The grid is on unless it was switched off.
export function useGrid() {
  const grid = useSyncExternalStore(subscribe, () => localStorage.getItem(GRID_KEY) !== 'off')
  const setGrid = (on: boolean) => {
    localStorage.setItem(GRID_KEY, on ? 'on' : 'off')
    listeners.forEach((l) => l())
  }
  return [grid, setGrid] as const
}

// Snapping to the grid is on unless it was switched off.
export function useSnap() {
  const snap = useSyncExternalStore(subscribe, () => localStorage.getItem(SNAP_KEY) !== 'off')
  const setSnap = (on: boolean) => {
    localStorage.setItem(SNAP_KEY, on ? 'on' : 'off')
    listeners.forEach((l) => l())
  }
  return [snap, setSnap] as const
}

export const SIDEBAR ={ min: 160, max: 420, default: 216 }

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
