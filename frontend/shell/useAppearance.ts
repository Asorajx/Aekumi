import { useLayoutEffect, useSyncExternalStore } from 'react'
import { resolveMode, variablesFor } from '../../shared/appearance'
import type { Resolved } from '../../shared/appearance'
import { useAppearance } from '../core/viewSettings'


/* =========================
   Appearance
   ========================= */

const query = typeof window === 'undefined' ? null : window.matchMedia('(prefers-color-scheme: dark)')

// Whether the system is using a dark appearance, kept up to date while the app runs.
export function useSystemDark() {
  return useSyncExternalStore(
    (onChange) => (query?.addEventListener('change', onChange), () => query?.removeEventListener('change', onChange)),
    () => query?.matches ?? false,
  )
}

// The mode that is on screen: Light or Dark, with System decided by the system.
export function useResolvedMode(): Resolved {
  const { mode } = useAppearance()
  return resolveMode(mode, useSystemDark())
}

// Puts the appearance on the page, and gives the window's title bar the colours of the page. The page's colour variables are set on its root,
// so everything that uses them follows.
export function useApplyAppearance() {
  const { environment, accent } = useAppearance()
  const mode = useResolvedMode()
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = mode
    for (const [name, value] of Object.entries(variablesFor(environment, accent, mode))) root.style.setProperty(name, value)
    const css = getComputedStyle(root)
    window.aekumi.titlebar(css.getPropertyValue('--bg').trim(), css.getPropertyValue('--text').trim())
  }, [environment, accent, mode])
}
