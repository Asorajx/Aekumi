import { describe, expect, it } from 'vitest'
import type { Element } from '../../../../shared/schema'
import { emptyModel } from '../../../../frontend/core/reducer'
import type { Model } from '../../../../frontend/core/reducer'
import { deleteDiagramQuestion, deleteElementQuestion } from '../../../../frontend/core/usage'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string): Element => ({ id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [] } })
const note = (id: string): Element => ({ id, type: 'note', name: '', description: '', parentId: null, properties: { text: 'x', style: 'note' } })
const node = (elementId: string) => ({ elementId, x: 0, y: 0 })

const model: Model = {
  ...emptyModel,
  elements: { a: cls('a', 'Customer'), b: cls('b', 'Order'), c: cls('c', 'Loose'), n1: note('n1'), n2: note('n2') },
  relationships: {
    r1: { id: 'r1', type: 'association', from: 'a', to: 'b' },
    r2: { id: 'r2', type: 'association', from: 'b', to: 'c' },
  },
  diagrams: {
    d1: { id: 'd1', type: 'class', name: 'Orders', nodes: [node('a'), node('b'), node('n1'), node('n2')] },
    d2: { id: 'd2', type: 'class', name: 'Billing', nodes: [node('b')] },
    d3: { id: 'd3', type: 'class', name: 'Empty', nodes: [] },
    d4: { id: 'd4', type: 'sequence', name: 'Checkout', nodes: [node('a'), node('b')], messages: [{ id: 'm1', from: 'a', to: 'b', kind: 'call', text: 'pay()' }, { id: 'm2', from: 'a', to: 'b', kind: 'call', text: 'ship()' }] },
  },
  tasks: { t1: { id: 't1', title: 'Build', description: '', status: 'backlog', position: 1, elementIds: ['b'] }, t2: { id: 't2', title: 'More', description: '', status: 'backlog', position: 2, elementIds: ['b'] } },
}


/* =========================
   Deleting an element from the model
   ========================= */

describe('the question before an element is deleted from the model', () => {
  it('names the element, and says where it goes from and what goes with it', () => {
    const q = deleteElementQuestion(model, 'b')!
    expect(q.title).toBe('Delete Order from the model?')
    expect(q.detail).toBe('It is removed from Orders, Billing and Checkout, and its 2 connections are deleted. 2 tasks are kept, without the link to it. Calls to it in sequence diagrams keep their words.')
  })

  it('says one connection and one place in the singular', () => {
    const q = deleteElementQuestion(model, 'a')!
    expect(q.detail).toBe('It is removed from Orders and Checkout, and its 1 connection is deleted.')
  })

  it('says so when it is on no diagram', () => {
    expect(deleteElementQuestion(model, 'c')!.detail).toBe('It is on no diagram, and its 1 connection is deleted.')
  })

  it('says only what is true: no connections, no tasks, no calls', () => {
    const alone: Model = { ...model, relationships: {}, tasks: {}, diagrams: { d1: { id: 'd1', type: 'class', name: 'Orders', nodes: [node('a')] } } }
    expect(deleteElementQuestion(alone, 'a')!.detail).toBe('It is removed from Orders.')
    expect(deleteElementQuestion({ ...alone, diagrams: {} }, 'a')!.detail).toBe('It is on no diagram.')
  })

  it('is nothing for an element that is not there, and for a note, which belongs to its diagram and is not in the model', () => {
    expect(deleteElementQuestion(model, 'nobody')).toBeNull()
    expect(deleteElementQuestion(model, 'n1')).toBeNull()
  })
})


/* =========================
   Deleting a diagram
   ========================= */

describe('the question before a diagram is deleted', () => {
  it('names the diagram, and says that the notes on it go and the elements stay', () => {
    const q = deleteDiagramQuestion(model, 'd1')!
    expect(q.title).toBe('Delete Orders?')
    expect(q.detail).toBe('The diagram and how its lines are drawn are deleted, with its 2 notes. The elements and connections on it stay in the model.')
  })

  it('leaves out the notes when there are none', () => {
    expect(deleteDiagramQuestion(model, 'd2')!.detail).toBe('The diagram and how its lines are drawn are deleted. The elements and connections on it stay in the model.')
  })

  it('has nothing to say about elements on a diagram that has none', () => {
    expect(deleteDiagramQuestion(model, 'd3')!.detail).toBe('The diagram is deleted.')
  })

  it('says one note in the singular', () => {
    const one: Model = { ...model, diagrams: { d1: { id: 'd1', type: 'class', name: 'Orders', nodes: [node('a'), node('n1')] } } }
    expect(deleteDiagramQuestion(one, 'd1')!.detail).toBe('The diagram and how its lines are drawn are deleted, with its 1 note. The elements and connections on it stay in the model.')
  })

  it('is nothing for a diagram that is not there', () => {
    expect(deleteDiagramQuestion(model, 'nobody')).toBeNull()
  })
})
