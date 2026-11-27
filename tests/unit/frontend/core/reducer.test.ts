import { describe, expect, it } from 'vitest'
import type { Element, Task } from '../../../../shared/schema'
import { emptyModel, fromSnapshot, reduce } from '../../../../frontend/core/reducer'
import type { Model } from '../../../../frontend/core/reducer'


/* =========================
   Fixtures
   ========================= */

const element = (id: string): Element => ({ id, type: 'class', name: id, description: '', parentId: null, properties: { attributes: [], operations: [] } })
const task = (id: string, elementIds: string[]): Task => ({ id, title: id, description: '', status: 'backlog', position: 1, elementIds })

// Two elements in one diagram, one relationship between them, and a task linked to both.
const sample: Model = {
  ...emptyModel,
  elements: { a: element('a'), b: element('b') },
  relationships: { r1: { id: 'r1', type: 'association', from: 'a', to: 'b' } },
  diagrams: { d1: { id: 'd1', type: 'class', name: 'Diagram 1', nodes: [{ elementId: 'a', x: 1, y: 2 }, { elementId: 'b', x: 3, y: 4 }] } },
  tasks: { t1: task('t1', ['a', 'b']) },
}


/* =========================
   Tests
   ========================= */

describe('fromSnapshot', () => {
  it('indexes every list by id', () => {
    const m = fromSnapshot({ file: 'x.aekumi', untitled: false, elements: [element('a')], relationships: [], diagrams: [], tasks: [task('t', [])] })
    expect(m.file).toBe('x.aekumi')
    expect(Object.keys(m.elements)).toEqual(['a'])
    expect(Object.keys(m.tasks)).toEqual(['t'])
  })
})

describe('reduce', () => {
  it('does not change the input model', () => {
    const before = structuredClone(sample)
    reduce(sample, { t: 'elementDelete', id: 'a' })
    expect(sample).toEqual(before)
  })

  it('deleting an element also removes its relationships, diagram nodes and task links', () => {
    const m = reduce(sample, { t: 'elementDelete', id: 'a' })
    expect(Object.keys(m.elements)).toEqual(['b'])
    expect(m.relationships).toEqual({})
    expect(m.diagrams.d1.nodes.map((n) => n.elementId)).toEqual(['b'])
    expect(m.tasks.t1.elementIds).toEqual(['b'])
  })

  it('renaming a diagram keeps its nodes', () => {
    const m = reduce(sample, { t: 'diagram', diagram: { id: 'd1', type: 'class', name: 'Renamed' } })
    expect(m.diagrams.d1.name).toBe('Renamed')
    expect(m.diagrams.d1.nodes).toHaveLength(2)
  })

  it('a node op moves an existing node and adds a new one', () => {
    const moved = reduce(sample, { t: 'node', diagramId: 'd1', node: { elementId: 'a', x: 9, y: 9 } })
    expect(moved.diagrams.d1.nodes).toHaveLength(2)
    expect(moved.diagrams.d1.nodes[0]).toEqual({ elementId: 'a', x: 9, y: 9 })

    const removed = reduce(moved, { t: 'nodeDelete', diagramId: 'd1', elementId: 'a' })
    const added = reduce(removed, { t: 'node', diagramId: 'd1', node: { elementId: 'a', x: 5, y: 5 } })
    expect(added.diagrams.d1.nodes.map((n) => n.elementId)).toEqual(['b', 'a'])
  })

  it('deleting a task or a relationship removes only that item', () => {
    expect(reduce(sample, { t: 'taskDelete', id: 't1' }).tasks).toEqual({})
    expect(reduce(sample, { t: 'relationshipDelete', id: 'r1' }).relationships).toEqual({})
    expect(Object.keys(reduce(sample, { t: 'taskDelete', id: 't1' }).elements)).toEqual(['a', 'b'])
  })
})
