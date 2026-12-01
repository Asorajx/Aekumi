import { describe, expect, it } from 'vitest'
import { checkTemplate } from '../../../shared/templateCheck'
import { parseTemplate, toTemplate } from '../../../shared/template'
import type { TemplateSource } from '../../../shared/template'
import type { Element } from '../../../shared/schema'


/* =========================
   Fixtures
   ========================= */

const customer: Element = {
  id: 'c1', type: 'class', name: 'Customer', description: '', parentId: null,
  properties: { attributes: [{ id: 'at1', name: 'email', type: 'string' }], operations: [{ id: 'op1', name: 'pay', params: '', type: '' }] },
}
const order: Element = { id: 'o1', type: 'class', name: 'Order', description: '', parentId: null, properties: { attributes: [], operations: [] } }
const web: Element = { id: 'w1', type: 'container', name: 'Web', description: '', parentId: null, properties: { technology: '' } }
const db: Element = { id: 'w2', type: 'datastore', name: 'Database', description: '', parentId: null, properties: { technology: '' } }
const clerk: Element = { id: 'k1', type: 'actor', name: 'Clerk', description: '', parentId: null, properties: {} }
const note: Element = { id: 'n1', type: 'note', name: '', description: '', parentId: null, properties: { text: 'Hi', style: 'note' } }

const state: TemplateSource = {
  elements: [customer, order, web, db, clerk, note],
  relationships: [{ id: 'r1', type: 'association', from: 'c1', to: 'o1', label: 'places' }],
  diagrams: [
    { id: 'd1', type: 'class', name: 'Orders', nodes: [{ elementId: 'c1', x: 0, y: 0 }, { elementId: 'o1', x: 0, y: 0 }, { elementId: 'n1', x: 0, y: 0 }] },
    {
      id: 'd3', type: 'sequence', name: 'Buy',
      nodes: [{ elementId: 'c1', x: 0, y: 0 }, { elementId: 'o1', x: 200, y: 0 }],
      messages: [{ id: 'm1', from: 'c1', to: 'o1', kind: 'call', text: 'ship' }, { id: 'm2', from: 'o1', to: 'c1', kind: 'return', text: 'done' }],
    },
  ],
}

const doc = (parts: Record<string, unknown>) => {
  const r = parseTemplate(JSON.stringify({ format: 'aekumi-template', version: 1, ...parts }))
  expect(r.problems, 'the fixture should be a template').toEqual([])
  return r.template!
}
const check = (parts: Record<string, unknown>) => checkTemplate(doc(parts), state)
const paths = (parts: Record<string, unknown>) => check(parts).problems.map((p) => p.path)
const messages = (parts: Record<string, unknown>) => check(parts).problems.map((p) => p.message).join('\n')


/* =========================
   A template that is right
   ========================= */

describe('checkTemplate, for a template that is right', () => {
  it('has no problems for the template the project itself gives, for every part of it', () => {
    for (const scope of [{ kind: 'project' }, { kind: 'diagram', id: 'd1' }, { kind: 'diagram', id: 'd3' }, { kind: 'element', id: 'c1' }] as const) {
      const r = parseTemplate(JSON.stringify(toTemplate(state, scope)))
      expect(r.problems).toEqual([])
      expect(checkTemplate(r.template!, state)).toEqual({ problems: [], warnings: [] })
    }
  })

  it('has no problems for new things that refer to each other and to what is there', () => {
    const r = check({
      elements: [{ key: 'inv', type: 'class', name: 'Invoice' }, { key: 'm', type: 'actor', name: 'Manager' }],
      relationships: [{ type: 'association', from: 'inv', to: 'c1' }],
      diagrams: [
        { type: 'class', name: 'Billing', elements: ['inv', 'c1'], notes: [{ text: 'x' }] },
        { type: 'sequence', name: 'Bill', lifelines: ['m', 'inv'], messages: [{ from: 'm', to: 'inv', kind: 'call', text: 'send()' }] },
      ],
    })
    expect(r.problems).toEqual([])
  })
})


/* =========================
   Ids that are not known
   ========================= */

describe('checkTemplate, ids', () => {
  it('refuses an id that is not in this project, and says which item has it, so nothing is made by mistake', () => {
    const r = check({ elements: [{ key: 'x', id: 'ffffffff', type: 'class', name: 'Ghost' }] })
    expect(r.problems).toHaveLength(1)
    expect(r.problems[0].path).toBe('elements[0].id')
    expect(r.problems[0].message).toMatch(/Ghost/)
    expect(r.problems[0].message).toMatch(/ffffffff/)
    expect(r.problems[0].message).toMatch(/remove the id/i)
  })

  it('refuses an unknown id on a relationship, a diagram, a member, a note and a message', () => {
    expect(paths({ relationships: [{ id: 'zz', type: 'association', from: 'c1', to: 'o1' }] })).toEqual(['relationships[0].id'])
    expect(paths({ diagrams: [{ id: 'zz', type: 'class', name: 'X' }] })).toEqual(['diagrams[0].id'])
    expect(paths({ elements: [{ id: 'c1', type: 'class', name: 'Customer', properties: { attributes: [{ id: 'zz', name: 'a', type: 'b' }] } }] })).toEqual(['elements[0].properties.attributes[0].id'])
    expect(paths({ elements: [{ id: 'c1', type: 'class', name: 'Customer', properties: { operations: [{ id: 'zz', name: 'a', params: '', type: '' }] } }] })).toEqual(['elements[0].properties.operations[0].id'])
    expect(paths({ diagrams: [{ id: 'd1', type: 'class', name: 'Orders', notes: [{ id: 'zz', text: 'x' }] }] })).toEqual(['diagrams[0].notes[0].id'])
    expect(paths({ diagrams: [{ id: 'd3', type: 'sequence', name: 'Buy', lifelines: ['c1', 'o1'], messages: [{ id: 'zz', from: 'c1', to: 'o1', kind: 'call', text: 'x' }] }] })).toEqual(['diagrams[0].messages[0].id'])
  })

  it('refuses a member id on an element that is new, which cannot have one', () => {
    expect(paths({ elements: [{ key: 'n', type: 'class', name: 'N', properties: { attributes: [{ id: 'at1', name: 'a', type: 'b' }] } }] })).toEqual(['elements[0].properties.attributes[0].id'])
  })

  it('refuses the id of a note on an element, and of an element where a note is meant', () => {
    expect(paths({ elements: [{ id: 'n1', type: 'class', name: 'Note' }] })).toEqual(['elements[0].id'])
    expect(paths({ diagrams: [{ id: 'd1', type: 'class', name: 'Orders', notes: [{ id: 'c1', text: 'x' }] }] })).toEqual(['diagrams[0].notes[0].id'])
  })

  it('refuses an id of the wrong kind of thing, and one used twice', () => {
    expect(paths({ elements: [{ id: 'c1', type: 'container', name: 'Customer' }] })).toEqual(['elements[0].id'])
    expect(paths({ diagrams: [{ id: 'd1', type: 'architecture', name: 'Orders' }] })).toEqual(['diagrams[0].id'])
    expect(paths({ elements: [{ id: 'c1', type: 'class', name: 'A' }, { id: 'c1', type: 'class', name: 'B' }] })).toEqual(['elements[1].id'])
  })

  it('refuses a diagram id that is a relationship id, and the other way round', () => {
    expect(paths({ diagrams: [{ id: 'r1', type: 'class', name: 'X' }] })).toEqual(['diagrams[0].id'])
    expect(paths({ relationships: [{ id: 'd1', type: 'association', from: 'c1', to: 'o1' }] })).toEqual(['relationships[0].id'])
  })
})


/* =========================
   Keys and references
   ========================= */

describe('checkTemplate, keys and references', () => {
  it('refuses a key that two elements share', () => {
    expect(paths({ elements: [{ key: 'a', type: 'class', name: 'A' }, { key: 'a', type: 'class', name: 'B' }] })).toEqual(['elements[1].key'])
  })

  it('refuses a reference to something that is nowhere, in a relationship and in a diagram', () => {
    expect(paths({ relationships: [{ type: 'association', from: 'c1', to: 'nobody' }] })).toEqual(['relationships[0].to'])
    expect(paths({ diagrams: [{ type: 'class', name: 'X', elements: ['nobody'] }] })).toEqual(['diagrams[0].elements[0]'])
    expect(paths({ diagrams: [{ type: 'sequence', name: 'X', lifelines: ['nobody'] }] })).toEqual(['diagrams[0].lifelines[0]'])
  })

  it('refuses a reference that is both a key and the id of another element, so it is never linked to the wrong one', () => {
    const r = check({ elements: [{ key: 'o1', type: 'class', name: 'Sneaky' }], relationships: [{ type: 'association', from: 'o1', to: 'c1' }] })
    expect(r.problems.map((p) => p.path)).toEqual(expect.arrayContaining(['elements[0].key']))
  })

  it('allows an element to use its own id as its key', () => {
    expect(check({ elements: [{ key: 'c1', id: 'c1', type: 'class', name: 'Customer' }], relationships: [{ id: 'r1', type: 'association', from: 'c1', to: 'o1', label: 'places' }] }).problems).toEqual([])
  })

  it('names the reference in the message', () => {
    expect(messages({ relationships: [{ type: 'association', from: 'c1', to: 'nobody' }] })).toMatch(/nobody/)
  })
})


/* =========================
   Relationships
   ========================= */

describe('checkTemplate, relationships', () => {
  it('refuses a line the rules do not allow, with the reason the diagram gives', () => {
    const r = check({ relationships: [{ type: 'uses', from: 'w2', to: 'w1' }] })
    expect(r.problems).toHaveLength(1)
    expect(r.problems[0].path).toBe('relationships[0]')
    expect(r.problems[0].message).toMatch(/datastore cannot use anything/i)
  })

  it('refuses a kind of line that is not allowed between these two, although another is', () => {
    expect(paths({ relationships: [{ type: 'uses', from: 'c1', to: 'o1' }] })).toEqual(['relationships[0].type'])
    expect(paths({ relationships: [{ type: 'generalisation', from: 'w1', to: 'w2' }] })).toEqual(['relationships[0].type'])
  })

  it('refuses a line to itself for anything but a class', () => {
    expect(paths({ relationships: [{ type: 'uses', from: 'w1', to: 'w1' }] })).toEqual(['relationships[0]'])
    expect(check({ relationships: [{ type: 'association', from: 'c1', to: 'c1' }] }).problems).toEqual([])
  })

  it('refuses a change of the kind or the ends of a line that is there, which are not changed by a template', () => {
    expect(paths({ relationships: [{ id: 'r1', type: 'aggregation', from: 'c1', to: 'o1' }] })).toEqual(['relationships[0].type'])
    expect(paths({ relationships: [{ id: 'r1', type: 'association', from: 'o1', to: 'c1' }] })).toEqual(['relationships[0].from', 'relationships[0].to'])
    expect(paths({ relationships: [{ id: 'r1', type: 'association', from: 'c1', to: 'w1' }] })).toEqual(['relationships[0].to'])
  })

  it('allows the text of a line that is there to change', () => {
    expect(check({ relationships: [{ id: 'r1', type: 'association', from: 'c1', to: 'o1', label: 'buys', fromMultiplicity: '1' }] }).problems).toEqual([])
  })

  it('warns about a new line that is the same as one that is there', () => {
    const r = check({ relationships: [{ type: 'association', from: 'c1', to: 'o1' }] })
    expect(r.problems).toEqual([])
    expect(r.warnings.map((w) => w.path)).toEqual(['relationships[0]'])
  })
})


/* =========================
   Diagrams
   ========================= */

describe('checkTemplate, diagrams', () => {
  it('refuses an element on a kind of diagram it cannot be on', () => {
    expect(paths({ diagrams: [{ type: 'class', name: 'X', elements: ['w1'] }] })).toEqual(['diagrams[0].elements[0]'])
    expect(paths({ diagrams: [{ type: 'architecture', name: 'X', elements: ['c1'] }] })).toEqual(['diagrams[0].elements[0]'])
    expect(paths({ diagrams: [{ type: 'sequence', name: 'X', lifelines: ['w1'] }] })).toEqual(['diagrams[0].lifelines[0]'])
  })

  it('refuses an element listed twice on one diagram', () => {
    expect(paths({ diagrams: [{ type: 'class', name: 'X', elements: ['c1', 'c1'] }] })).toEqual(['diagrams[0].elements[1]'])
  })

  it('allows elements to be added to a diagram that is there, and the ones on it to be named again', () => {
    expect(check({ diagrams: [{ id: 'd1', type: 'class', name: 'Orders', elements: ['c1', 'o1'] }] }).problems).toEqual([])
    expect(check({ elements: [{ key: 'x', type: 'class', name: 'X' }], diagrams: [{ id: 'd1', type: 'class', name: 'Renamed', elements: ['x'] }] }).problems).toEqual([])
  })
})


/* =========================
   Sequence messages
   ========================= */

describe('checkTemplate, sequence messages', () => {
  const buy = (messages: unknown[], lifelines: string[] = ['c1', 'o1']) => ({ diagrams: [{ id: 'd3', type: 'sequence', name: 'Buy', lifelines, messages }] })
  const m1 = { id: 'm1', from: 'c1', to: 'o1', kind: 'call', text: 'ship' }
  const m2 = { id: 'm2', from: 'o1', to: 'c1', kind: 'return', text: 'done' }

  it('allows the text and the kind of a message that is there to change', () => {
    expect(check(buy([{ ...m1, text: 'ship(to: Address)' }, { ...m2, kind: 'async' }])).problems).toEqual([])
  })

  it('refuses a change of the ends of a message that is there', () => {
    expect(paths(buy([{ ...m1, to: 'c1' }, m2]))).toEqual(['diagrams[0].messages[0].to'])
    expect(paths(buy([{ ...m1, from: 'o1' }, m2]))).toEqual(['diagrams[0].messages[0].from'])
  })

  it('says that a reference is not known, and not that the ends were changed, when an end of a message that is there is a key of an element that was left out', () => {
    const r = check(buy([{ ...m1, from: 'clerk' }, m2]))
    expect(r.problems.map((p) => p.path)).toEqual(['diagrams[0].messages[0].from'])
    expect(r.problems[0].message).toMatch(/"clerk" is not the key of an element in the template or the id of an element in the project/)
  })

  it('refuses messages that are there in another order', () => {
    expect(paths(buy([m2, m1]))).toEqual(['diagrams[0].messages[1].id'])
  })

  it('allows a message that is not named, which is new, and puts it with the others', () => {
    expect(check(buy([m1, m2, { from: 'c1', to: 'o1', kind: 'call', text: 'refund()' }])).problems).toEqual([])
    expect(check(buy([{ from: 'c1', to: 'o1', kind: 'call', text: 'refund()' }, m1, m2])).problems).toEqual([])
  })

  it('refuses a new message with an end that is not a lifeline of the diagram, or joined to nothing', () => {
    expect(paths(buy([m1, m2, { from: 'c1', to: 'w1', kind: 'call', text: 'x' }]))).toEqual(['diagrams[0].messages[2].to'])
    expect(paths(buy([m1, m2, { from: '', to: 'o1', kind: 'call', text: 'x' }]))).toEqual(['diagrams[0].messages[2].from'])
  })

  it('refuses a call that says nothing', () => {
    expect(paths(buy([m1, m2, { from: 'c1', to: 'o1', kind: 'call', text: '' }]))).toEqual(['diagrams[0].messages[2].text'])
    expect(check(buy([m1, m2, { from: 'o1', to: 'c1', kind: 'return', text: '' }])).problems).toEqual([])
  })

  it('allows a message to a lifelines that is already on the diagram without being listed again', () => {
    expect(check(buy([m1, m2], ['c1'])).problems).toEqual([])
  })
})


/* =========================
   Warnings
   ========================= */

describe('checkTemplate, warnings', () => {
  it('warns when a new element has the name and kind of one that is there, which may be the same one without its id', () => {
    const r = check({ elements: [{ key: 'x', type: 'class', name: ' customer ' }] })
    expect(r.problems).toEqual([])
    expect(r.warnings).toHaveLength(1)
    expect(r.warnings[0].path).toBe('elements[0]')
    expect(r.warnings[0].message).toMatch(/Customer/)
    expect(r.warnings[0].message).toMatch(/id/)
  })

  it('does not warn for the same name on another kind of element, or for an element that has its id', () => {
    expect(check({ elements: [{ key: 'x', type: 'container', name: 'Customer' }] }).warnings).toEqual([])
    expect(check({ elements: [{ id: 'c1', type: 'class', name: 'Customer' }] }).warnings).toEqual([])
  })
})


/* =========================
   Every problem at once
   ========================= */

describe('checkTemplate, all problems', () => {
  it('lists all of them together, so they can be put right in one go', () => {
    const r = check({
      elements: [{ id: 'bad', type: 'class', name: 'A' }],
      relationships: [{ type: 'uses', from: 'w2', to: 'w1' }, { type: 'association', from: 'x', to: 'y' }],
    })
    expect(r.problems.length).toBeGreaterThanOrEqual(4)
  })
})
