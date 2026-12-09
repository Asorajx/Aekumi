import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { deleteElement, getModel, loadModel, redo, removeElementsFromDiagram, undo } from '../../../../frontend/core/model'
import { reduce } from '../../../../frontend/core/reducer'
import { settled } from './settled'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string): Element => ({ id, type: 'class', name: id, description: '', parentId: null, properties: { attributes: [], operations: [] } })

// Four boxes on a diagram, drawn in this order, the last one on top.
const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: ['a', 'b', 'c', 'd'].map(cls),
  relationships: [],
  diagrams: [
    { id: 'd1', type: 'class', name: 'One', nodes: ['a', 'b', 'c', 'd'].map((elementId, i) => ({ elementId, x: i * 100, y: 0 })) },
    { id: 'd2', type: 'class', name: 'Two', nodes: ['b', 'a'].map((elementId, i) => ({ elementId, x: i * 100, y: 0 })) },
  ],
  tasks: [],
}

const written: Op[][] = []

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write: vi.fn(async (ops: Op[]) => { written.push(ops) }) } })
  written.length = 0
  loadModel(structuredClone(snapshot))
})

const order = (diagramId = 'd1') => getModel().diagrams[diagramId].nodes.map((n) => n.elementId).join('')


/* =========================
   The order boxes are drawn in
   ========================= */

describe('the order boxes are drawn in', () => {
  it('is the same after a box is taken off a diagram and Undo puts it back', () => {
    removeElementsFromDiagram('d1', ['b'])
    expect(order()).toBe('acd')
    undo()
    expect(order()).toBe('abcd')
    redo()
    expect(order()).toBe('acd')
  })

  it('is the same after several boxes are taken off and put back', () => {
    removeElementsFromDiagram('d1', ['a', 'c'])
    undo()
    expect(order()).toBe('abcd')
    removeElementsFromDiagram('d1', ['d'])
    undo()
    expect(order()).toBe('abcd')
  })

  it('is the same on every diagram after an element is deleted from the model and Undo brings it back', () => {
    deleteElement('a')
    expect([order(), order('d2')]).toEqual(['bcd', 'b'])
    undo()
    expect([order(), order('d2')]).toEqual(['abcd', 'ba'])
  })

  it('keeps where each box is and how big it is when it is put back', () => {
    const before = structuredClone(getModel().diagrams.d1.nodes)
    removeElementsFromDiagram('d1', ['b'])
    undo()
    expect(getModel().diagrams.d1.nodes).toEqual(before)
  })

  it('is the same in what is saved, so the file has the order too', async () => {
    removeElementsFromDiagram('d1', ['b'])
    const saved = getModel()
    await settled()
    written.length = 0
    undo()
    // The saved boxes take each change in turn, and a box that is saved again is added after the ones before it.
    const after = written[0].reduce(reduce, saved)
    expect(after.diagrams.d1.nodes.map((n) => n.elementId).join('')).toBe('abcd')
  })
})
