import { useSyncExternalStore } from 'react'
import type { DialogRequest } from '../../shared/dialog'

export type { DialogRequest }


/* =========================
   Dialogs
   ========================= */

// The main process asks questions, such as "Save changes?", and waits for the answer shown here.

let queue: DialogRequest[] = []
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))
const notify = () => listeners.forEach((l) => l())

// The oldest question that has not been answered yet.
export const useDialog = () => useSyncExternalStore(subscribe, () => queue[0] ?? null)

export function showDialog(request: DialogRequest) {
  queue = [...queue, request]
  notify()
}

// Sends the chosen button's position back, then moves on to the next question if there is one.
export function answerDialog(index: number) {
  const [first, ...rest] = queue
  if (!first) return
  queue = rest
  notify()
  window.aekumi.answerDialog(first.id, index)
}
