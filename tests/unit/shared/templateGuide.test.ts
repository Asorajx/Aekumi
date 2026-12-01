import { describe, expect, it } from 'vitest'
import { EXAMPLE, templateGuide } from '../../../shared/templateGuide'
import { parseTemplate } from '../../../shared/template'
import { checkTemplate } from '../../../shared/templateCheck'
import { RELATIONSHIP_TYPES } from '../../../shared/schema'
import type { Element } from '../../../shared/schema'


/* =========================
   The guide
   ========================= */

describe('the example in the guide', () => {
  // What the example changes and refers to by id, as a project that has it.
  const customer: Element = {
    id: 'a1b2c3d4', type: 'class', name: 'Customer', description: '', parentId: null,
    properties: { attributes: [{ id: 'e5f6a7b8', name: 'email', type: 'string' }], operations: [{ id: 'c9d0e1f2', name: 'placeOrder', params: 'items: Item[]', type: 'Order' }] },
  }
  const order: Element = { id: 'f0e1d2c3', type: 'class', name: 'Order', description: '', parentId: null, properties: { attributes: [], operations: [] } }
  const state = { elements: [customer, order], relationships: [{ id: '0a1b2c3d', type: 'association' as const, from: 'a1b2c3d4', to: 'f0e1d2c3' }], diagrams: [] }

  it('is a template that is read and has no problem, for a project that has what it changes', () => {
    const r = parseTemplate(JSON.stringify(EXAMPLE))
    expect(r.problems).toEqual([])
    expect(checkTemplate(r.template!, state)).toEqual({ problems: [], warnings: [] })
  })

  it('has an id that is not in another project refused, as the guide says', () => {
    const r = parseTemplate(JSON.stringify(EXAMPLE))
    expect(checkTemplate(r.template!, { ...state, elements: [] }).problems.length).toBeGreaterThan(0)
  })
})

describe('templateGuide', () => {
  const guide = templateGuide()

  it('says how to answer, how an id and a key are used, and what is never done', () => {
    expect(guide).toMatch(/Reply with one JSON object/)
    expect(guide).toMatch(/Keep it exactly/)
    expect(guide).toMatch(/never make one up/)
    expect(guide).toMatch(/Only items that already exist have an id. A new item must not have one/)
    expect(guide).toMatch(/ids below are only for illustration/)
    expect(guide).toMatch(/Nothing is deleted/)
    expect(guide).toMatch(/Positions are never given/)
    expect(guide).toMatch(/\* is required/)
  })

  it('names every field a template can have, so no schema is needed to write one', () => {
    for (const field of ['"key"', '"id"', '"description"', '"stereotype"', '"attributes"', '"operations"', '"visibility"', '"technology"', '"fromRole"', '"toMultiplicity"', '"label"', '"notes"', '"lifelines"', '"messages"', '"kind"', '"params"']) expect(guide, field).toContain(field)
    for (const type of ['class', 'container', 'datastore', 'actor', 'use_case', 'system_boundary', 'sequence', 'architecture', 'usecase']) expect(guide, type).toContain(type)
  })

  it('lists the kinds of line the rules allow, with kinds that have the same lines together', () => {
    expect(guide).toMatch(/- class -> class: association, aggregation, composition, generalisation, realisation, dependency/)
    expect(guide).toMatch(/- system, container, component, screen -> system, container, component, external_system, datastore: uses/)
    expect(guide).toMatch(/- component -> class: realised_by/)
    expect(guide).toMatch(/- use_case -> use_case: include, extend, generalisation/)
    for (const type of RELATIONSHIP_TYPES) expect(guide, type).toContain(type)
  })

  it('says what can be on each kind of diagram', () => {
    expect(guide).toMatch(/- sequence: class, actor\n/)
    expect(guide).toMatch(/- class: class \(and notes\)/)
  })

  it('has the example as text that is valid JSON', () => {
    const blocks = guide.match(/^\{[^]*?^\}$/gm) ?? []
    expect(blocks.length).toBe(1)
    expect(JSON.parse(blocks[0] as string)).toEqual(EXAMPLE)
  })

  it('is short enough to read, and has no schema in it', () => {
    expect(guide.length).toBeLessThan(5500)
    expect(guide).not.toContain('$schema')
  })
})
