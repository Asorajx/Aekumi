import { describe, expect, it } from 'vitest'
import { reviewTemplate } from '../../../shared/templateReview'
import type { ReviewState } from '../../../shared/templateReview'
import { parseTemplate, toTemplate } from '../../../shared/template'
import type { Element } from '../../../shared/schema'


/* =========================
   Fixtures
   ========================= */

const customer: Element = {
  id: 'c1', type: 'class', name: 'Customer', description: 'Who buys', parentId: null,
  properties: {
    stereotype: 'entity',
    attributes: [{ id: 'at1', name: 'email', type: 'string' }],
    operations: [{ id: 'op1', name: 'pay', params: '', type: '' }],
  },
}
const order: Element = {
  id: 'o1', type: 'class', name: 'Order', description: '', parentId: null,
  properties: { attributes: [], operations: [{ id: 'op2', name: 'ship', params: 'to: Address', type: 'bool' }] },
}
const web: Element = { id: 'w1', type: 'container', name: 'Web', description: '', parentId: null, properties: { technology: 'React' } }
const note: Element = { id: 'n1', type: 'note', name: '', description: '', parentId: null, properties: { text: 'Hi', style: 'note' } }

const state: ReviewState = {
  elements: [customer, order, web, note],
  relationships: [{ id: 'r1', type: 'association', from: 'c1', to: 'o1', label: 'places', fromMultiplicity: '1' }],
  diagrams: [
    { id: 'd1', type: 'class', name: 'Orders', nodes: [{ elementId: 'c1', x: 0, y: 0 }, { elementId: 'o1', x: 0, y: 0 }, { elementId: 'n1', x: 0, y: 0 }] },
    { id: 'd2', type: 'architecture', name: 'Shop', nodes: [{ elementId: 'w1', x: 0, y: 0 }] },
    {
      id: 'd3', type: 'sequence', name: 'Buy',
      nodes: [{ elementId: 'c1', x: 0, y: 0 }, { elementId: 'o1', x: 200, y: 0 }],
      messages: [
        { id: 'm1', from: 'c1', to: 'o1', kind: 'call', text: 'ship', operationId: 'op2' },
        { id: 'm2', from: 'o1', to: 'c1', kind: 'return', text: 'done' },
      ],
    },
    { id: 'd4', type: 'sequence', name: 'Again', nodes: [{ elementId: 'c1', x: 0, y: 0 }, { elementId: 'o1', x: 200, y: 0 }], messages: [{ id: 'm3', from: 'c1', to: 'o1', kind: 'call', text: 'ship', operationId: 'op2' }] },
  ],
  tasks: [{ elementIds: ['c1'] }, { elementIds: ['c1', 'o1'] }],
}

// The template of the whole project as plain data, to change a little and read again.
const whole = () => JSON.parse(JSON.stringify(toTemplate(state, { kind: 'project' })))
const review = (template: unknown) => {
  const r = parseTemplate(JSON.stringify(template))
  expect(r.problems, 'the fixture should be a template').toEqual([])
  return reviewTemplate(r.template!, state)
}
const element = (t: ReturnType<typeof whole>, id: string) => t.elements.find((e: { id: string }) => e.id === id)


/* =========================
   Nothing to change
   ========================= */

describe('reviewTemplate, when there is nothing to change', () => {
  it('finds no change in the template the project itself gives, whole or in part', () => {
    for (const scope of [{ kind: 'project' }, { kind: 'diagram', id: 'd1' }, { kind: 'diagram', id: 'd3' }, { kind: 'element', id: 'c1' }] as const) {
      const r = review(toTemplate(state, scope))
      expect(r.updates).toEqual([])
      expect(r.additions.lines).toEqual([])
    }
  })

  it('leaves what is left out as it is: no description, no members, no stereotype', () => {
    const t = whole()
    delete element(t, 'c1').description
    delete element(t, 'c1').properties.stereotype
    element(t, 'c1').properties.attributes = []
    element(t, 'c1').properties.operations = []
    expect(review(t).updates).toEqual([])
  })

  it('makes no update for a problem, and gives the problems instead', () => {
    const t = whole()
    t.elements.push({ id: 'ffffffff', type: 'class', name: 'Ghost' })
    const r = review(t)
    expect(r.problems).toHaveLength(1)
    expect(r.updates).toEqual([])
    expect(r.additions.lines).toEqual([])
  })
})


/* =========================
   Changes to elements
   ========================= */

describe('reviewTemplate, changes to elements', () => {
  it('shows what changed in a field, before and after, and where the element is used', () => {
    const t = whole()
    element(t, 'c1').description = 'Someone who buys'
    element(t, 'c1').name = 'Client'
    const [u] = review(t).updates
    expect(u).toMatchObject({ key: 'element:c1', kind: 'element', id: 'c1', title: 'Customer (class)' })
    expect(u.lines).toEqual(['name: "Customer" → "Client"', 'description: "Who buys" → "Someone who buys"'])
    expect(u.impact).toContain('Used on Orders, Buy (sequence), Again (sequence).')
    expect(u.impact).toContain('Linked to 2 tasks.')
    expect(u.kind === 'element' && u.patch).toMatchObject({ name: 'Client', description: 'Someone who buys' })
  })

  it('clears a field that is set to nothing', () => {
    const t = whole()
    element(t, 'c1').description = ''
    const [u] = review(t).updates
    expect(u.lines).toEqual(['description: "Who buys" → ""'])
  })

  it('shows a new attribute, a changed one, and a new operation, and leaves the members that are not mentioned', () => {
    const t = whole()
    element(t, 'c1').properties.attributes = [{ id: 'at1', name: 'mail', type: 'string', visibility: 'private' }, { name: 'phone', type: 'string' }]
    element(t, 'c1').properties.operations = [{ name: 'refund', params: 'amount: number', type: 'bool' }]
    const [u] = review(t).updates
    expect(u.lines).toEqual(['~ attribute email: string → - mail: string', '+ attribute phone: string', '+ operation refund(amount: number): bool'])
    expect(u.kind === 'element' && u.patch.members).toEqual([
      { list: 'attributes', id: 'at1', values: { name: 'mail', type: 'string', visibility: 'private' } },
      { list: 'attributes', values: { name: 'phone', type: 'string' } },
      { list: 'operations', values: { name: 'refund', params: 'amount: number', type: 'bool' } },
    ])
  })

  it('says which messages are affected when an operation changes', () => {
    const t = whole()
    element(t, 'o1').properties.operations = [{ id: 'op2', name: 'ship', params: 'to: Address, fast: bool', type: 'bool' }]
    const [u] = review(t).updates
    expect(u.lines).toEqual(['~ operation ship(to: Address): bool → ship(to: Address, fast: bool): bool'])
    expect(u.impact.join(' ')).toMatch(/2 messages in sequence diagrams call ship\(to: Address\): bool/)
  })

  it('shows a changed technology, and a stereotype set to nothing', () => {
    const t = whole()
    element(t, 'w1').properties.technology = 'Vue'
    element(t, 'c1').properties.stereotype = ''
    const r = review(t)
    expect(r.updates.map((u) => u.lines)).toEqual([['stereotype: "entity" → ""'], ['technology: "React" → "Vue"']])
  })

  it('makes one update for each element that changed, with a key of its own', () => {
    const t = whole()
    element(t, 'c1').name = 'A'
    element(t, 'o1').name = 'B'
    expect(review(t).updates.map((u) => u.key)).toEqual(['element:c1', 'element:o1'])
  })
})


/* =========================
   Lines, notes, messages and diagrams that are there
   ========================= */

describe('reviewTemplate, changes to lines, diagrams, notes and messages', () => {
  it('shows the text of a line that changed, and clears one set to nothing', () => {
    const t = whole()
    t.relationships[0].label = 'orders'
    t.relationships[0].fromMultiplicity = ''
    t.relationships[0].toMultiplicity = '0..*'
    const [u] = review(t).updates
    expect(u).toMatchObject({ key: 'relationship:r1', title: 'association Customer → Order' })
    expect(u.lines).toEqual(['label: "places" → "orders"', 'from multiplicity: "1" → ""', 'to multiplicity: "" → "0..*"'])
  })

  it('shows a diagram that is renamed, a note that changed, and a message with new text', () => {
    const t = whole()
    t.diagrams[0].name = 'Sales'
    t.diagrams[0].notes[0].text = 'Hello'
    t.diagrams[0].notes[0].style = 'text'
    t.diagrams[2].messages[0].text = 'ship(to: Place): bool'
    t.diagrams[2].messages[1].kind = 'async'
    const r = review(t)
    expect(r.updates.map((u) => u.key)).toEqual(['diagram:d1', 'note:n1', 'message:m1', 'message:m2'])
    expect(r.updates[1].lines).toEqual(['text: "Hi" → "Hello"', 'style: "note" → "text"'])
    expect(r.updates[2].lines).toEqual(['text: "ship(to: Address): bool" → "ship(to: Place): bool"'])
    expect(r.updates[2].impact.join(' ')).toMatch(/operation ship\(to: Address\): bool.*1 other message/)
    expect(r.updates[3].lines).toEqual(['kind: "return" → "async"'])
  })
})


/* =========================
   What is added
   ========================= */

describe('reviewTemplate, additions', () => {
  it('counts and lists new elements, lines and diagrams', () => {
    const t = whole()
    t.elements.push({ key: 'inv', type: 'class', name: 'Invoice' }, { key: 'm', type: 'actor', name: 'Manager' })
    t.relationships.push({ type: 'association', from: 'inv', to: 'c1', label: 'bills' })
    t.diagrams.push({ type: 'class', name: 'Billing', elements: ['inv', 'c1'], notes: [{ text: 'x' }] }, { type: 'sequence', name: 'Bill', lifelines: ['m', 'inv'], messages: [{ from: 'm', to: 'inv', kind: 'call', text: 'send()' }] })
    const r = review(t)
    expect(r.updates).toEqual([])
    expect(r.additions).toMatchObject({ elements: 2, relationships: 1, diagrams: 2, notes: 1, messages: 1 })
    expect(r.additions.lines).toEqual([
      'class Invoice',
      'actor Manager',
      'association Invoice → Customer ("bills")',
      'class diagram Billing (2 elements, 1 note)',
      'sequence diagram Bill (2 lifelines, 1 message)',
    ])
  })

  it('lists what is added to a diagram that is there, without taking anything off it', () => {
    const t = whole()
    t.elements.push({ key: 'inv', type: 'class', name: 'Invoice' })
    t.diagrams[0].elements.push('inv')
    t.diagrams[0].notes.push({ text: 'new' })
    t.diagrams[2].messages.push({ from: 'c1', to: 'o1', kind: 'call', text: 'refund()' })
    const r = review(t)
    expect(r.additions.lines).toEqual(['class Invoice', 'add Invoice to Orders', 'add a note to Orders', 'add message "refund()" to Buy'])
    expect(r.additions).toMatchObject({ elements: 1, placements: 1, notes: 1, messages: 1 })
  })

  it('does not list an element that is on the diagram already, or one that is left out of it', () => {
    const t = whole()
    t.diagrams[0].elements = ['customer']
    expect(review(t).additions.lines).toEqual([])
  })

  it('keeps the warnings with the review', () => {
    const t = whole()
    t.elements.push({ key: 'x', type: 'class', name: 'customer' })
    expect(review(t).warnings).toHaveLength(1)
  })
})
