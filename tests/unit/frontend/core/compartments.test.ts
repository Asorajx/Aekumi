import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { addMember, getModel, loadModel, setCompartment, undo } from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const order: Element = { id: 'a', type: 'class', name: 'Order', description: '', parentId: null, properties: { attributes: [], operations: [] } }

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [order],
  relationships: [],
  diagrams: [{ id: 'd1', type: 'class', name: 'Diagram 1', nodes: [{ elementId: 'a', x: 0, y: 0 }] }],
  tasks: [],
}

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write: vi.fn<(ops: Op[]) => Promise<void>>(async () => {}) } })
  loadModel(structuredClone(snapshot))
})

const props = () => {
  const el = getModel().elements.a
  return el.type === 'class' ? el.properties : null
}


/* =========================
   Hiding the attributes or the operations
   ========================= */

describe('a class without attributes or operations', () => {
  it('shows both lists to begin with', () => {
    expect(props()?.hideAttributes).toBeFalsy()
    expect(props()?.hideOperations).toBeFalsy()
  })

  it('can hide the attributes, and that clears the lines in them', () => {
    addMember('a', 'attributes', { name: 'total', type: 'number' })
    setCompartment('a', 'attributes', false)
    expect(props()?.hideAttributes).toBe(true)
    expect(props()?.attributes).toEqual([])
  })

  it('hides the operations on their own, without touching the attributes', () => {
    addMember('a', 'attributes', { name: 'total', type: 'number' })
    setCompartment('a', 'operations', false)
    expect(props()?.hideOperations).toBe(true)
    expect(props()?.attributes).toHaveLength(1)
  })

  it('can show a hidden list again', () => {
    setCompartment('a', 'attributes', false)
    setCompartment('a', 'attributes', true)
    expect(props()?.hideAttributes).toBeFalsy()
  })

  it('brings back the lines and the list with one undo', () => {
    addMember('a', 'attributes', { name: 'total', type: 'number' })
    setCompartment('a', 'attributes', false)
    undo()
    expect(props()?.hideAttributes).toBeFalsy()
    expect(props()?.attributes).toHaveLength(1)
  })
})
