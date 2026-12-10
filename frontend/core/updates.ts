import { useSyncExternalStore } from 'react'
import type { UpdateState } from '../../shared/updates'
import { showToast } from './toast'


/* =========================
   Updates
   ========================= */

// Where the check for a new version stands, as the main process reports it. When an update has downloaded, a message
// with Restart appears once.
let state: UpdateState = { status: 'unsupported' }
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))

export const useUpdates = () => useSyncExternalStore(subscribe, () => state)

export const checkForUpdates = () => window.aekumi.checkForUpdates()
export const installUpdate = () => window.aekumi.installUpdate()

function apply(next: UpdateState) {
  const newlyReady = next.status === 'ready' && state.status !== 'ready'
  state = next
  listeners.forEach((l) => l())
  if (newlyReady) showToast(`Version ${next.version} is ready to install`, { label: 'Restart', run: installUpdate })
}

// Starts listening, and returns a function that stops.
export function startUpdates() {
  window.aekumi.updateState().then(apply)
  return window.aekumi.onUpdateState(apply)
}
