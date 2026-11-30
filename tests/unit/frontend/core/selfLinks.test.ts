import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { lineKey } from '../../../../frontend/core/reducer'
import { addRelationship, canReconnect, canReverse, deleteElement, getModel, loadModel, pasteElements, reconnectRefusal, reconnectRelationship, reverseRelationship, setRelationshipType, undo } from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string): Element => ({ id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [] } })
const container: Element = { id: 'app', type: 'container', name: 'App', description: '', parentId: null, properties: { technology: '' } }
const actor: Element = { id: 'who', type: 'actor', name: 'Customer', description: '', parentId: null, properties: {} }

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [cls('a', 'Employee'), cls('b', 'Department'), container, actor],
  relationships: [{ id: 'r1', type: 'generalisation', from: 'a', to: 'b' }],
  diagrams: [{ id: 'd1', type: 'class', name: 'One', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'b', x: 400, y: 0 }] }],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

const relationship = (id: string) => getModel().relationships[id]


/* =========================
   A line from a class to itself
   ========================= */

describe('a line from a class to itself', () => {
  it('can be added, as an association, and undo takes it away', () => {
    const id = addRelationship('d1', 'a', 'a')
    expect(relationship(id)).toEqual({ id, type: 'association', from: 'a', to: 'a' })
    undo()
    expect(getModel().relationships[id]).toBeUndefined()
  })

  it('keeps the crosses it was drawn between, on the diagram it was drawn in', () => {
    const id = addRelationship('d1', 'a', 'a', { drawnFrom: { side: 'right', offset: 0.25 }, drawnTo: { side: 'top', offset: 0.75 } })
    expect(getModel().lines[lineKey('d1', id)]).toMatchObject({ drawnFrom: { side: 'right', offset: 0.25 }, drawnTo: { side: 'top', offset: 0.75 } })
  })

  it('is refused for anything that is not a class, and nothing is written', () => {
    write.mockClear()
    expect(addRelationship('d1', 'app', 'app')).toBe('')
    expect(addRelationship('d1', 'who', 'who')).toBe('')
    expect(write).not.toHaveBeenCalled()
  })

  it('can be an aggregation, a composition or a dependency, and not a generalisation', () => {
    const id = addRelationship('d1', 'a', 'a')
    for (const type of ['aggregation', 'composition', 'dependency'] as const) {
      setRelationshipType(id, type)
      expect(relationship(id).type).toBe(type)
    }
    setRelationshipType(id, 'generalisation')
    expect(relationship(id).type).toBe('dependency') // Refused, so it stays as it was.
    setRelationshipType(id, 'realisation')
    expect(relationship(id).type).toBe('dependency')
  })

  it('cannot be reversed, since it has no other direction, and nothing is written', () => {
    const id = addRelationship('d1', 'a', 'a')
    write.mockClear()
    expect(canReverse(id)).toBe(false)
    reverseRelationship(id)
    expect(relationship(id)).toEqual({ id, type: 'association', from: 'a', to: 'a' })
    expect(write).not.toHaveBeenCalled()
  })

  it('is made when an end of a composition between two classes is moved onto the other end class, and keeps its kind', () => {
    setRelationshipType('r1', 'composition')
    reconnectRelationship('d1', 'r1', 'to', 'a', { drawnTo: { side: 'top', offset: 0.75 } })
    expect(relationship('r1')).toMatchObject({ type: 'composition', from: 'a', to: 'a' })
    expect(getModel().lines[lineKey('d1', 'r1')]).toMatchObject({ drawnTo: { side: 'top', offset: 0.75 } })
    undo()
    expect(relationship('r1')).toMatchObject({ type: 'composition', from: 'a', to: 'b' })
  })

  for (const type of ['generalisation', 'realisation'] as const) {
    it(`is refused when a ${type} would be moved onto its other end class, which is left as it was`, () => {
      setRelationshipType('r1', type)
      const before = structuredClone(getModel())
      write.mockClear()
      expect(canReconnect('r1', 'to', 'a')).toBe(false)
      expect(canReconnect('r1', 'from', 'b')).toBe(false)
      expect(reconnectRefusal('r1', 'to', 'a')).toBe(`A ${type} cannot join a class to itself`)
      reconnectRelationship('d1', 'r1', 'to', 'a', { drawnTo: { side: 'top', offset: 0.75 } })
      reconnectRelationship('d1', 'r1', 'from', 'b', {})
      expect(write).not.toHaveBeenCalled()
      expect(getModel()).toEqual(before) // Not turned into an association, and no line was changed.
    })
  }

  it('still lets a generalisation be moved onto a different class', () => {
    loadModel({ ...structuredClone(snapshot), elements: [...snapshot.elements, cls('c', 'Team')] })
    reconnectRelationship('d1', 'r1', 'to', 'c', {})
    expect(relationship('r1')).toMatchObject({ type: 'generalisation', from: 'a', to: 'c' })
  })

  it('has nothing to refuse for a kind that is allowed to join a class to itself', () => {
    setRelationshipType('r1', 'composition')
    expect(reconnectRefusal('r1', 'to', 'a')).toBeNull()
  })

  it('keeps its kind when an end is moved onto the same class at another cross', () => {
    const id = addRelationship('d1', 'a', 'a', { drawnFrom: { side: 'right', offset: 0.25 }, drawnTo: { side: 'top', offset: 0.75 } })
    setRelationshipType(id, 'composition')
    reconnectRelationship('d1', id, 'to', 'a', { drawnTo: { side: 'bottom', offset: 0.75 } })
    expect(relationship(id)).toMatchObject({ type: 'composition', from: 'a', to: 'a' })
    expect(getModel().lines[lineKey('d1', id)].drawnTo).toEqual({ side: 'bottom', offset: 0.75 })
  })

  it('can have one end moved to another class, which makes it a line between two', () => {
    const id = addRelationship('d1', 'a', 'a')
    reconnectRelationship('d1', id, 'to', 'b', {})
    expect(relationship(id)).toMatchObject({ type: 'association', from: 'a', to: 'b' })
  })

  it('is copied with the class, joined to the copy', () => {
    const id = addRelationship('d1', 'a', 'a')
    const [copy] = pasteElements('d1', ['a'], 'd1', 40)
    const made = Object.values(getModel().relationships).find((r) => r.id !== id && r.from === copy)
    expect(made).toMatchObject({ type: 'association', from: copy, to: copy })
  })

  it('goes when the class is deleted, and undo brings it back', () => {
    const id = addRelationship('d1', 'a', 'a')
    deleteElement('a')
    expect(getModel().relationships[id]).toBeUndefined()
    undo()
    expect(relationship(id)).toEqual({ id, type: 'association', from: 'a', to: 'a' })
  })

  it('never has both ends on the same cross: the second is put on another cross', () => {
    const same = { side: 'top' as const, offset: 0.5 }
    const id = addRelationship('d1', 'a', 'a', { drawnFrom: same, drawnTo: same })
    const line = getModel().lines[lineKey('d1', id)]
    expect(line.drawnFrom).toEqual(same)
    expect(line.drawnTo).toBeDefined()
    expect(line.drawnTo).not.toEqual(line.drawnFrom)
  })

  it('moves the second end off the usual place when the first end was drawn from it', () => {
    // The usual place for the end of a loop is the top, three quarters across, so a line drawn from there ends somewhere else.
    const id = addRelationship('d1', 'a', 'a', { drawnFrom: { side: 'top', offset: 0.75 } })
    const line = getModel().lines[lineKey('d1', id)]
    expect(line.drawnTo).toBeDefined()
    expect(line.drawnTo).not.toEqual({ side: 'top', offset: 0.75 })
  })

  it('refuses to move an end onto the cross the other end is on, and changes nothing', () => {
    const id = addRelationship('d1', 'a', 'a', { drawnFrom: { side: 'right', offset: 0.25 }, drawnTo: { side: 'top', offset: 0.75 } })
    const before = structuredClone(getModel())
    write.mockClear()
    reconnectRelationship('d1', id, 'to', 'a', { drawnTo: { side: 'right', offset: 0.25 } })
    reconnectRelationship('d1', id, 'from', 'a', { drawnFrom: { side: 'top', offset: 0.75 } })
    expect(write).not.toHaveBeenCalled()
    expect(getModel()).toEqual(before)
  })

  it('refuses to move an end onto the usual place of the other end, when that end has none of its own', () => {
    const id = addRelationship('d1', 'a', 'a')
    write.mockClear()
    reconnectRelationship('d1', id, 'from', 'a', { drawnFrom: { side: 'top', offset: 0.75 } })
    expect(write).not.toHaveBeenCalled()
  })

  it('still lets an end move to another cross of the box', () => {
    const id = addRelationship('d1', 'a', 'a', { drawnFrom: { side: 'right', offset: 0.25 }, drawnTo: { side: 'top', offset: 0.75 } })
    reconnectRelationship('d1', id, 'to', 'a', { drawnTo: { side: 'bottom', offset: 0.5 } })
    expect(getModel().lines[lineKey('d1', id)].drawnTo).toEqual({ side: 'bottom', offset: 0.5 })
  })

  it('is one write with its crosses, and is one undo step', () => {
    write.mockClear()
    addRelationship('d1', 'a', 'a', { drawnFrom: { side: 'right', offset: 0.25 } })
    expect(write).toHaveBeenCalledTimes(1)
    expect(write.mock.calls[0][0].map((op) => op.t)).toEqual(['relationship', 'line'])
  })
})
