import { useLayoutEffect } from 'react'
import { useTheme } from '../core/viewSettings'


/* =========================
   Theme
   ========================= */

// Puts the theme on the page, and gives the window's title bar the colours of the page.
export function useApplyTheme() {
  const [theme] = useTheme()
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    const css = getComputedStyle(document.documentElement)
    window.aekumi.titlebar(css.getPropertyValue('--bg').trim(), css.getPropertyValue('--text').trim())
  }, [theme])
}
