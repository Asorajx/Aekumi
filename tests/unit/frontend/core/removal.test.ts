import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { lineKey } from '../../../../frontend/core/reducer'
import { getModel, loadModel, redo, removeElementsFromDiagram, undo } from '../../../../frontend/core/model'
import { settled } from './settled'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string): Element => ({ id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [] } })

// Two classes that are joined by a line, on two diagrams.
const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [cls('a', 'Employee'), cls('b', 'Department')],
  relationships: [{ id: 'r1', type: 'association', from: 'a', to: 'b' }],
  diagrams: [
    { id: 'd1', type: 'class', name: 'One', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'b', x: 400, y: 0 }] },
    { id: 'd2', type: 'class', name: 'Two', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'b', x: 400, y: 0 }] },
  ],
  lines: [{ diagramId: 'd1', relationshipId: 'r1', dashed: true }, { diagramId: 'd2', relationshipId: 'r1', dashed: true }],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

const model = () => getModel()
const onDiagram = (diagramId: string, id: string) => model().diagrams[diagramId].nodes.some((n) => n.elementId === id)


/* =========================
   Taking a box off a diagram
   ========================= */

describe('taking a box off a diagram', () => {
  it('leaves its lines in the model and on the other diagrams, and nothing is written for them', () => {
    removeElementsFromDiagram('d1', ['b'])
    expect(onDiagram('d1', 'b')).toBe(false)
    expect(model().relationships.r1).toBeDefined()
    expect(model().lines[lineKey('d1', 'r1')]).toBeDefined()
    expect(model().lines[lineKey('d2', 'r1')]).toBeDefined()
    expect(write.mock.calls[0][0].map((o) => o.t)).toEqual(['nodeDelete'])
  })

  it('is one undo step that puts the box back, with its line still there', () => {
    removeElementsFromDiagram('d1', ['b'])
    undo()
    expect(onDiagram('d1', 'b')).toBe(true)
    expect(model().relationships.r1).toBeDefined()
    expect(model().lines[lineKey('d1', 'r1')]).toMatchObject({ dashed: true })
  })
})


/* =========================
   Deleting what is picked
   ========================= */

describe('deleting a box and a line that are picked together', () => {
  it('is one undo step that brings back the box, the line and how each diagram drew it', () => {
    removeElementsFromDiagram('d1', ['b'], ['r1'])
    expect(onDiagram('d1', 'b')).toBe(false)
    expect(model().relationships.r1).toBeUndefined()
    undo()
    expect(onDiagram('d1', 'b')).toBe(true)
    expect(model().relationships.r1).toEqual({ id: 'r1', type: 'association', from: 'a', to: 'b' })
    expect(model().lines[lineKey('d1', 'r1')]).toMatchObject({ dashed: true })
    expect(model().lines[lineKey('d2', 'r1')]).toMatchObject({ dashed: true })
    redo()
    expect(onDiagram('d1', 'b')).toBe(false)
    expect(model().relationships.r1).toBeUndefined()
  })

  it('writes the box back and the line after it, so storage never holds a line without its box', async () => {
    removeElementsFromDiagram('d1', ['b'], ['r1'])
    await settled()
    undo()
    const ops = write.mock.calls.at(-1)![0].map((o) => o.t)
    expect(ops.indexOf('node')).toBeLessThan(ops.indexOf('relationship'))
    expect(ops.indexOf('relationship')).toBeLessThan(ops.indexOf('line'))
  })

  it('deletes a line that is picked on its own, as one undo step', () => {
    removeElementsFromDiagram('d1', [], ['r1'])
    expect(model().relationships.r1).toBeUndefined()
    expect(onDiagram('d1', 'a')).toBe(true)
    undo()
    expect(model().relationships.r1).toBeDefined()
    expect(model().lines[lineKey('d2', 'r1')]).toBeDefined()
  })

  it('does nothing, and writes nothing, when nothing is given', () => {
    removeElementsFromDiagram('d1', [], [])
    expect(write).not.toHaveBeenCalled()
  })
})
