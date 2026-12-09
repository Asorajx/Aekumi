import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Op, Snapshot } from '../../../../shared/schema'
import { closeModel, getModel, loadModel, markSaved, updateElement } from '../../../../frontend/core/model'
import { forgetHeldWrites } from '../../../../frontend/core/saveStatus'
import { settled } from './settled'


/* =========================
   Fixtures
   ========================= */

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [{ id: 'a', type: 'class', name: 'Customer', description: '', parentId: null, properties: { attributes: [], operations: [] } }],
  relationships: [],
  diagrams: [],
  tasks: [],
}

let failing = false
const written: Op[][] = []
const held = vi.fn<(value: boolean) => Promise<void>>(async () => {})

beforeEach(() => {
  failing = false
  written.length = 0
  held.mockClear()
  vi.stubGlobal('window', {
    aekumi: {
      write: vi.fn(async (ops: Op[]) => {
        if (failing) throw new Error('SQLITE_BUSY')
        written.push(ops)
      }),
      held,
    },
  })
  loadModel(structuredClone(snapshot))
})

afterEach(() => forgetHeldWrites())


/* =========================
   A file that cannot be written
   ========================= */

describe('a file that cannot be written', () => {
  it('keeps the change on screen and holds it, and tells the main process', async () => {
    failing = true
    updateElement('a', { name: 'Client' })
    await settled()
    expect(getModel().elements.a.name).toBe('Client')
    expect(written).toEqual([])
    expect(held).toHaveBeenCalledWith(true)
  })

  it('writes the held changes in order once the file works again, when the project is saved elsewhere', async () => {
    failing = true
    updateElement('a', { name: 'Client' })
    updateElement('a', { description: 'Buys things' })
    await settled()
    failing = false
    markSaved('C:\\other\\x.aekumi')
    await settled()
    expect(written).toHaveLength(2)
    expect(held).toHaveBeenLastCalledWith(false)
  })

  it('forgets the held changes when another project is opened or the project is closed', async () => {
    failing = true
    updateElement('a', { name: 'Client' })
    await settled()
    loadModel(structuredClone(snapshot))
    expect(held).toHaveBeenLastCalledWith(false)
    failing = true
    updateElement('a', { name: 'Again' })
    await settled()
    closeModel()
    expect(held).toHaveBeenLastCalledWith(false)
  })
})
