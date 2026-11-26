import type { Op } from '../../shared/schema'


/* =========================
   Undo and redo history
   ========================= */

// A command is what the user did (forward) and how to reverse it (inverse).
export type Command = { key?: string; time: number; forward: Op[]; inverse: Op[] }

export type History = { undo: Command[]; redo: Command[] }

export const emptyHistory: History = { undo: [], redo: [] }

// Edits with the same key within a second become one undo step (typing in a field).
export function record(h: History, command: Command): History {
  const top = h.undo.at(-1)
  if (command.key && top && top.key === command.key && command.time - top.time < 1000) {
    // Only used when one element is edited, so the latest change is the whole edit.
    return { undo: [...h.undo.slice(0, -1), { ...top, forward: command.forward, time: command.time }], redo: [] }
  }
  return { undo: [...h.undo, command], redo: [] }
}

// Each step returns the changes to apply and the new history, or null when there is nothing to do.
export function undoStep(h: History) {
  const c = h.undo.at(-1)
  if (!c) return null
  return { ops: c.inverse, history: { undo: h.undo.slice(0, -1), redo: [...h.redo, c] } }
}

export function redoStep(h: History) {
  const c = h.redo.at(-1)
  if (!c) return null
  return { ops: c.forward, history: { undo: [...h.undo, { ...c, key: undefined }], redo: h.redo.slice(0, -1) } }
}
