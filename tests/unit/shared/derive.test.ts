import { describe, expect, it } from 'vitest'
import type { Element, Relationship } from '../../../shared/schema'
import { classNameOf, pendingClasses, suggestClasses } from '../../../shared/derive'


/* =========================
   Fixtures
   ========================= */

const el = (id: string, type: 'actor' | 'use_case' | 'system_boundary', name: string): Element => ({ id, type, name, description: '', parentId: null, properties: {} })
const line = (id: string, type: Relationship['type'], from: string, to: string): Relationship => ({ id, type, from, to }) as Relationship

const customer = el('customer', 'actor', 'Customer')
const admin = el('admin', 'actor', 'Admin')
const order = el('order', 'use_case', 'Place order')
const pay = el('pay', 'use_case', 'Pay')
const manage = el('manage', 'use_case', 'Manage products')
const system = el('system', 'system_boundary', 'Shop')
const elements = Object.fromEntries([customer, admin, order, pay, manage, system].map((e) => [e.id, e]))
const on = ['customer', 'admin', 'order', 'pay', 'manage', 'system']

// The customer places orders, the admin manages products, and placing an order includes paying.
const drawn = [line('a', 'association', 'customer', 'order'), line('b', 'association', 'manage', 'admin'), line('c', 'include', 'order', 'pay')]


/* =========================
   Class names
   ========================= */

describe('classNameOf', () => {
  it('joins the words of a name into one class name and adds the kind', () => {
    expect(classNameOf('Place order', 'control')).toBe('PlaceOrderController')
    expect(classNameOf('Place order', 'boundary')).toBe('PlaceOrderPage')
    expect(classNameOf('  pay-by card ', 'control')).toBe('PayByCardController')
  })

  it('still gives a name when there is nothing to build one from', () => {
    expect(classNameOf('', 'boundary')).toBe('UnnamedPage')
  })
})


/* =========================
   Suggestions
   ========================= */

describe('suggestClasses', () => {
  it('suggests a page for each use case an actor takes part in and a controller for every use case, and none for actors or a system boundary', () => {
    const { classes } = suggestClasses({ elements, relationships: drawn, onDiagram: on })
    expect(classes).toEqual([
      { key: 'order:boundary', name: 'PlaceOrderPage', stereotype: 'boundary', row: 0 },
      { key: 'manage:boundary', name: 'ManageProductsPage', stereotype: 'boundary', row: 2 },
      { key: 'order:control', name: 'PlaceOrderController', stereotype: 'control', row: 0 },
      { key: 'pay:control', name: 'PayController', stereotype: 'control', row: 1 },
      { key: 'manage:control', name: 'ManageProductsController', stereotype: 'control', row: 2 },
    ])
  })

  it('only looks at what is on the diagram', () => {
    const { classes } = suggestClasses({ elements, relationships: drawn, onDiagram: ['customer', 'order'] })
    expect(classes.map((c) => c.key)).toEqual(['order:boundary', 'order:control'])
  })

  it('joins each page to its controller', () => {
    const { lines } = suggestClasses({ elements, relationships: drawn, onDiagram: on })
    expect(lines).toContainEqual({ from: 'order:boundary', to: 'order:control', type: 'association' })
    expect(lines).toContainEqual({ from: 'manage:boundary', to: 'manage:control', type: 'association' })
  })

  it('turns include and extend into a dependency between the controllers, and generalisation of use cases into generalisation', () => {
    const { lines } = suggestClasses({
      elements,
      relationships: [line('a', 'include', 'order', 'pay'), line('b', 'extend', 'pay', 'order'), line('c', 'generalisation', 'manage', 'order')],
      onDiagram: on,
    })
    expect(lines).toEqual([
      { from: 'order:control', to: 'pay:control', type: 'dependency' },
      { from: 'pay:control', to: 'order:control', type: 'dependency' },
      { from: 'manage:control', to: 'order:control', type: 'generalisation' },
    ])
  })

  it('leaves out lines that have an end off the diagram', () => {
    const { lines } = suggestClasses({ elements, relationships: [line('a', 'include', 'order', 'pay')], onDiagram: ['order'] })
    expect(lines).toEqual([])
  })
})

describe('pendingClasses', () => {
  const classes = [
    { key: 'order:boundary', name: 'PlaceOrderPage', stereotype: 'boundary' as const, row: 0 },
    { key: 'order:control', name: 'PlaceOrderController', stereotype: 'control' as const, row: 0 },
    { key: 'pay:control', name: 'PayController', stereotype: 'control' as const, row: 1 },
  ]

  it('leaves out the suggestions that were accepted or dismissed', () => {
    expect(pendingClasses(classes, new Set(['order:boundary']), ['pay:control']).map((c) => c.key)).toEqual(['order:control'])
  })

  it('keeps them all when nothing was accepted or dismissed', () => {
    expect(pendingClasses(classes, new Set(), [])).toHaveLength(3)
  })
})
