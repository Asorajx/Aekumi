import { describe, expect, it } from 'vitest'
import { emptyModel } from '../../../../frontend/core/reducer'
import type { Model } from '../../../../frontend/core/reducer'
import { describeUsage } from '../../../../frontend/core/usage'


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
