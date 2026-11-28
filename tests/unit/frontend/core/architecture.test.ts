import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import {
  addDiagram, addElement, addRelationship, getModel, loadModel, placeElement, undo,
} from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const order: Element = { id: 'order', type: 'class', name: 'Order', description: '', parentId: null, properties: { attributes: [], operations: [] } }

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [order],
  relationships: [],
  diagrams: [{ id: 'classes', type: 'class', name: 'Diagram 1', nodes: [{ elementId: 'order', x: 0, y: 0 }] }],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})


/* =========================
   Architecture diagrams
   ========================= */

describe('architecture diagrams', () => {
  it('addDiagram creates a diagram of the requested type', () => {
    const id = addDiagram('architecture')
    expect(getModel().diagrams[id].type).toBe('architecture')
    expect(getModel().diagrams[id].name).toBe('Architecture 2')

    const classes = addDiagram('class')
    expect(getModel().diagrams[classes].type).toBe('class')
  })

  it('addElement creates a building block with empty technology and places it', () => {
    const diagram = addDiagram('architecture')
    const id = addElement(diagram, 'container')

    expect(getModel().elements[id]).toMatchObject({ type: 'container', properties: { technology: '' } })
    expect(getModel().diagrams[diagram].nodes.map((n) => n.elementId)).toEqual([id])

    undo()
    expect(getModel().elements[id]).toBeUndefined()
  })

  it('addRelationship creates a uses relationship between building blocks', () => {
    const diagram = addDiagram('architecture')
    const app = addElement(diagram, 'container')
    const db = addElement(diagram, 'datastore')

    addRelationship(diagram, app, db)
    expect(Object.values(getModel().relationships)).toMatchObject([{ type: 'uses', from: app, to: db }])
  })

  it('addRelationship ignores connections the rules do not allow', () => {
    const diagram = addDiagram('architecture')
    const app = addElement(diagram, 'container')
    const db = addElement(diagram, 'datastore')
    write.mockClear()

    addRelationship(diagram, db, app)
    expect(getModel().relationships).toEqual({})
    expect(write).not.toHaveBeenCalled()
  })

  it('addRelationship ignores an element connected to itself', () => {
    const diagram = addDiagram('architecture')
    const app = addElement(diagram, 'container')

    addRelationship(diagram, app, app)
    expect(getModel().relationships).toEqual({})
  })

  it('placeElement refuses an element that does not belong in that kind of diagram', () => {
    const diagram = addDiagram('architecture')
    const app = addElement(diagram, 'container')

    placeElement(diagram, 'order')
    expect(getModel().diagrams[diagram].nodes.map((n) => n.elementId)).toEqual([app])

    placeElement('classes', app)
    expect(getModel().diagrams.classes.nodes.map((n) => n.elementId)).toEqual(['order'])
  })
})
