import { useSyncExternalStore } from 'react'




/* =========================
   Keys held while using a canvas
   ========================= */

// The keys that move the view when the pointer is dragged, on every diagram: Ctrl, or Space. React Flow is given Ctrl, and Space
// through useSpaceHeld, because Space has to be let go of when the window loses focus, which React Flow does not do. The canvases
// that draw their own pictures check isPanning, so a press on the picture does not start something else.
export const PAN_KEYS = ['Control']

// Which keys are down. The page also has the class ctrl-held while Ctrl is down. Shift keeps a dragged box to one direction, and Space is for moving the view.
// The hand is the Pan button: while it is on, dragging moves the view, as it does while Space or Ctrl is down.
export const held = { space: false, shift: false, hand: false }

const watchers = new Set<() => void>()
const hold = (key: 'space' | 'hand', down: boolean) => {
  if (held[key] === down) return
  held[key] = down
  watchers.forEach((w) => w())
}
const holdSpace = (down: boolean) => hold('space', down)
export const setHand = (on: boolean) => hold('hand', on)

// Whether Space is down, for a canvas to let the pointer move the view while it is.
export const useSpaceHeld = () => useSyncExternalStore((w) => (watchers.add(w), () => watchers.delete(w)), () => held.space)

// Whether Space is down or the hand is on, for a canvas to stop boxes being dragged and picked while it is. Ctrl is not in it: pressing Ctrl does not redraw the diagram.
export const usePanning = () => useSyncExternalStore((w) => (watchers.add(w), () => watchers.delete(w)), () => held.space || held.hand)
export const useHand = () => useSyncExternalStore((w) => (watchers.add(w), () => watchers.delete(w)), () => held.hand)

export const isPanning = (event: { ctrlKey: boolean }) => event.ctrlKey || held.space || held.hand

// Escape stops what is being dragged. This calls cancel when Escape is pressed, until the function it returns is called, which
// every drag does when it ends. Escape is taken here, so it does not also clear what is picked.
export const drags = { active: 0 } // How many drags are going on, so Escape in one does not also clear what is picked.
export function whileDragging(cancel: () => void) {
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.stopImmediatePropagation()
    cancel()
  }
  drags.active += 1
  window.addEventListener('keydown', key, true)
  return () => {
    drags.active -= 1
    window.removeEventListener('keydown', key, true)
  }
}

// How far, in pixels on the screen, something has to be dragged before Shift keeps it to a direction, so a small slip does not
// decide it. It is pixels and not diagram units, so it feels the same at every zoom.
export const AXIS_LOCK_PX = 10

const typing = (target: EventTarget | null) => !!(target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Shift') held.shift = true
    if (e.key === 'Control') document.documentElement.classList.add('ctrl-held')
    if (e.code === 'Space' && !typing(e.target)) {
      holdSpace(true)
      // Space on the canvas moves the view, so it must not also press a button or scroll the page.
      if (!(e.target as HTMLElement).closest?.('button, a')) e.preventDefault()
    }
  })
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift') held.shift = false
    if (e.key === 'Control') document.documentElement.classList.remove('ctrl-held')
    if (e.code === 'Space') holdSpace(false)
  })
  // Keys let go while the window was not looking are not left down.
  window.addEventListener('blur', () => {
    holdSpace(false)
    held.shift = false
    document.documentElement.classList.remove('ctrl-held')
  })
}
