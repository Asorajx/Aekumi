import { describe, expect, it } from 'vitest'
import type { Element, Relationship } from '../../../shared/schema'
import { methodNameOf, planSequence } from '../../../shared/deriveSequence'


/* =========================
   Fixtures
   ========================= */

const el = (id: string, type: 'actor' | 'use_case', name: string): Element => ({ id, type, name, description: '', parentId: null, properties: {} })
const line = (id: string, type: Relationship['type'], from: string, to: string): Relationship => ({ id, type, from, to }) as Relationship

const customer = el('customer', 'actor', 'Customer')
const order = el('order', 'use_case', 'Place order')
const pay = el('pay', 'use_case', 'Pay')
const elements = Object.fromEntries([customer, order, pay].map((e) => [e.id, e]))


/* =========================
   Method names
   ========================= */

describe('methodNameOf', () => {
  it('is the words of the name, the first small and the rest starting with a capital', () => {
    expect(methodNameOf('Place order')).toBe('placeOrder')
    expect(methodNameOf('Grade a trade-in')).toBe('gradeATradeIn')
  })

  it('has a name to use when the name has no words', () => {
    expect(methodNameOf('  ')).toBe('run')
  })
})


/* =========================
   Plan
   ========================= */

describe('planSequence', () => {
  it('has the actor, the page and the controller across, and the call goes down and the answer comes back', () => {
    const plan = planSequence({ elements, relationships: [line('a', 'association', 'customer', 'order')] }, 'order')!
    expect(plan.lifelines).toEqual([
      { key: 'customer', kind: 'actor', name: 'Customer', elementId: 'customer' },
      { key: 'order:boundary', kind: 'boundary', name: 'PlaceOrderPage' },
      { key: 'order:control', kind: 'control', name: 'PlaceOrderController' },
    ])
    expect(plan.messages.map((m) => [m.from, m.to, m.kind, m.text])).toEqual([
      ['customer', 'order:boundary', 'call', 'placeOrder'],
      ['order:boundary', 'order:control', 'call', 'placeOrder'],
      ['order:control', 'order:boundary', 'return', ''],
      ['order:boundary', 'customer', 'return', ''],
    ])
  })

  it('finds the actor whichever way the association was drawn', () => {
    const plan = planSequence({ elements, relationships: [line('a', 'association', 'order', 'customer')] }, 'order')!
    expect(plan.lifelines[0]).toMatchObject({ key: 'customer' })
  })

  it('has the controller call the controller of a use case that is included, and the answer come back', () => {
    const plan = planSequence({ elements, relationships: [line('a', 'association', 'customer', 'order'), line('b', 'include', 'order', 'pay')] }, 'order')!
    expect(plan.lifelines.map((l) => l.key)).toEqual(['customer', 'order:boundary', 'order:control', 'pay:control'])
    expect(plan.messages.map((m) => [m.from, m.to, m.kind, m.text]).slice(2, 4)).toEqual([
      ['order:control', 'pay:control', 'call', 'pay'],
      ['pay:control', 'order:control', 'return', ''],
    ])
  })

  it('has only the controller, and no messages, when no actor takes part', () => {
    const plan = planSequence({ elements, relationships: [] }, 'order')!
    expect(plan.lifelines.map((l) => l.key)).toEqual(['order:control'])
    expect(plan.messages).toEqual([])
  })

  it('is nothing for anything that is not a use case', () => {
    expect(planSequence({ elements, relationships: [] }, 'customer')).toBeNull()
  })
})
