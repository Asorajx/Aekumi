import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { parseTemplate, toTemplate } from '../../../../shared/template'

// The check of the whole project after a template is applied says something is wrong, as it would if the changes had left the project in a
// state that does not hold together.
vi.mock('../../../../shared/modelIntegrity', () => ({ checkModel: () => [{ path: 'element x', message: 'Something does not hold together.' }] }))

import { applyTemplate, sourceOf } from '../../../../frontend/core/templateImport'
import { getModel, loadModel, undo } from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const customer: Element = { id: 'c1', type: 'class', name: 'Customer', description: '', parentId: null, properties: { attributes: [], operations: [] } }
const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [customer],
  relationships: [],
  diagrams: [{ id: 'd1', type: 'class', name: 'One', nodes: [{ elementId: 'c1', x: 100, y: 100 }] }],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})


/* =========================
   When the result does not hold together
   ========================= */

describe('applyTemplate, when the project would not hold together', () => {
  it('changes nothing, writes nothing, and leaves the history as it was, however much had been done by then', () => {
    const t = JSON.parse(JSON.stringify(toTemplate(sourceOf(getModel()), { kind: 'project' })))
    t.elements[0].name = 'Client'
    t.elements.push({ key: 'inv', type: 'class', name: 'Invoice' })
    t.diagrams.push({ type: 'class', name: 'Billing', elements: ['inv', 'c1'] })
    const before = getModel()
    const parsed = parseTemplate(JSON.stringify(t))
    expect(parsed.problems).toEqual([])
    const r = applyTemplate(parsed.template!, new Set(['element:c1']), true)
    expect(r).toEqual({ ok: false, problems: [{ path: 'element x', message: 'Something does not hold together.' }] })
    expect(getModel()).toBe(before)
    expect(write).not.toHaveBeenCalled()
    undo()
    expect(getModel()).toBe(before)
  })
})
