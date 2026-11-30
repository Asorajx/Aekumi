import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Operation, Snapshot } from '../../../../shared/schema'
import { addDiagram, addMessage, getModel, loadModel, placeElement, reconnectMessage, redo, setMessageKind, setMessageOperation, undo, updateMessage } from '../../../../frontend/core/model'
import { currentToast } from '../../../../frontend/core/toast'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string, operations: Operation[] = []): Element => ({
  id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations },
})
const op = (id: string, name: string, params = '', type = ''): Operation => ({ id, name, params, type })

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [
    cls('page', 'Page'),
    cls('shop', 'Shop', [op('p1', 'pay', 'amount: int', 'bool'), op('p2', 'pay'), op('s1', 'ship', 'to: Address')]),
    cls('other', 'Other', [op('o1', 'pay', 'amount: int', 'bool')]),
  ],
  relationships: [],
  diagrams: [],
  tasks: [],
}

// A toast from one test is gone before the next one starts.
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { aekumi: { write: vi.fn<(ops: Op[]) => Promise<void>>(async () => {}) } })
  loadModel(structuredClone(snapshot))
})

afterEach(() => {
  vi.advanceTimersByTime(6000)
  vi.useRealTimers()
})

const sequence = () => {
  const id = addDiagram('sequence')
  for (const e of ['page', 'shop', 'other']) placeElement(id, e)
  return id
}
const operationsOf = (id: string) => {
  const el = getModel().elements[id]
  return el.type === 'class' ? el.properties.operations : []
}
const messagesOf = (id: string) => getModel().diagrams[id].messages!


/* =========================
   A new call
   ========================= */

describe('a new call', () => {
  it('uses the operation with the same name, parameters and return type', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'pay(amount:int): bool' })
    expect(messagesOf(id)[0].operationId).toBe('p1')
    expect(operationsOf('shop')).toHaveLength(3)
  })

  it('makes an operation of its own when the parameters or the return type differ', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'pay(amount: float): bool' })
    expect(operationsOf('shop')).toHaveLength(4)
    expect(operationsOf('shop')[3]).toMatchObject({ name: 'pay', params: 'amount: float', type: 'bool' })
    expect(messagesOf(id)[0].operationId).toBe(operationsOf('shop')[3].id)
  })

  it('keeps what was typed instead of the parameters of an operation with the same name', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'ship(to: Address, fast: bool)' })
    expect(operationsOf('shop').find((o) => o.params === 'to: Address, fast: bool')).toBeTruthy()
    expect(operationsOf('shop').find((o) => o.id === 's1')!.params).toBe('to: Address')
  })

  it('uses the only operation that has the name, when only the name is typed', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'ship' })
    expect(messagesOf(id)[0].operationId).toBe('s1')
  })

  it('is joined to no operation when the name belongs to several, and makes none', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'pay' })
    expect(messagesOf(id)[0].operationId).toBeUndefined()
    expect(messagesOf(id)[0].text).toBe('pay')
    expect(operationsOf('shop')).toHaveLength(3)
  })

  it('makes an operation when the name is new', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'refund' })
    expect(operationsOf('shop')).toHaveLength(4)
  })
})


/* =========================
   Editing a call that is linked
   ========================= */

describe('editing a linked call', () => {
  const linked = () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'ship(to: Address)' })
    addMessage(id, { from: 'other', to: 'shop', text: 'ship(to: Address)' })
    return id
  }

  it('changes the shared operation, and every call to it follows, as one undo step', () => {
    const id = linked()
    updateMessage(id, messagesOf(id)[0].id, 'ship(to: Address, fast: bool)')
    expect(operationsOf('shop').find((o) => o.id === 's1')).toMatchObject({ params: 'to: Address, fast: bool' })
    expect(messagesOf(id).map((m) => m.operationId)).toEqual(['s1', 's1'])
    undo()
    expect(operationsOf('shop').find((o) => o.id === 's1')!.params).toBe('to: Address')
    expect(messagesOf(id)[0].text).toBe('ship(to: Address)')
    redo()
    expect(operationsOf('shop').find((o) => o.id === 's1')!.params).toBe('to: Address, fast: bool')
  })

  it('tells the user when other calls were changed too', () => {
    const id = linked()
    updateMessage(id, messagesOf(id)[0].id, 'ship(to: Address, fast: bool)')
    expect(currentToast()).toMatch(/operation and all messages that call it/)
  })

  it('does not tell the user when it is the only call', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'ship(to: Address)' })
    updateMessage(id, messagesOf(id)[0].id, 'ship(to: Place)')
    expect(operationsOf('shop').find((o) => o.id === 's1')!.params).toBe('to: Place')
    expect(currentToast()).toBeNull()
  })

  it('keeps the parameters and the return type when only the name is changed', () => {
    const id = linked()
    updateMessage(id, messagesOf(id)[0].id, 'deliver')
    expect(operationsOf('shop').find((o) => o.id === 's1')).toMatchObject({ name: 'deliver', params: 'to: Address' })
  })

  it('joins another operation when the text is exactly its definition, and leaves the first alone', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'pay()' })
    expect(messagesOf(id)[0].operationId).toBe('p2')
    updateMessage(id, messagesOf(id)[0].id, 'pay(amount: int): bool')
    expect(messagesOf(id)[0].operationId).toBe('p1')
    expect(operationsOf('shop').find((o) => o.id === 'p2')).toMatchObject({ name: 'pay', params: '', type: '' })
  })

  it('lets go of the operation when the name alone belongs to several', () => {
    const id = linked()
    updateMessage(id, messagesOf(id)[0].id, 'pay')
    expect(messagesOf(id)[0].operationId).toBeUndefined()
    expect(messagesOf(id)[0].text).toBe('pay')
    expect(operationsOf('shop').find((o) => o.id === 's1')!.name).toBe('ship')
  })
})


/* =========================
   A call that changes kind or receiver
   ========================= */

describe('a call that changes kind or receiver', () => {
  it('keeps the same operation when its kind changes, even after the operation was renamed', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'ship(to: Address)' })
    updateMessage(id, messagesOf(id)[0].id, 'deliver(to: Address)')
    setMessageKind(id, messagesOf(id)[0].id, 'async')
    expect(messagesOf(id)[0].operationId).toBe('s1')
    expect(operationsOf('shop')).toHaveLength(3)
  })

  it('finds the matching definition on the new receiver', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'pay(amount: int): bool' })
    reconnectMessage(id, messagesOf(id)[0].id, 'to', 'other')
    expect(messagesOf(id)[0].operationId).toBe('o1')
    expect(operationsOf('other')).toHaveLength(1)
  })
})


/* =========================
   Choosing the operation of a call
   ========================= */

describe('choosing the operation of a call', () => {
  const unlinked = () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'shop', text: 'pay' })
    return id
  }

  it('joins a call that has none to one of the operations of the class it calls, as one undo step', () => {
    const id = unlinked()
    setMessageOperation(id, messagesOf(id)[0].id, 'p2')
    expect(messagesOf(id)[0].operationId).toBe('p2')
    undo()
    expect(messagesOf(id)[0].operationId).toBeUndefined()
    redo()
    expect(messagesOf(id)[0].operationId).toBe('p2')
  })

  it('can change the operation of a call that is joined to one', () => {
    const id = unlinked()
    setMessageOperation(id, messagesOf(id)[0].id, 'p2')
    setMessageOperation(id, messagesOf(id)[0].id, 'p1')
    expect(messagesOf(id)[0].operationId).toBe('p1')
  })

  it('is refused for an operation of another class, one that is not there, and a return', () => {
    const id = unlinked()
    const message = messagesOf(id)[0].id
    setMessageOperation(id, message, 'o1')
    setMessageOperation(id, message, 'nobody')
    expect(messagesOf(id)[0].operationId).toBeUndefined()
    setMessageKind(id, message, 'return')
    setMessageOperation(id, message, 'p1')
    expect(messagesOf(id)[0].operationId).toBeUndefined()
  })
})
