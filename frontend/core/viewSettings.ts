import { useSyncExternalStore } from 'react'
import { directionOf } from '../../shared/arrange'
import type { Direction } from '../../shared/layout'
import type { DiagramType } from '../../shared/schema'
import { themeOf } from './theme'
import type { Theme } from './theme'


/* =========================
   View settings
   ========================= */

// Settings about how things look, not about the project. They are remembered between launches.

const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))

const GRID_KEY = 'aekumi.grid'
const SNAP_KEY = 'aekumi.snap'
const SIDEBAR_KEY = 'aekumi.sidebarWidth'
const THEME_KEY = 'aekumi.theme'
const PANEL_KEY = 'aekumi.propertiesPanel'

// A switch that is on unless it was switched off.
function useSwitch(key: string) {
  const on = useSyncExternalStore(subscribe, () => localStorage.getItem(key) !== 'off')
  const setOn = (next: boolean) => {
    localStorage.setItem(key, next ? 'on' : 'off')
    listeners.forEach((l) => l())
  }
  return [on, setOn] as const
}

// Whether the properties panel is open. It is closed until it is opened, and stays as it was left.
export function usePropertiesPanel() {
  const open = useSyncExternalStore(subscribe, () => localStorage.getItem(PANEL_KEY) === 'on')
  const setOpen = (next: boolean) => {
    localStorage.setItem(PANEL_KEY, next ? 'on' : 'off')
    listeners.forEach((l) => l())
  }
  return [open, setOpen] as const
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

// Whether the app is light or dark.
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => themeOf(localStorage.getItem(THEME_KEY)))
  const setTheme = (next: Theme) => {
    localStorage.setItem(THEME_KEY, next)
    listeners.forEach((l) => l())
  }
  return [theme, setTheme] as const
}

// The direction Arrange reads in, kept for each kind of diagram. It is left to right until it is changed.
const arrangeKey = (diagram: DiagramType) => `aekumi.arrange.${diagram}`

// The same, for code that is not a component, such as a template that makes a new diagram.
export const arrangeDirection = (diagram: DiagramType): Direction => directionOf(typeof localStorage === 'undefined' ? null : localStorage.getItem(arrangeKey(diagram)))

export function useArrangeDirection(diagram: DiagramType) {
  const key = arrangeKey(diagram)
  const direction = useSyncExternalStore(subscribe, () => directionOf(localStorage.getItem(key)))
  const setDirection = (next: Direction) => {
    localStorage.setItem(key, next)
    listeners.forEach((l) => l())
  }
  return [direction, setDirection] as const
}
