import { labelOf, TOP, ROW } from '../../../../frontend/modeling/sequence'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Operation, Snapshot } from '../../../../shared/schema'
import { addBar, addDiagram, deleteElement, deleteSequenceItems, updateMember, nudgeSequence, addMessage, deleteBar, deleteMessage, getModel, loadModel, moveMessage, placeElement, removeFromDiagram, resizeLifeline, setMessageKind, undo, updateBar, updateMessage, removeMember, setCompartment, addMember } from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string, operations: Operation[] = []): Element => ({
  id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations },
})
const staff: Element = { id: 'staff', type: 'actor', name: 'Grading Staff', description: '', parentId: null, properties: {} }
const useCase: Element = { id: 'uc', type: 'use_case', name: 'Grade', description: '', parentId: null, properties: {} }

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [cls('page', 'GradePage'), cls('ctrl', 'GradeController', [{ id: 'op1', name: 'finish', params: '', type: 'double' }]), staff, useCase],
  relationships: [],
  diagrams: [],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

// A sequence diagram with the grading staff, the page and the controller across the top.
const sequence = () => {
  const id = addDiagram('sequence')
  placeElement(id, 'staff', { x: 60, y: 20 })
  placeElement(id, 'page', { x: 260, y: 20 })
  placeElement(id, 'ctrl', { x: 460, y: 20 })
  return id
}
const operationsOf = (id: string) => {
  const el = getModel().elements[id]
  return el.type === 'class' ? el.properties.operations : []
}


/* =========================
   Sequence diagrams
   ========================= */

describe('sequence diagrams', () => {
  it('addDiagram makes a sequence diagram with no messages', () => {
    const id = addDiagram('sequence')
    expect(getModel().diagrams[id]).toMatchObject({ type: 'sequence', name: 'Sequence 1' })
    expect(getModel().diagrams[id].messages ?? []).toEqual([])
  })

  it('classes and actors can be on it, and nothing else', () => {
    const id = addDiagram('sequence')
    placeElement(id, 'page')
    placeElement(id, 'staff')
    placeElement(id, 'uc')
    expect(getModel().diagrams[id].nodes.map((n) => n.elementId)).toEqual(['page', 'staff'])
  })

  it('a call to a class makes the operation on that class when it does not have it, in one undo step', () => {
    const id = sequence()
    const message = addMessage(id, { from: 'page', to: 'ctrl', text: 'gradeItem(barcode, grade): double' })
    const [saved] = getModel().diagrams[id].messages!
    expect(saved).toMatchObject({ id: message, kind: 'call', from: 'page', to: 'ctrl' })
    const made = operationsOf('ctrl').find((o) => o.name === 'gradeItem')
    expect(made).toMatchObject({ params: 'barcode, grade', type: 'double' })
    expect(saved.operationId).toBe(made!.id)

    undo()
    expect(getModel().diagrams[id].messages ?? []).toEqual([])
    expect(operationsOf('ctrl').map((o) => o.name)).toEqual(['finish'])
  })

  it('a call to an operation the class already has uses that one', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'ctrl', text: 'finish' })
    expect(operationsOf('ctrl')).toHaveLength(1)
    expect(getModel().diagrams[id].messages![0].operationId).toBe('op1')
  })

  it('a call to an actor, and a return, are only text and make no operation', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'staff', text: 'show total' })
    addMessage(id, { from: 'ctrl', to: 'page', kind: 'return', text: 'total' })
    expect(operationsOf('ctrl')).toHaveLength(1)
    expect(operationsOf('page')).toHaveLength(0)
    expect(getModel().diagrams[id].messages!.map((m) => m.operationId)).toEqual([undefined, undefined])
  })

  it('a message goes where it is asked to', () => {
    const id = sequence()
    const first = addMessage(id, { from: 'staff', to: 'page', text: 'open' })
    const last = addMessage(id, { from: 'page', to: 'ctrl', text: 'finish' })
    const middle = addMessage(id, { from: 'ctrl', to: 'page', kind: 'return', text: 'total' }, 1)
    expect(getModel().diagrams[id].messages!.map((m) => m.id)).toEqual([first, middle, last])
  })

  it('changing the text of a call changes the operation, and the other calls to it follow', () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'ctrl', text: 'finish' })
    addMessage(id, { from: 'staff', to: 'ctrl', text: 'finish' })
    updateMessage(id, getModel().diagrams[id].messages![0].id, 'finishGrading(): double')
    expect(operationsOf('ctrl')).toEqual([{ id: 'op1', name: 'finishGrading', params: '', type: 'double', visibility: undefined }])
    expect(getModel().diagrams[id].messages!.map((m) => m.operationId)).toEqual(['op1', 'op1'])
  })

  it('changing the text of a return only changes the text', () => {
    const id = sequence()
    const message = addMessage(id, { from: 'ctrl', to: 'page', kind: 'return', text: 'total' })
    updateMessage(id, message, 'value')
    expect(getModel().diagrams[id].messages![0].text).toBe('value')
  })

  it('a message keeps the height it was put at, and can be moved to another', () => {
    const id = sequence()
    const message = addMessage(id, { from: 'page', to: 'ctrl', text: 'finish', y: 300 })
    expect(getModel().diagrams[id].messages![0].y).toBe(300)
    moveMessage(id, message, 420)
    expect(getModel().diagrams[id].messages![0].y).toBe(420)
    undo()
    expect(getModel().diagrams[id].messages![0].y).toBe(300)
  })

  it('deleting a message takes it away, and undo brings it back', () => {
    const id = sequence()
    const message = addMessage(id, { from: 'page', to: 'ctrl', text: 'finish' })
    deleteMessage(id, message)
    expect(getModel().diagrams[id].messages ?? []).toEqual([])
    undo()
    expect(getModel().diagrams[id].messages).toHaveLength(1)
  })

  it('taking a lifeline off the diagram leaves its messages where they were, joined to nothing', () => {
    const id = sequence()
    addMessage(id, { from: 'staff', to: 'page', text: 'open' })
    addMessage(id, { from: 'page', to: 'ctrl', text: 'finish' })
    removeFromDiagram(id, 'page')
    const [open, finish] = getModel().diagrams[id].messages!
    expect(open).toMatchObject({ from: 'staff', to: '', toX: 340 })
    expect(finish).toMatchObject({ from: '', fromX: 340, to: 'ctrl' })
    undo()
    expect(getModel().diagrams[id].messages![0]).toMatchObject({ from: 'staff', to: 'page' })
  })

  it('a message can end at a place, joined to no lifeline', () => {
    const id = sequence()
    const message = addMessage(id, { from: 'page', to: '', toX: 900, text: '', y: 200 })
    expect(getModel().diagrams[id].messages!.find((m) => m.id === message)).toMatchObject({ to: '', toX: 900 })
  })

  it('a bar is a part of the diagram of its own, which can be added, changed and removed', () => {
    const id = sequence()
    const bar = addBar(id, 'page', 200, 260)
    expect(getModel().diagrams[id].bars).toEqual([{ id: bar, lifeline: 'page', top: 200, bottom: 260 }])
    updateBar(id, bar, { top: 180, bottom: 300, lifeline: 'ctrl' })
    updateBar(id, bar, { width: 33 })
    expect(getModel().diagrams[id].bars![0].width).toBe(30)
    expect(getModel().diagrams[id].bars![0]).toMatchObject({ lifeline: 'ctrl', top: 180, bottom: 300 })
    deleteBar(id, bar)
    expect(getModel().diagrams[id].bars ?? []).toEqual([])
    undo()
    expect(getModel().diagrams[id].bars).toHaveLength(1)
  })

  it('a message never adds a bar', () => {
    const id = sequence()
    addMessage(id, { from: 'staff', to: 'page', text: 'open', y: 200 })
    addMessage(id, { from: 'ctrl', to: 'ctrl', text: 'self', y: 500 })
    expect(getModel().diagrams[id].bars ?? []).toEqual([])
  })

  it('taking a lifeline off the diagram leaves its bars where they were', () => {
    const id = sequence()
    addBar(id, 'page', 200, 260)
    removeFromDiagram(id, 'page')
    expect(getModel().diagrams[id].bars![0]).toMatchObject({ lifeline: '', x: 340, top: 200 })
    undo()
    expect(getModel().diagrams[id].bars![0].lifeline).toBe('page')
  })

  it('a lifeline can be moved across, made wider and made longer, and undone', () => {
    const id = sequence()
    resizeLifeline(id, 'page', { x: 240, width: 220, height: 500 })
    expect(getModel().diagrams[id].nodes.find((n) => n.elementId === 'page')).toMatchObject({ x: 240, width: 220, height: 500 })
    undo()
    expect(getModel().diagrams[id].nodes.find((n) => n.elementId === 'page')!.height).toBeUndefined()
  })

  it('a call can be made a return, which is only text, and a return can be made a call to an operation', () => {
    const id = sequence()
    const message = addMessage(id, { from: 'page', to: 'ctrl', text: 'finish' })
    setMessageKind(id, message, 'return')
    expect(getModel().diagrams[id].messages![0]).toMatchObject({ kind: 'return', text: 'finish' })
    expect(getModel().diagrams[id].messages![0].operationId).toBeUndefined()
    setMessageKind(id, message, 'call')
    expect(getModel().diagrams[id].messages![0].operationId).toBe('op1')
    undo()
    expect(getModel().diagrams[id].messages![0].kind).toBe('return')
  })

  it('taking a message away leaves the others at the height they were drawn at', () => {
    const id = sequence()
    addMessage(id, { from: 'staff', to: 'page', text: 'one' })
    const two = addMessage(id, { from: 'page', to: 'ctrl', text: 'two' })
    const three = addMessage(id, { from: 'ctrl', to: 'page', kind: 'return', text: '' })
    deleteMessage(id, two)
    // It was the third row, two rows from the top.
    expect(getModel().diagrams[id].messages!.find((m) => m.id === three)!.y).toBe(TOP + 2 * ROW)
  })

  it('bars and messages that are picked move together by a step, and keys pressed one after the other are one undo step', () => {
    const id = sequence()
    const bar = addBar(id, 'page', 200, 260)
    const free = addBar(id, 'page', 300, 340)
    updateBar(id, free, { lifeline: '', x: 600 })
    const message = addMessage(id, { from: 'staff', to: 'page', text: 'open', y: 150 })
    nudgeSequence(id, { bars: [bar, free], messages: [message] }, 10, 20)
    nudgeSequence(id, { bars: [bar, free], messages: [message] }, 0, 10)
    const diagram = getModel().diagrams[id]
    expect(diagram.messages![0].y).toBe(180)
    expect(diagram.bars!.find((b) => b.id === bar)).toMatchObject({ top: 230, bottom: 290, lifeline: 'page' })
    expect(diagram.bars!.find((b) => b.id === bar)!.x).toBeUndefined() // A bar on a lifeline stays on it.
    expect(diagram.bars!.find((b) => b.id === free)).toMatchObject({ top: 330, bottom: 370, x: 610 }) // A free bar goes across too.
    undo()
    expect(getModel().diagrams[id].messages![0].y).toBe(150)
    expect(getModel().diagrams[id].bars!.find((b) => b.id === bar)!.top).toBe(200)
  })

  it('several bars and messages can be taken away as one undo step', () => {
    const id = sequence()
    const one = addBar(id, 'page', 200, 260)
    const two = addBar(id, 'ctrl', 200, 260)
    const message = addMessage(id, { from: 'staff', to: 'page', text: 'open', y: 150 })
    deleteSequenceItems(id, { bars: [one, two], messages: [message] })
    expect(getModel().diagrams[id].bars ?? []).toEqual([])
    expect(getModel().diagrams[id].messages ?? []).toEqual([])
    undo()
    expect(getModel().diagrams[id].bars).toHaveLength(2)
    expect(getModel().diagrams[id].messages).toHaveLength(1)
  })
})


/* =========================
   Deleting a lifeline from the model
   ========================= */

describe('deleting a lifeline from the model', () => {
  // Staff calls the page, the page calls the controller (which makes no operation, it already has one), and the controller returns.
  const withMessages = () => {
    loadModel({
      ...structuredClone(snapshot),
      relationships: [{ id: 'r1', type: 'association', from: 'page', to: 'ctrl' }],
      tasks: [{ id: 't1', title: 'Build page', description: '', status: 'backlog', position: 1, elementIds: ['page', 'ctrl'] }],
    })
    const id = sequence()
    addMessage(id, { from: 'staff', to: 'page', kind: 'call', text: 'open()', y: TOP })
    addMessage(id, { from: 'page', to: 'ctrl', kind: 'call', text: 'finish()', y: TOP + ROW })
    addMessage(id, { from: 'ctrl', to: 'page', kind: 'return', text: 'done', y: TOP + 2 * ROW })
    addBar(id, 'page', 100)
    return id
  }

  it('takes the element, its relationships and its place, and leaves the messages joined to nothing at the lifeline it had', () => {
    const id = withMessages()
    const lifelineX = getModel().diagrams[id].nodes.find((n) => n.elementId === 'page')!.x + 80
    deleteElement('page')
    const after = getModel()
    expect(after.elements.page).toBeUndefined()
    expect(after.relationships.r1).toBeUndefined()
    expect(after.diagrams[id].nodes.map((n) => n.elementId)).toEqual(['staff', 'ctrl'])
    expect(after.tasks.t1.elementIds).toEqual(['ctrl'])
    const messages = after.diagrams[id].messages!
    expect(messages).toHaveLength(3) // None is lost.
    expect(messages.map((m) => [m.from, m.to])).toEqual([['staff', ''], ['', 'ctrl'], ['ctrl', '']])
    expect(messages[0].toX).toBe(lifelineX)
    expect(messages[1].fromX).toBe(lifelineX)
    expect(after.diagrams[id].bars![0]).toMatchObject({ lifeline: '', x: lifelineX })
    expect(messages.some((m) => m.from === 'page' || m.to === 'page')).toBe(false) // Nothing points at the element that is gone.
  })

  it('is one undo step that brings everything back as it was', () => {
    withMessages()
    const before = structuredClone(getModel())
    deleteElement('page')
    undo()
    // The boxes come back in a different order in the list, which does not matter, since lifelines are placed by where they are.
    const byId = (m: typeof before) => ({ ...m, diagrams: Object.fromEntries(Object.entries(m.diagrams).map(([k, d]) => [k, { ...d, nodes: [...d.nodes].sort((x, y) => x.elementId.localeCompare(y.elementId)) }])) })
    expect(byId(getModel())).toEqual(byId(before))
  })

  it('writes the same changes to the project file, once', () => {
    withMessages()
    write.mockClear()
    deleteElement('page')
    expect(write).toHaveBeenCalledTimes(1)
    expect(write.mock.calls[0][0].map((op) => op.t)).toEqual(['elementDelete', 'diagram'])
  })
})


/* =========================
   The operation of a call whose receiver is deleted
   ========================= */

describe('a call whose receiving lifeline is deleted from the model', () => {
  const call = (id: string) => getModel().diagrams[id].messages!.find((m) => m.to === 'ctrl' || (m.to === '' && m.kind === 'call' && m.text.startsWith('finish')))!
  const setUp = () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'ctrl', kind: 'call', text: 'finish()', y: TOP })
    return id
  }

  it('forgets the operation, which went with the class, and keeps the arrow and the words', () => {
    const id = setUp()
    const before = getModel().diagrams[id].messages![0]
    expect(before.operationId).toBe('op1')
    const label = labelOf(before, operationsOf('ctrl'))
    deleteElement('ctrl')
    const after = getModel().diagrams[id].messages![0]
    expect(after.operationId).toBeUndefined() // Nothing is left pointing at an operation that is gone.
    expect(after).toMatchObject({ from: 'page', to: '', kind: 'call', id: before.id }) // Still an arrow, free at the end.
    expect(labelOf(after, [])).toBe(label)
    expect(call(id).text).toBe(label)
  })

  it('keeps the words that were showing when the operation had been renamed since the message was written', () => {
    const id = setUp()
    updateMember('ctrl', 'operations', 'op1', { name: 'complete' })
    const label = labelOf(getModel().diagrams[id].messages![0], operationsOf('ctrl'))
    expect(label).toContain('complete')
    deleteElement('ctrl')
    expect(labelOf(getModel().diagrams[id].messages![0], [])).toBe(label)
  })

  it('is one undo step that brings back the operation and the original words', () => {
    const id = setUp()
    const before = structuredClone(getModel().diagrams[id].messages)
    deleteElement('ctrl')
    undo()
    expect(getModel().diagrams[id].messages).toEqual(before)
    expect(getModel().diagrams[id].messages![0].operationId).toBe('op1')
  })

  it('forgets it too when the lifeline was taken off the diagram first and the class is deleted afterwards', () => {
    const id = setUp()
    const label = labelOf(getModel().diagrams[id].messages![0], operationsOf('ctrl'))
    removeFromDiagram(id, 'ctrl')
    deleteElement('ctrl')
    const after = getModel().diagrams[id].messages![0]
    expect(after.operationId).toBeUndefined()
    expect(after.text).toBe(label)
    undo()
    expect(getModel().diagrams[id].messages![0]).toMatchObject({ to: '', operationId: 'op1' }) // Back to a message whose lifeline was only taken off.
  })

  it('keeps the operation when the lifeline is only taken off the diagram, because the class is still there', () => {
    const id = setUp()
    removeFromDiagram(id, 'ctrl')
    expect(getModel().diagrams[id].messages![0]).toMatchObject({ to: '', operationId: 'op1' })
  })

  it('keeps the operation of a call when the sender is deleted, because the receiver is still there', () => {
    const id = setUp()
    deleteElement('page')
    expect(getModel().diagrams[id].messages![0]).toMatchObject({ from: '', to: 'ctrl', operationId: 'op1' })
  })

  it('leaves a return, which has no operation, as it was', () => {
    const id = sequence()
    addMessage(id, { from: 'ctrl', to: 'page', kind: 'return', text: 'done', y: TOP })
    deleteElement('page')
    expect(getModel().diagrams[id].messages![0]).toMatchObject({ kind: 'return', text: 'done', from: 'ctrl', to: '' })
  })
})


/* =========================
   An operation that is deleted
   ========================= */

describe('a call to an operation that is deleted', () => {
  const setUp = () => {
    const id = sequence()
    addMessage(id, { from: 'page', to: 'ctrl', kind: 'call', text: 'finish()', y: TOP })
    addMessage(id, { from: 'staff', to: 'page', kind: 'call', text: 'open()', y: TOP + ROW })
    return id
  }
  const calls = (id: string) => getModel().diagrams[id].messages!

  it('forgets the operation, which is gone, and keeps the arrow and the words', () => {
    const id = setUp()
    const before = calls(id)[0]
    const label = labelOf(before, operationsOf('ctrl'))
    removeMember('ctrl', 'operations', 'op1')
    expect(operationsOf('ctrl')).toEqual([])
    expect(calls(id)[0].operationId).toBeUndefined() // Nothing is left pointing at the operation.
    expect(calls(id)[0]).toMatchObject({ id: before.id, from: 'page', to: 'ctrl', kind: 'call' }) // The arrow stays on its lifelines.
    expect(labelOf(calls(id)[0], operationsOf('ctrl'))).toBe(label)
  })

  it('keeps the words that were showing when the operation had been renamed since the message was written', () => {
    const id = setUp()
    updateMember('ctrl', 'operations', 'op1', { name: 'complete' })
    const label = labelOf(calls(id)[0], operationsOf('ctrl'))
    expect(label).toContain('complete')
    removeMember('ctrl', 'operations', 'op1')
    expect(labelOf(calls(id)[0], operationsOf('ctrl'))).toBe(label)
  })

  it('is one undo step that brings back the operation and the original reference', () => {
    const id = setUp()
    const messages = structuredClone(calls(id))
    removeMember('ctrl', 'operations', 'op1')
    undo()
    expect(calls(id)).toEqual(messages)
    expect(calls(id)[0].operationId).toBe('op1')
    expect(operationsOf('ctrl').map((o) => o.id)).toEqual(['op1'])
  })

  it('does the same when the operations are hidden, which clears them all', () => {
    const id = setUp()
    const label = labelOf(calls(id)[0], operationsOf('ctrl'))
    setCompartment('ctrl', 'operations', false)
    expect(calls(id)[0].operationId).toBeUndefined()
    expect(labelOf(calls(id)[0], [])).toBe(label)
    undo()
    expect(calls(id)[0].operationId).toBe('op1')
  })

  it('leaves the calls to other operations, and the other messages, as they were', () => {
    const id = setUp()
    const other = addMember('ctrl', 'operations', { name: 'cancel', params: '', type: 'void' })
    addMessage(id, { from: 'page', to: 'ctrl', kind: 'call', text: 'cancel()', y: TOP + 2 * ROW })
    removeMember('ctrl', 'operations', 'op1')
    expect(calls(id)[1]).toMatchObject({ from: 'staff', to: 'page', text: 'open()' })
    expect(calls(id)[2].operationId).toBe(other)
  })

  it('is written with the class in one go, and an operation that no call uses writes only the class', () => {
    const id = setUp()
    const extra = addMember('ctrl', 'operations', { name: 'unused', params: '', type: '' })
    write.mockClear()
    removeMember('ctrl', 'operations', extra)
    expect(write.mock.calls[0][0].map((op) => op.t)).toEqual(['element'])
    write.mockClear()
    removeMember('ctrl', 'operations', 'op1')
    expect(write).toHaveBeenCalledTimes(1)
    expect(write.mock.calls[0][0].map((op) => op.t)).toEqual(['element', 'diagram'])
    expect(calls(id)).toHaveLength(2)
  })

  it('does not touch the messages when an attribute is deleted', () => {
    setUp()
    const attribute = addMember('ctrl', 'attributes', { name: 'count', type: 'int' })
    write.mockClear()
    removeMember('ctrl', 'attributes', attribute)
    expect(write.mock.calls[0][0].map((op) => op.t)).toEqual(['element'])
  })
})
