import { beforeEach, describe, expect, it, vi } from 'vitest'
import { estimateBox } from '../../../../shared/arrange'
import { labelOf } from '../../../../shared/memberText'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { parseTemplate, toTemplate } from '../../../../shared/template'
import { applyTemplate, sourceOf } from '../../../../frontend/core/templateImport'
import { getModel, loadModel, redo, undo } from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const customer: Element = {
  id: 'c1', type: 'class', name: 'Customer', description: 'Who buys', parentId: null,
  properties: { stereotype: 'entity', attributes: [{ id: 'at1', name: 'email', type: 'string' }], operations: [{ id: 'op1', name: 'pay', params: '', type: '' }] },
}
const order: Element = {
  id: 'o1', type: 'class', name: 'Order', description: '', parentId: null,
  properties: { attributes: [], operations: [{ id: 'op2', name: 'ship', params: 'to: Address', type: 'bool' }] },
}
const web: Element = { id: 'w1', type: 'container', name: 'Web', description: '', parentId: null, properties: { technology: 'React' } }
const note: Element = { id: 'n1', type: 'note', name: '', description: '', parentId: null, properties: { text: 'Hi', style: 'note' } }

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [customer, order, web, note],
  relationships: [{ id: 'r1', type: 'association', from: 'c1', to: 'o1', label: 'places' }],
  diagrams: [
    { id: 'd1', type: 'class', name: 'Orders', nodes: [{ elementId: 'c1', x: 100, y: 100 }, { elementId: 'o1', x: 500, y: 100 }, { elementId: 'n1', x: 100, y: 400, width: 200 }] },
    { id: 'd2', type: 'architecture', name: 'Shop', nodes: [{ elementId: 'w1', x: 60, y: 60 }] },
    {
      id: 'd3', type: 'sequence', name: 'Buy',
      nodes: [{ elementId: 'c1', x: 40, y: 20 }, { elementId: 'o1', x: 240, y: 20 }],
      messages: [
        { id: 'm1', from: 'c1', to: 'o1', kind: 'call', text: 'ship', operationId: 'op2', y: 100 },
        { id: 'm2', from: 'o1', to: 'c1', kind: 'return', text: 'done', y: 160 },
      ],
    },
  ],
  lines: [{ diagramId: 'd1', relationshipId: 'r1', dashed: true }],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

// A template of the whole project, as plain data to change.
const whole = () => JSON.parse(JSON.stringify(toTemplate(sourceOf(getModel()), { kind: 'project' })))
const read = (data: unknown) => {
  const r = parseTemplate(JSON.stringify(data))
  expect(r.problems, 'the fixture should be a template').toEqual([])
  return r.template!
}
const everything = new Set<string>(['element:c1', 'element:o1', 'element:w1', 'relationship:r1', 'diagram:d1', 'note:n1', 'message:m1', 'message:m2'])
const element = (t: ReturnType<typeof whole>, id: string) => t.elements.find((e: { id: string }) => e.id === id)
const kept = () => {
  const m = getModel()
  return { elements: m.elements, relationships: m.relationships, diagrams: m.diagrams, lines: m.lines }
}
const named = (name: string) => Object.values(getModel().elements).find((e) => e.name === name)!
const diagramNamed = (name: string) => Object.values(getModel().diagrams).find((d) => d.name === name)!

const touching = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const boxesOn = (diagramId: string) => {
  const m = getModel()
  return m.diagrams[diagramId].nodes.map((n) => ({ id: n.elementId, x: n.x, y: n.y, width: n.width ?? estimateBox(m.elements[n.elementId]).width, height: n.height ?? estimateBox(m.elements[n.elementId]).height }))
}


/* =========================
   Nothing to do
   ========================= */

describe('applyTemplate, when there is nothing to change', () => {
  it('changes nothing and records no step for the template the project itself gives', () => {
    const before = kept()
    const r = applyTemplate(read(whole()), everything, true)
    expect(r).toMatchObject({ ok: true, updated: 0 })
    expect(kept()).toEqual(before)
    expect(write).not.toHaveBeenCalled()
  })

  it('changes nothing when every change is turned down, and when what is new is turned down', () => {
    const t = whole()
    element(t, 'c1').name = 'Client'
    t.elements.push({ key: 'inv', type: 'class', name: 'Invoice' })
    const before = kept()
    expect(applyTemplate(read(t), new Set(), false)).toMatchObject({ ok: true, updated: 0 })
    expect(kept()).toEqual(before)
    expect(write).not.toHaveBeenCalled()
  })
})


/* =========================
   New things
   ========================= */

describe('applyTemplate, what is new', () => {
  const additions = () => {
    const t = whole()
    t.elements.push(
      { key: 'inv', type: 'class', name: 'Invoice', description: 'A bill', properties: { stereotype: 'entity', attributes: [{ name: 'total', type: 'number' }], operations: [{ name: 'send', params: '', type: 'void' }] } },
      { key: 'mgr', type: 'actor', name: 'Manager' },
      { key: 'pay', type: 'use_case', name: 'Pay' },
      { key: 'shop', type: 'system_boundary', name: 'Shop boundary' },
      { key: 'gw', type: 'container', name: 'Gateway', properties: { technology: 'Node' } },
      { key: 'db', type: 'datastore', name: 'Ledger' },
    )
    t.relationships.push(
      { type: 'association', from: 'inv', to: 'c1', label: 'is billed', fromMultiplicity: '1', toMultiplicity: '0..*', toRole: 'customer' },
      { type: 'association', from: 'mgr', to: 'pay' },
      { type: 'uses', from: 'gw', to: 'db', label: 'SQL' },
    )
    t.diagrams.push(
      { type: 'class', name: 'Billing', elements: ['inv', 'c1'], notes: [{ text: 'Never deleted', style: 'text' }] },
      { type: 'usecase', name: 'Payments', elements: ['mgr', 'pay', 'shop'] },
      { type: 'architecture', name: 'Infra', elements: ['gw', 'db'] },
      { type: 'sequence', name: 'Bill', lifelines: ['mgr', 'inv'], messages: [{ from: 'mgr', to: 'inv', kind: 'call', text: 'send(): void' }, { from: 'inv', to: 'mgr', kind: 'return', text: 'sent' }] },
    )
    return t
  }

  it('makes the elements with everything they have, and gives members and elements ids of their own', () => {
    expect(applyTemplate(read(additions()), new Set(), true)).toMatchObject({ ok: true })
    const inv = named('Invoice')
    expect(inv).toMatchObject({ type: 'class', description: 'A bill', parentId: null })
    expect(inv.type === 'class' && inv.properties.stereotype).toBe('entity')
    expect(inv.type === 'class' && inv.properties.attributes).toEqual([{ id: expect.stringMatching(/^[0-9a-f]{8}$/), name: 'total', type: 'number' }])
    expect(named('Gateway')).toMatchObject({ type: 'container', properties: { technology: 'Node' } })
    expect(named('Manager').type).toBe('actor')
    expect(Object.keys(getModel().elements)).toHaveLength(4 + 6 + 1) // The new elements, and the note on the new diagram.
    expect(new Set(Object.keys(getModel().elements)).size).toBe(11)
  })

  it('makes the lines with their kind and their text, between the new elements and the ones that are there', () => {
    applyTemplate(read(additions()), new Set(), true)
    const lines = Object.values(getModel().relationships)
    expect(lines).toHaveLength(4)
    const billed = lines.find((r) => r.label === 'is billed')!
    expect(billed).toMatchObject({ type: 'association', from: named('Invoice').id, to: 'c1', fromMultiplicity: '1', toMultiplicity: '0..*', toRole: 'customer' })
    expect(lines.find((r) => r.label === 'SQL')).toMatchObject({ type: 'uses' })
    // A plain line between an actor and a use case has no arrowhead on the diagram that shows both, as it does when drawn by hand.
    const plain = lines.find((r) => r.from === named('Manager').id && r.to === named('Pay').id)!
    expect(getModel().lines[`${diagramNamed('Payments').id}|${plain.id}`]).toMatchObject({ endEnd: 'none' })
  })

  it('makes the diagrams with what is on them, the notes, and positions on the grid that put no two boxes on top of each other', () => {
    applyTemplate(read(additions()), new Set(), true)
    expect(Object.keys(getModel().diagrams)).toHaveLength(3 + 4)
    for (const name of ['Billing', 'Payments', 'Infra']) {
      const boxes = boxesOn(diagramNamed(name).id)
      for (const b of boxes) {
        expect(b.x % 10, `${name} x`).toBe(0)
        expect(b.y % 10, `${name} y`).toBe(0)
      }
      // Boxes that are on top of each other are only a boundary and the use cases it holds.
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        const frame = [a, b].some((x) => getModel().elements[x.id].type === 'system_boundary')
        if (!frame) expect(touching(a, b), `${name}: ${a.id} and ${b.id}`).toBe(false)
      }))
    }
    const billing = diagramNamed('Billing')
    expect(billing.nodes).toHaveLength(3)
    expect(Object.values(getModel().elements).find((e) => e.type === 'note' && e.id !== 'n1')).toMatchObject({ properties: { text: 'Never deleted', style: 'text' } })
  })

  it('makes the boundary of a use case diagram hold the use case, with the actor outside it', () => {
    applyTemplate(read(additions()), new Set(), true)
    const boxes = boxesOn(diagramNamed('Payments').id)
    const frame = boxes.find((b) => b.id === named('Shop boundary').id)!
    const useCase = boxes.find((b) => b.id === named('Pay').id)!
    const actor = boxes.find((b) => b.id === named('Manager').id)!
    expect(frame.width).toBeGreaterThan(useCase.width)
    expect(useCase.x).toBeGreaterThanOrEqual(frame.x)
    expect(useCase.x + useCase.width).toBeLessThanOrEqual(frame.x + frame.width)
    expect(useCase.y + useCase.height).toBeLessThanOrEqual(frame.y + frame.height)
    expect(touching(actor, frame)).toBe(false)
  })

  it('makes a sequence diagram with its lifelines across the page and its messages in order, and the operation a call needs', () => {
    applyTemplate(read(additions()), new Set(), true)
    const d = diagramNamed('Bill')
    expect(d.nodes.map((n) => [n.elementId === named('Manager').id ? 'Manager' : 'Invoice', n.x])).toEqual([['Manager', 40], ['Invoice', 240]])
    expect(d.messages!.map((m) => [m.kind, m.text])).toEqual([['call', 'send(): void'], ['return', 'sent']])
    const inv = named('Invoice')
    // The call is to the operation the class has with that definition, so no other is made.
    expect(inv.type === 'class' && inv.properties.operations).toHaveLength(1)
    expect(d.messages![0].operationId).toBe(inv.type === 'class' ? inv.properties.operations[0].id : '')
  })

  it('is one step: Undo takes all of it away exactly, and Redo brings all of it back', () => {
    const before = kept()
    applyTemplate(read(additions()), new Set(), true)
    const after = kept()
    expect(write).toHaveBeenCalledTimes(1)
    undo()
    expect(kept()).toEqual(before)
    redo()
    expect(kept()).toEqual(after)
  })
})


/* =========================
   Changes to what is there
   ========================= */

describe('applyTemplate, changes', () => {
  it('changes an element in place, keeping its id, its other fields, its place on every diagram and its lines', () => {
    const t = whole()
    element(t, 'c1').name = 'Client'
    element(t, 'c1').description = 'Someone who buys'
    const diagrams = structuredClone(getModel().diagrams)
    expect(applyTemplate(read(t), new Set(['element:c1']), true)).toMatchObject({ ok: true, updated: 1 })
    const c = getModel().elements.c1
    expect(c).toMatchObject({ id: 'c1', name: 'Client', description: 'Someone who buys' })
    expect(c.type === 'class' && c.properties.stereotype).toBe('entity')
    expect(getModel().diagrams).toEqual(diagrams)
    expect(getModel().relationships.r1.from).toBe('c1')
    expect(getModel().lines['d1|r1']).toBeDefined()
  })

  it('merges members: a changed one in place with its id, a new one added, and the ones not mentioned left', () => {
    const t = whole()
    element(t, 'c1').properties.attributes = [{ id: 'at1', name: 'mail', type: 'string' }, { name: 'phone', type: 'string' }]
    element(t, 'c1').properties.operations = [{ name: 'refund', params: 'amount: number', type: 'bool' }]
    applyTemplate(read(t), new Set(['element:c1']), true)
    const c = getModel().elements.c1
    if (c.type !== 'class') throw new Error('class')
    expect(c.properties.attributes.map((a) => [a.id, a.name])).toEqual([['at1', 'mail'], [expect.any(String), 'phone']])
    expect(c.properties.operations.map((o) => o.name)).toEqual(['pay', 'refund'])
    expect(c.properties.operations[0].id).toBe('op1')
  })

  it('clears a stereotype set to nothing and a description set to nothing', () => {
    const t = whole()
    element(t, 'c1').properties.stereotype = ''
    element(t, 'c1').description = ''
    applyTemplate(read(t), new Set(['element:c1']), true)
    const c = getModel().elements.c1
    expect(c.description).toBe('')
    expect(c.type === 'class' && c.properties.stereotype).toBeFalsy()
  })

  it('changes an operation, and every message that calls it shows the new signature', () => {
    const t = whole()
    element(t, 'o1').properties.operations = [{ id: 'op2', name: 'ship', params: 'to: Address, fast: bool', type: 'bool' }]
    applyTemplate(read(t), new Set(['element:o1']), true)
    const o = getModel().elements.o1
    const message = getModel().diagrams.d3.messages![0]
    expect(labelOf(message, o.type === 'class' ? o.properties.operations : [])).toBe('ship(to: Address, fast: bool): bool')
    expect(message.operationId).toBe('op2')
  })

  it('applies only the changes that were accepted, and leaves the rest exactly as they were', () => {
    const t = whole()
    element(t, 'c1').name = 'Client'
    element(t, 'o1').name = 'Purchase'
    element(t, 'w1').properties.technology = 'Vue'
    t.relationships[0].label = 'orders'
    const r = applyTemplate(read(t), new Set(['element:c1', 'relationship:r1']), true)
    expect(r).toMatchObject({ ok: true, updated: 2 })
    expect(getModel().elements.c1.name).toBe('Client')
    expect(getModel().relationships.r1.label).toBe('orders')
    expect(getModel().elements.o1.name).toBe('Order')
    const w = getModel().elements.w1
    expect(w.type !== 'class' && w.type !== 'note' && 'technology' in w.properties && w.properties.technology).toBe('React')
  })

  it('changes a line, a diagram name, a note, and a message, each in place', () => {
    const t = whole()
    t.relationships[0].label = 'orders'
    t.relationships[0].toMultiplicity = '0..*'
    t.diagrams[0].name = 'Sales'
    t.diagrams[0].notes[0].text = 'Hello'
    t.diagrams[2].messages[0].text = 'ship(to: Place): bool'
    t.diagrams[2].messages[1].kind = 'async'
    applyTemplate(read(t), everything, true)
    const m = getModel()
    expect(m.relationships.r1).toMatchObject({ id: 'r1', label: 'orders', toMultiplicity: '0..*' })
    expect(m.diagrams.d1.name).toBe('Sales')
    expect(m.diagrams.d1.nodes).toEqual(snapshot.diagrams[0].nodes)
    expect(m.elements.n1.type === 'note' && m.elements.n1.properties.text).toBe('Hello')
    expect(m.diagrams.d3.messages![1].kind).toBe('async')
    const o = m.elements.o1
    expect(labelOf(m.diagrams.d3.messages![0], o.type === 'class' ? o.properties.operations : [])).toBe('ship(to: Place): bool')
  })

  it('is one step: Undo puts every change back exactly, and Redo makes them again', () => {
    const t = whole()
    element(t, 'c1').name = 'Client'
    element(t, 'o1').properties.operations = [{ id: 'op2', name: 'ship', params: '', type: '' }]
    t.diagrams[0].name = 'Sales'
    t.diagrams[2].messages[1].kind = 'async'
    const before = kept()
    applyTemplate(read(t), everything, true)
    const after = kept()
    expect(write).toHaveBeenCalledTimes(1)
    undo()
    expect(kept()).toEqual(before)
    redo()
    expect(kept()).toEqual(after)
  })

  it('makes what is new from the changes that were accepted, so a call matches the operation as it is then', () => {
    const t = whole()
    element(t, 'o1').properties.operations = [{ id: 'op2', name: 'dispatch', params: 'to: Address', type: 'bool' }]
    t.diagrams[2].messages.push({ from: 'c1', to: 'o1', kind: 'call', text: 'dispatch(to: Address): bool' })
    applyTemplate(read(t), new Set(['element:o1']), true)
    const o = getModel().elements.o1
    if (o.type !== 'class') throw new Error('class')
    expect(o.properties.operations).toHaveLength(1)
    expect(getModel().diagrams.d3.messages!.at(-1)!.operationId).toBe('op2')
  })
})


/* =========================
   Adding to a diagram that is there
   ========================= */

describe('applyTemplate, adding to a diagram that is there', () => {
  it('puts new boxes in a block below what is on the diagram, and moves nothing that is there', () => {
    const t = whole()
    t.elements.push({ key: 'inv', type: 'class', name: 'Invoice' }, { key: 'rcp', type: 'class', name: 'Receipt' })
    t.diagrams[0].elements.push('inv', 'rcp')
    t.diagrams[0].notes.push({ text: 'Added' })
    applyTemplate(read(t), new Set(), true)
    const d = getModel().diagrams.d1
    expect(d.nodes.slice(0, 3)).toEqual(snapshot.diagrams[0].nodes)
    expect(d.nodes).toHaveLength(6)
    const bottom = Math.max(...snapshot.diagrams[0].nodes.map((n) => n.y + estimateBox(getModel().elements[n.elementId]).height))
    for (const n of d.nodes.slice(3)) expect(n.y).toBeGreaterThanOrEqual(bottom)
    const boxes = boxesOn('d1')
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(touching(a, b), `${a.id} and ${b.id}`).toBe(false)))
  })

  it('puts a single new box below too, and an element that is on the diagram already is not placed again', () => {
    const t = whole()
    t.elements.push({ key: 'inv', type: 'class', name: 'Invoice' })
    t.diagrams[0].elements.push('inv')
    applyTemplate(read(t), new Set(), true)
    expect(getModel().diagrams.d1.nodes).toHaveLength(4)
    expect(getModel().diagrams.d1.nodes[3].y).toBeGreaterThan(100)
  })

  it('adds a message to the end of a sequence diagram that is there, and a lifeline to its right', () => {
    const t = whole()
    t.elements.push({ key: 'k', type: 'actor', name: 'Clerk' })
    t.diagrams[2].lifelines.push('k')
    t.diagrams[2].messages.push({ from: 'k', to: 'o1', kind: 'call', text: 'ship' })
    applyTemplate(read(t), new Set(), true)
    const d = getModel().diagrams.d3
    expect(d.nodes.map((n) => n.x)).toEqual([40, 240, 440])
    expect(d.messages!.map((m) => m.id).slice(0, 2)).toEqual(['m1', 'm2'])
    expect(d.messages).toHaveLength(3)
    // The call is to the operation that is there with that name.
    expect(d.messages![2].operationId).toBe('op2')
  })
})


/* =========================
   When something is wrong
   ========================= */

describe('applyTemplate, when something is wrong', () => {
  it('changes nothing, writes nothing and records nothing for an id that is not in the project, and says what is wrong', () => {
    const t = whole()
    t.elements.push({ id: 'ffffffff', type: 'class', name: 'Ghost' })
    element(t, 'c1').name = 'Client'
    const before = getModel()
    const r = applyTemplate(read(t), everything, true)
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.problems[0].path).toBe('elements[3].id')
    expect(getModel()).toBe(before)
    expect(write).not.toHaveBeenCalled()
    undo()
    expect(getModel()).toBe(before)
  })

  it('does not make a second element for an element that was given with the id of another kind, or a line that the rules refuse', () => {
    const t = whole()
    t.relationships.push({ type: 'uses', from: 'c1', to: 'o1' })
    const before = getModel()
    expect(applyTemplate(read(t), everything, true).ok).toBe(false)
    expect(getModel()).toBe(before)
  })
})
