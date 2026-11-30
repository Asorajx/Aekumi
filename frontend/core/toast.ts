import { useSyncExternalStore } from 'react'


/* =========================
   Toast
   ========================= */

// A short message that goes away by itself. A new one replaces the one on screen.
const SHOWN_FOR = 5000

let text: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))
const set = (next: string | null) => {
  text = next
  listeners.forEach((l) => l())
}

export const useToast = () => useSyncExternalStore(subscribe, () => text)

export const currentToast = () => text

export function showToast(message: string) {
  clearTimeout(timer)
  set(message)
  timer = setTimeout(() => set(null), SHOWN_FOR)
}
