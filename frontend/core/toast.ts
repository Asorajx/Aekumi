import { useSyncExternalStore } from 'react'


/* =========================
   Toast
   ========================= */

// A short message that goes away by itself. A new one replaces the one on screen. A message with a button stays until
// the button is used or it is closed.
const SHOWN_FOR = 5000

export type ToastAction = { label: string; run: () => void }
type Shown = { text: string; action?: ToastAction }

let shown: Shown | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))
const set = (next: Shown | null) => {
  shown = next
  listeners.forEach((l) => l())
}

export const useToast = () => useSyncExternalStore(subscribe, () => shown)

export const currentToast = () => shown?.text ?? null

export function showToast(message: string, action?: ToastAction) {
  clearTimeout(timer)
  set({ text: message, action })
  if (!action) timer = setTimeout(() => set(null), SHOWN_FOR)
}

export function hideToast() {
  clearTimeout(timer)
  set(null)
}
