import { useSyncExternalStore } from 'react'


/* =========================
   What is picked
   ========================= */

// What is picked on the open diagram, whatever kind of diagram it is: boxes and lifelines, lines, messages, bars and fragments. Each
// diagram keeps this up to date, and anything that shows or edits what is picked, such as the properties panel, reads it here.
export type Picked = { kind: 'element' | 'relationship' | 'message' | 'bar' | 'fragment'; id: string }

const NOTHING: Picked[] = []
let state = { diagramId: '', items: NOTHING }
const listeners = new Set<() => void>()

export const subscribePicked = (callback: () => void) => (listeners.add(callback), () => listeners.delete(callback))

const same = (a: Picked[], b: Picked[]) => a.length === b.length && a.every((p, i) => p.kind === b[i].kind && p.id === b[i].id)

// What is picked on a diagram. Another diagram has nothing picked.
export const getPicked = (diagramId: string) => (state.diagramId === diagramId ? state.items : NOTHING)

export function setPicked(diagramId: string, items: Picked[]) {
  if (same(getPicked(diagramId), items) && (state.diagramId === diagramId || items.length === 0)) return
  state = { diagramId, items: items.length ? items : NOTHING }
  listeners.forEach((l) => l())
}

// A diagram that is closing puts away what it had picked, and leaves another diagram's alone.
export function clearPicked(diagramId: string) {
  if (state.diagramId === diagramId) setPicked(diagramId, [])
}

export const usePicked = (diagramId: string) => useSyncExternalStore(subscribePicked, () => getPicked(diagramId))
