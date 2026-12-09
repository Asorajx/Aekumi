import { useSyncExternalStore } from 'react'
import type { Op } from '../../shared/schema'
import { createWriteQueue } from '../../shared/writeQueue'
import type { WriteState } from '../../shared/writeQueue'


/* =========================
   Save status
   ========================= */

// Every change goes to the project file through this queue. If the file cannot be written, the changes stay on screen and are held here,
// and the project shows as not saved until they have all been written.
const RETRY_AFTER = 5000

let state: WriteState = { held: false, reason: '' }
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))

const queue = createWriteQueue<Op>({
  send: (ops) => window.aekumi.write(ops),
  retryAfter: RETRY_AFTER,
  onState: (next) => {
    state = next
    window.aekumi.held(next.held)
    listeners.forEach((l) => l())
  },
})

export const useSaveStatus = () => useSyncExternalStore(subscribe, () => state)

export const writeToFile = (ops: Op[]) => queue.push(ops)

export const retryWrite = () => queue.retry()

export const forgetHeldWrites = () => queue.reset()
