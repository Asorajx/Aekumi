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

// Questions the app asks itself, such as about an export that is too large. They have numbers below zero, so they are never taken for the main
// process's, and the answer comes back here.
let asked = 0
const answers = new Map<number, (index: number) => void>()

export function askHere(request: Omit<DialogRequest, 'id'>): Promise<number> {
  const id = --asked
  return new Promise((resolve) => {
    answers.set(id, resolve)
    showDialog({ ...request, id })
  })
}

// Sends the chosen button's position back, then moves on to the next question if there is one.
export function answerDialog(index: number) {
  const [first, ...rest] = queue
  if (!first) return
  queue = rest
  notify()
  const here = answers.get(first.id)
  if (here) {
    answers.delete(first.id)
    here(index)
  } else window.aekumi.answerDialog(first.id, index)
}
