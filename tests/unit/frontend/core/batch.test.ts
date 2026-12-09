import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { addClass, addDiagram, addMember, batch, getModel, loadModel, placeElement, redo, renameDiagram, subscribe, undo, updateElement } from '../../../../frontend/core/model'
import { settled } from './settled'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string): Element => ({ id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [] } })

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [cls('a', 'Customer')],
  relationships: [],
  diagrams: [{ id: 'd1', type: 'class', name: 'One', nodes: [{ elementId: 'a', x: 0, y: 0 }] }],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

// Several different kinds of change in one go, as an import would make.
const manyChanges = () => {
  const d = addDiagram('class')
  const c = addClass(d)
  updateElement(c, { name: 'Invoice' })
  addMember(c, 'attributes', { name: 'total', type: 'number' })
  placeElement(d, 'a')
  renameDiagram(d, 'Billing')
  renameDiagram('d1', 'Orders')
  return { d, c }
}


/* =========================
   A group of actions
   ========================= */

describe('batch', () => {
  it('makes everything the actions did one step, so one Undo takes all of it back and Redo brings it all again', () => {
    const before = getModel()
    batch(manyChanges)
    const after = getModel()
    expect(Object.keys(after.diagrams)).toHaveLength(2)
    expect(after.diagrams.d1.name).toBe('Orders')
    undo()
    expect(getModel().elements).toEqual(before.elements)
    expect(getModel().diagrams).toEqual(before.diagrams)
    expect(getModel().relationships).toEqual(before.relationships)
    redo()
    expect(getModel().elements).toEqual(after.elements)
    expect(getModel().diagrams).toEqual(after.diagrams)
  })

  it('is one step even when an earlier step was made, so Undo twice goes back past both and no further', () => {
    updateElement('a', { name: 'Client' })
    batch(manyChanges)
    undo()
    expect(getModel().elements.a.name).toBe('Client')
    undo()
    expect(getModel().elements.a.name).toBe('Customer')
    undo()
    expect(getModel().elements.a.name).toBe('Customer')
  })

  it('writes every change in one go, in the order the actions made them', async () => {
    batch(manyChanges)
    expect(write).toHaveBeenCalledTimes(1)
    const ops = write.mock.calls[0][0]
    expect(ops.length).toBeGreaterThan(5)
    expect(ops[0].t).toBe('diagram')
    // What was written is what Redo does, so writing it to the file gives the same model.
    undo()
    await settled()
    write.mockClear()
    redo()
    expect(write.mock.calls[0][0]).toEqual(ops)
  })

  it('lets each action see what the ones before it did', () => {
    let seen: string[] = []
    batch(() => {
      const d = addDiagram('class')
      const c = addClass(d)
      updateElement(c, { name: 'Seen' })
      seen = Object.values(getModel().elements).map((e) => e.name)
    })
    expect(seen).toContain('Seen')
  })

  it('tells the screen once, when it is all done', () => {
    const told = vi.fn()
    const stop = subscribe(told)
    batch(manyChanges)
    stop()
    expect(told).toHaveBeenCalledTimes(1)
  })

  it('puts everything back and writes nothing when an action fails half way, and leaves the history as it was', () => {
    updateElement('a', { name: 'Client' })
    write.mockClear()
    const before = getModel()
    expect(() =>
      batch(() => {
        manyChanges()
        throw new Error('stop')
      }),
    ).toThrow('stop')
    expect(getModel()).toBe(before)
    expect(write).not.toHaveBeenCalled()
    undo() // The step before the group is the only one there is to undo.
    expect(getModel().elements.a.name).toBe('Customer')
  })

  it('does not tell the screen about a group that failed', () => {
    const told = vi.fn()
    const stop = subscribe(told)
    expect(() => batch(() => { manyChanges(); throw new Error('stop') })).toThrow()
    stop()
    expect(told).not.toHaveBeenCalled()
  })

  it('joins a group inside a group, so there is still one step and one write', () => {
    batch(() => {
      addDiagram('class')
      batch(() => renameDiagram('d1', 'Inner'))
      renameDiagram('d1', 'Outer')
    })
    expect(write).toHaveBeenCalledTimes(1)
    expect(getModel().diagrams.d1.name).toBe('Outer')
    undo()
    expect(getModel().diagrams.d1.name).toBe('One')
    expect(Object.keys(getModel().diagrams)).toEqual(['d1'])
  })

  it('does nothing, and records no step, when the actions changed nothing', () => {
    batch(() => {})
    expect(write).not.toHaveBeenCalled()
    undo()
    expect(getModel().diagrams.d1.name).toBe('One')
  })

  it('works again after a group that failed', () => {
    expect(() => batch(() => { manyChanges(); throw new Error('stop') })).toThrow()
    batch(() => renameDiagram('d1', 'After'))
    expect(getModel().diagrams.d1.name).toBe('After')
    expect(write).toHaveBeenCalledTimes(1)
  })
})
