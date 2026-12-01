import { describe, expect, it } from 'vitest'
import { MAX_TEXT, parseTemplate, toTemplate } from '../../../shared/template'
import type { TemplateSource } from '../../../shared/template'
import type { Diagram, Element, Relationship } from '../../../shared/schema'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string, extra: Partial<Extract<Element, { type: 'class' }>['properties']> = {}): Element => ({
  id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [], ...extra },
})
const note = (id: string, text: string, style: 'note' | 'text' = 'note'): Element => ({ id, type: 'note', name: '', description: '', parentId: null, properties: { text, style } })

const customer = cls('c1', 'Customer', {
  stereotype: 'entity',
  attributes: [{ id: 'at1', name: 'email', type: 'string', visibility: 'private' }],
  operations: [{ id: 'op1', name: 'placeOrder', params: 'items: Item[]', type: 'Order', visibility: 'public' }],
})
const order = cls('o1', 'Order')
const web: Element = { id: 'w1', type: 'container', name: 'Web app', description: 'The shop', parentId: null, properties: { technology: 'React' } }
const clerk: Element = { id: 'k1', type: 'actor', name: 'Clerk', description: '', parentId: null, properties: {} }

const relationships: Relationship[] = [
  { id: 'r1', type: 'association', from: 'c1', to: 'o1', label: 'places', fromMultiplicity: '1', toMultiplicity: '0..*' },
  { id: 'r2', type: 'uses', from: 'w1', to: 'w1' },
]

const diagrams: Diagram[] = [
  { id: 'd1', type: 'class', name: 'Orders', nodes: [{ elementId: 'o1', x: 0, y: 0 }, { elementId: 'n1', x: 0, y: 0 }, { elementId: 'c1', x: 0, y: 0 }] },
  { id: 'd2', type: 'architecture', name: 'Shop', nodes: [{ elementId: 'w1', x: 0, y: 0 }] },
  {
    id: 'd3', type: 'sequence', name: 'Buy',
    nodes: [{ elementId: 'o1', x: 300, y: 20 }, { elementId: 'c1', x: 60, y: 20 }],
    messages: [
      { id: 'm1', from: 'c1', to: 'o1', kind: 'call', text: 'ship' },
      { id: 'm2', from: 'o1', to: 'c1', kind: 'return', text: 'done' },
    ],
  },
]

const source: TemplateSource = {
  elements: [customer, order, web, clerk, note('n1', 'Remember this', 'text'), cls('o2', 'Order')],
  relationships,
  diagrams,
}
// The order has an operation that the call on d3 is made to, so the message shows its full signature.
const withOperation: TemplateSource = {
  ...source,
  elements: source.elements.map((e) => (e.id === 'o1' && e.type === 'class' ? { ...e, properties: { ...e.properties, operations: [{ id: 'ship1', name: 'ship', params: 'to: Address', type: 'bool' }] } } : e)),
  diagrams: diagrams.map((d) => (d.id === 'd3' ? { ...d, messages: [{ ...d.messages![0], operationId: 'ship1' }, d.messages![1]] } : d)),
}


/* =========================
   The model as a template
   ========================= */

describe('toTemplate, for the whole project', () => {
  const t = toTemplate(source, { kind: 'project' })

  it('says what it is and which version', () => {
    expect([t.format, t.version]).toEqual(['aekumi-template', 1])
  })

  it('has every element but the notes, each with its id and a key that is easy to read', () => {
    expect(t.elements.map((e) => [e.id, e.key])).toEqual([['c1', 'customer'], ['o1', 'order'], ['w1', 'web_app'], ['k1', 'clerk'], ['o2', 'order_2']])
  })

  it('keeps every property of a class, with the ids of its attributes and operations', () => {
    expect(t.elements[0]).toEqual({
      key: 'customer', id: 'c1', type: 'class', name: 'Customer',
      properties: {
        stereotype: 'entity',
        attributes: [{ id: 'at1', name: 'email', type: 'string', visibility: 'private' }],
        operations: [{ id: 'op1', name: 'placeOrder', params: 'items: Item[]', type: 'Order', visibility: 'public' }],
      },
    })
  })

  it('keeps the technology of a building block and its description, and leaves out what is empty', () => {
    expect(t.elements[2]).toEqual({ key: 'web_app', id: 'w1', type: 'container', name: 'Web app', description: 'The shop', properties: { technology: 'React' } })
    expect(t.elements[3]).toEqual({ key: 'clerk', id: 'k1', type: 'actor', name: 'Clerk' })
  })

  it('has every relationship with its text, its ends by key and its id', () => {
    expect(t.relationships).toEqual([
      { id: 'r1', type: 'association', from: 'customer', to: 'order', label: 'places', fromMultiplicity: '1', toMultiplicity: '0..*' },
      { id: 'r2', type: 'uses', from: 'web_app', to: 'web_app' },
    ])
  })

  it('has every diagram with the elements on it by key, the notes on it apart from them, and for a sequence diagram the lifelines left to right', () => {
    expect(t.diagrams[0]).toEqual({ id: 'd1', type: 'class', name: 'Orders', elements: ['order', 'customer'], notes: [{ id: 'n1', text: 'Remember this', style: 'text' }] })
    expect(t.diagrams[1]).toEqual({ id: 'd2', type: 'architecture', name: 'Shop', elements: ['web_app'], notes: [] })
    expect(t.diagrams[2]).toMatchObject({ id: 'd3', type: 'sequence', name: 'Buy', lifelines: ['customer', 'order'] })
  })

  it('shows a message as it is written on the diagram, which for a call to an operation is the operation', () => {
    expect(toTemplate(source, { kind: 'project' }).diagrams[2]).toMatchObject({ messages: [{ id: 'm1', from: 'customer', to: 'order', kind: 'call', text: 'ship' }, { id: 'm2', from: 'order', to: 'customer', kind: 'return', text: 'done' }] })
    expect(toTemplate(withOperation, { kind: 'project' }).diagrams[2]).toMatchObject({ messages: [{ id: 'm1', text: 'ship(to: Address): bool' }, { id: 'm2' }] })
  })

  it('gives each element its own key, even when two have the same name, and never a key that is the id of another', () => {
    const odd: TemplateSource = { elements: [cls('a', 'Item'), cls('b', 'Item'), cls('item_2', 'Other')], relationships: [], diagrams: [] }
    const keys = toTemplate(odd, { kind: 'project' }).elements.map((e) => e.key)
    expect(new Set(keys).size).toBe(3)
    expect(keys).not.toContain('item_2')
  })

  it('has a key even for a name with nothing to make a key of', () => {
    const t2 = toTemplate({ elements: [cls('a', '!!!')], relationships: [], diagrams: [] }, { kind: 'project' })
    expect(t2.elements[0].key).toBe('item')
  })
})

describe('toTemplate, for one diagram or one element', () => {
  it('has a diagram with the elements on it, the lines between them, and nothing else', () => {
    const t = toTemplate(source, { kind: 'diagram', id: 'd1' })
    expect(t.elements.map((e) => e.id)).toEqual(['o1', 'c1'])
    expect(t.relationships.map((r) => r.id)).toEqual(['r1'])
    expect(t.diagrams.map((d) => d.id)).toEqual(['d1'])
  })

  it('has a sequence diagram with its lifelines and messages', () => {
    const t = toTemplate(source, { kind: 'diagram', id: 'd3' })
    expect(t.elements.map((e) => e.id)).toEqual(['c1', 'o1'])
    expect(t.diagrams[0]).toMatchObject({ type: 'sequence', lifelines: ['customer', 'order'] })
  })

  it('has an element with the lines that touch it, and the element at the other end of each by its id', () => {
    const t = toTemplate(source, { kind: 'element', id: 'c1' })
    expect(t.elements.map((e) => e.id)).toEqual(['c1'])
    expect(t.relationships).toEqual([{ id: 'r1', type: 'association', from: 'customer', to: 'o1', label: 'places', fromMultiplicity: '1', toMultiplicity: '0..*' }])
    expect(t.diagrams).toEqual([])
  })

  it('is empty for a diagram or an element that is not there', () => {
    expect(toTemplate(source, { kind: 'diagram', id: 'nope' })).toMatchObject({ elements: [], relationships: [], diagrams: [] })
    expect(toTemplate(source, { kind: 'element', id: 'nope' })).toMatchObject({ elements: [], relationships: [], diagrams: [] })
  })
})


/* =========================
   Reading a template
   ========================= */

const ok = (text: string) => {
  const r = parseTemplate(text)
  expect(r.problems).toEqual([])
  return r.template!
}

describe('parseTemplate', () => {
  it('reads back what toTemplate wrote, for the project and for each part of it', () => {
    for (const scope of [{ kind: 'project' }, { kind: 'diagram', id: 'd3' }, { kind: 'diagram', id: 'd1' }, { kind: 'element', id: 'c1' }] as const) {
      const written = toTemplate(withOperation, scope)
      // A kind of element with no properties is read as having an empty set of them.
      const filled = { ...written, elements: written.elements.map((e) => ({ properties: {}, ...e })) }
      expect(ok(JSON.stringify(written, null, 2))).toEqual(filled)
    }
  })

  it('fills in lists that were left out, and leaves a field that was left out as it is, so it is not taken for an empty one', () => {
    const t = ok(JSON.stringify({
      format: 'aekumi-template', version: 1,
      elements: [{ key: 'a', type: 'class', name: 'A' }, { key: 'b', type: 'container', name: 'B' }, { key: 'u', type: 'actor', name: 'U' }],
      diagrams: [{ type: 'class', name: 'D', elements: ['a'] }, { type: 'sequence', name: 'S' }],
    }))
    expect(t.relationships).toEqual([])
    expect(t.elements[0]).toMatchObject({ properties: { attributes: [], operations: [] } })
    expect(t.elements[0].description).toBeUndefined()
    expect(t.elements[1].properties).toEqual({})
    expect(t.diagrams[0]).toMatchObject({ notes: [] })
    expect(t.diagrams[1]).toMatchObject({ lifelines: [], messages: [] })
  })

  it('takes the text out of a code block, as an answer in a chat has it', () => {
    const body = JSON.stringify({ format: 'aekumi-template', version: 1 })
    expect(parseTemplate('```json\n' + body + '\n```').problems).toEqual([])
    expect(parseTemplate('Here you go:\n```\n' + body + '\n```\nAnything else?').problems).toEqual([])
  })

  it('says where the JSON is broken', () => {
    const r = parseTemplate('{ "format": "aekumi-template", ')
    expect(r.template).toBeNull()
    expect(r.problems).toHaveLength(1)
    expect(r.problems[0].message).toMatch(/not valid JSON/i)
  })

  it('refuses text that is not a template, a template of another kind, and a newer version, each in its own words', () => {
    expect(parseTemplate('[]').problems[0].message).toMatch(/aekumi-template/)
    expect(parseTemplate('{"format":"something-else","version":1}').problems[0].message).toMatch(/aekumi-template/)
    expect(parseTemplate('{"format":"aekumi-template","version":2}').problems[0].message).toMatch(/newer/i)
    expect(parseTemplate('{"format":"aekumi-template"}').problems[0].message).toMatch(/version/i)
  })

  it('refuses a field it does not know, so a misspelling is not ignored, and says where it is', () => {
    const r = parseTemplate(JSON.stringify({ format: 'aekumi-template', version: 1, elements: [{ type: 'class', name: 'A', colour: 'red' }] }))
    expect(r.template).toBeNull()
    expect(r.problems[0].path).toBe('elements[0]')
    expect(r.problems[0].message).toMatch(/colour/)
  })

  it('refuses a wrong kind of element, relationship or diagram, and an empty name, with the place of each', () => {
    const r = parseTemplate(JSON.stringify({
      format: 'aekumi-template', version: 1,
      elements: [{ type: 'house', name: 'A' }, { type: 'class', name: '' }],
      relationships: [{ type: 'likes', from: 'a', to: 'b' }],
      diagrams: [{ type: 'mind-map', name: 'D' }],
    }))
    expect(r.template).toBeNull()
    const paths = r.problems.map((p) => p.path)
    expect(paths).toEqual(expect.arrayContaining(['elements[0].type', 'elements[1].name', 'relationships[0].type', 'diagrams[0].type']))
  })

  it('refuses members of the wrong shape, and a visibility that does not exist', () => {
    const r = parseTemplate(JSON.stringify({
      format: 'aekumi-template', version: 1,
      elements: [{ type: 'class', name: 'A', properties: { attributes: [{ name: 'x', type: 'int', visibility: 'secret' }, { type: 'int' }], operations: [{ name: 'f' }] } }],
    }))
    expect(r.problems.map((p) => p.path)).toEqual(expect.arrayContaining(['elements[0].properties.attributes[0].visibility', 'elements[0].properties.attributes[1].name', 'elements[0].properties.operations[0].params']))
  })

  it('refuses properties that do not belong to the kind of element', () => {
    const r = parseTemplate(JSON.stringify({ format: 'aekumi-template', version: 1, elements: [{ type: 'container', name: 'A', properties: { attributes: [] } }] }))
    expect(r.template).toBeNull()
  })

  it('refuses text that is too long, and lists that are too long', () => {
    expect(parseTemplate('x'.repeat(MAX_TEXT + 1)).problems[0].message).toMatch(/too long|too large|larger/i)
    const many = Array.from({ length: 2001 }, (_, i) => ({ type: 'class', name: `C${i}` }))
    expect(parseTemplate(JSON.stringify({ format: 'aekumi-template', version: 1, elements: many })).template).toBeNull()
  })

  it('lists every problem, not only the first', () => {
    const r = parseTemplate(JSON.stringify({ format: 'aekumi-template', version: 1, elements: [{ type: 'class' }, { type: 'class' }, { name: 'x' }] }))
    expect(r.problems.length).toBeGreaterThanOrEqual(3)
  })

  it('is not fooled by names such as __proto__ in what it reads', () => {
    const r = parseTemplate('{"format":"aekumi-template","version":1,"elements":[{"key":"__proto__","type":"class","name":"A"}]}')
    expect(r.problems).toEqual([])
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(r.template!.elements[0].key).toBe('__proto__')
  })

  it('allows a message end that is joined to nothing, as it can be on a diagram', () => {
    const t = ok(JSON.stringify({ format: 'aekumi-template', version: 1, diagrams: [{ type: 'sequence', name: 'S', messages: [{ from: '', to: 'a', kind: 'call', text: 'x' }] }] }))
    expect(t.diagrams[0]).toMatchObject({ messages: [{ from: '' }] })
  })
})
