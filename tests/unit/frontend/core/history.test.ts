import { describe, expect, it } from 'vitest'
import type { Op } from '../../../../shared/schema'
import { emptyHistory, record, redoStep, undoStep } from '../../../../frontend/core/history'


/* =========================
   Fixtures
   ========================= */

const forward: Op[] = [{ t: 'taskDelete', id: 'new' }]
const inverse: Op[] = [{ t: 'taskDelete', id: 'old' }]
const other: Op[] = [{ t: 'taskDelete', id: 'other' }]


/* =========================
   Tests
   ========================= */

describe('history', () => {
  it('has nothing to undo or redo when empty', () => {
    expect(undoStep(emptyHistory)).toBeNull()
    expect(redoStep(emptyHistory)).toBeNull()
  })

  it('undo returns the inverse ops, and redo returns the forward ops', () => {
    const h = record(emptyHistory, { time: 0, forward, inverse })

    const undone = undoStep(h)!
    expect(undone.ops).toEqual(inverse)

    const redone = redoStep(undone.history)!
    expect(redone.ops).toEqual(forward)
    expect(redone.history.redo).toHaveLength(0)
  })

  it('a new command clears the redo stack', () => {
    const h = undoStep(record(emptyHistory, { time: 0, forward, inverse }))!.history
    expect(h.redo).toHaveLength(1)
    expect(record(h, { time: 5000, forward: other, inverse: other }).redo).toHaveLength(0)
  })

  it('edits with the same key within a second become one step', () => {
    let h = record(emptyHistory, { key: 'name', time: 0, forward: other, inverse })
    h = record(h, { key: 'name', time: 500, forward, inverse: other })

    expect(h.undo).toHaveLength(1)
    expect(undoStep(h)!.ops).toEqual(inverse) // The original state, not the in-between one.
    expect(h.undo[0].forward).toEqual(forward) // The latest edit.
  })

  it('edits do not merge after a second, with a different key, or without a key', () => {
    const first = record(emptyHistory, { key: 'name', time: 0, forward, inverse })
    expect(record(first, { key: 'name', time: 1000, forward, inverse }).undo).toHaveLength(2)
    expect(record(first, { key: 'title', time: 10, forward, inverse }).undo).toHaveLength(2)
    expect(record(first, { time: 10, forward, inverse }).undo).toHaveLength(2)
  })

  it('an edit after a redo starts a new step', () => {
    const h = record(emptyHistory, { key: 'name', time: 0, forward, inverse })
    const redone = redoStep(undoStep(h)!.history)!.history
    expect(record(redone, { key: 'name', time: 100, forward, inverse }).undo).toHaveLength(2)
  })
})
