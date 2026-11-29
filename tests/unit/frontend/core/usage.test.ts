import { describe, expect, it } from 'vitest'
import { emptyModel } from '../../../../frontend/core/reducer'
import type { Model } from '../../../../frontend/core/reducer'
import { describeUsage, diagramsWith, tasksWith } from '../../../../frontend/core/usage'


/* =========================
   Fixtures
   ========================= */

const node = (elementId: string) => ({ elementId, x: 0, y: 0 })

const model: Model = {
  ...emptyModel,
  relationships: {
    r1: { id: 'r1', type: 'association', from: 'a', to: 'b' },
    r2: { id: 'r2', type: 'association', from: 'b', to: 'c' },
  },
  diagrams: {
    d1: { id: 'd1', type: 'class', name: 'Orders', nodes: [node('a'), node('b')] },
    d2: { id: 'd2', type: 'class', name: 'Billing', nodes: [node('b')] },
  },
  tasks: { t1: { id: 't1', title: 'Build', description: '', status: 'backlog', position: 1, elementIds: ['b'] } },
}


/* =========================
   Tests
   ========================= */

describe('describeUsage', () => {
  it('lists the diagrams, connections and tasks that use an element', () => {
    expect(describeUsage(model, 'b')).toBe('On Orders, Billing · 2 connections · 1 task')
  })

  it('leaves out what is not there', () => {
    expect(describeUsage(model, 'a')).toBe('On Orders · 1 connection')
  })

  it('says so when an element is on no diagram', () => {
    expect(describeUsage(model, 'c')).toBe('On no diagram · 1 connection')
    expect(describeUsage(model, 'nobody')).toBe('On no diagram')
  })
})

describe('diagramsWith', () => {
  it('lists the diagrams that show an element, in the order they are kept', () => {
    expect(diagramsWith(model, 'b')).toEqual([{ id: 'd1', name: 'Orders' }, { id: 'd2', name: 'Billing' }])
  })

  it('lists one diagram when the element is on one', () => {
    expect(diagramsWith(model, 'a')).toEqual([{ id: 'd1', name: 'Orders' }])
  })

  it('is empty for an element that is on no diagram', () => {
    expect(diagramsWith(model, 'c')).toEqual([])
    expect(diagramsWith(model, 'nowhere')).toEqual([])
  })
})

describe('tasksWith', () => {
  it('lists the tasks that are linked to an element', () => {
    expect(tasksWith(model, 'b')).toEqual([{ id: 't1', title: 'Build' }])
  })

  it('is empty for an element with no task', () => {
    expect(tasksWith(model, 'a')).toEqual([])
  })
})
