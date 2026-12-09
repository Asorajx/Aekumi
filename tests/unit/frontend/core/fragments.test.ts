import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { drawingOrder, MIN_HEIGHT, MIN_PART, MIN_WIDTH } from '../../../../shared/fragments'
import { addBar, addDiagram, addFragment, addMessage, deleteSequenceItems, getModel, loadModel, nudgeSequence, placeElement, redo, undo, updateFragment } from '../../../../frontend/core/model'
import { settled } from './settled'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string): Element => ({ id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [] } })
const snapshot: Snapshot = { file: 'x.aekumi', untitled: false, elements: [cls('a', 'Page'), cls('b', 'Controller')], relationships: [], diagrams: [], tasks: [] }

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

const sequence = () => {
  const id = addDiagram('sequence')
  placeElement(id, 'a', { x: 60, y: 20 })
  placeElement(id, 'b', { x: 260, y: 20 })
  return id
}
const fragmentsOf = (id: string) => getModel().diagrams[id].fragments ?? []


/* =========================
   Adding, changing and deleting
   ========================= */

describe('adding a fragment', () => {
  it('puts one of each kind on the diagram, which has none to begin with, and undo takes it off', () => {
    const id = sequence()
    expect(getModel().diagrams[id].fragments).toBeUndefined()
    const alt = addFragment(id, 'alt', { x: 300, y: 300 })
    const loop = addFragment(id, 'loop', { x: 300, y: 500 })
    const opt = addFragment(id, 'opt', { x: 300, y: 700 })
    expect(fragmentsOf(id).map((f) => [f.id, f.kind])).toEqual([[alt, 'alt'], [loop, 'loop'], [opt, 'opt']])
    undo()
    expect(fragmentsOf(id).map((f) => f.kind)).toEqual(['alt', 'loop'])
  })

  it('gives an alt its dividing line, inside it', () => {
    const id = sequence()
    addFragment(id, 'alt', { x: 300, y: 300 })
    const alt = fragmentsOf(id)[0]
    expect(alt.elseAt).toBeGreaterThanOrEqual(alt.top + MIN_PART)
    expect(alt.elseAt).toBeLessThanOrEqual(alt.bottom - MIN_PART)
  })

  it('can be made to wrap a box, and goes around it', () => {
    const id = sequence()
    addFragment(id, 'opt', { left: 100, right: 300, top: 200, bottom: 330 })
    expect(fragmentsOf(id)[0]).toMatchObject({ left: 100, right: 300, top: 200, bottom: 330 })
  })

  it('is written to the project file in one go with the rest of the diagram', async () => {
    const id = sequence()
    await settled()
    write.mockClear()
    addFragment(id, 'loop', { x: 300, y: 300 })
    expect(write).toHaveBeenCalledTimes(1)
    expect(write.mock.calls[0][0].map((op) => op.t)).toEqual(['diagram'])
  })

  it('does nothing on a diagram that is not a sequence diagram', () => {
    const id = addDiagram('class')
    write.mockClear()
    expect(addFragment(id, 'opt', { x: 300, y: 300 })).toBe('')
    expect(write).not.toHaveBeenCalled()
  })

  it('keeps the messages and bars of the diagram', () => {
    const id = sequence()
    addMessage(id, { from: 'a', to: 'b', text: 'go()', y: 120 })
    addBar(id, 'b', 140, 200)
    addFragment(id, 'opt', { x: 300, y: 300 })
    expect(getModel().diagrams[id].messages).toHaveLength(1)
    expect(getModel().diagrams[id].bars).toHaveLength(1)
  })
})

describe('changing a fragment', () => {
  const setUp = () => {
    const id = sequence()
    const fragment = addFragment(id, 'alt', { x: 300, y: 300 })
    return { id, fragment }
  }
  const only = (id: string) => fragmentsOf(id)[0]

  it('sets the condition and the text of the dividing line, and typing is one undo step', () => {
    const { id, fragment } = setUp()
    updateFragment(id, fragment, { condition: 'i' }, true)
    updateFragment(id, fragment, { condition: 'in' }, true)
    updateFragment(id, fragment, { condition: 'in stock' }, true)
    updateFragment(id, fragment, { elseCondition: 'sold out' })
    expect(only(id)).toMatchObject({ condition: 'in stock', elseCondition: 'sold out' })
    undo()
    expect(only(id).elseCondition).toBe('else')
    undo()
    expect(only(id).condition).toBe('')
  })

  it('never goes below the least size, and its edges are on the grid', () => {
    const { id, fragment } = setUp()
    updateFragment(id, fragment, { right: only(id).left + 10, bottom: only(id).top + 5 })
    expect(only(id).right - only(id).left).toBe(MIN_WIDTH)
    expect(only(id).bottom - only(id).top).toBe(MIN_HEIGHT)
    updateFragment(id, fragment, { left: 103, top: 207 })
    expect(only(id).left % 10).toBe(0)
    expect(only(id).top % 10).toBe(0)
  })

  it('keeps the dividing line of an alt inside when it is moved or the fragment is made shorter', () => {
    const { id, fragment } = setUp()
    updateFragment(id, fragment, { elseAt: only(id).top - 100 })
    expect(only(id).elseAt).toBe(only(id).top + MIN_PART)
    updateFragment(id, fragment, { elseAt: only(id).bottom + 100 })
    expect(only(id).elseAt).toBe(only(id).bottom - MIN_PART)
    updateFragment(id, fragment, { bottom: only(id).top + MIN_HEIGHT })
    expect(only(id).elseAt!).toBeLessThanOrEqual(only(id).bottom - MIN_PART)
    expect(only(id).elseAt!).toBeGreaterThanOrEqual(only(id).top + MIN_PART)
  })

  it('writes nothing when nothing changes, and ignores a fragment that is not there', () => {
    const { id, fragment } = setUp()
    write.mockClear()
    updateFragment(id, fragment, { condition: '' })
    updateFragment(id, 'nowhere', { condition: 'x' })
    expect(write).not.toHaveBeenCalled()
  })

  it('leaves the messages and bars where they are when it is moved or resized', () => {
    const { id, fragment } = setUp()
    addMessage(id, { from: 'a', to: 'b', text: 'go()', y: 300 })
    addBar(id, 'b', 280, 340)
    const before = structuredClone({ messages: getModel().diagrams[id].messages, bars: getModel().diagrams[id].bars })
    updateFragment(id, fragment, { left: only(id).left + 50, top: only(id).top + 50 })
    updateFragment(id, fragment, { right: only(id).right + 50, bottom: only(id).bottom + 50 })
    expect({ messages: getModel().diagrams[id].messages, bars: getModel().diagrams[id].bars }).toEqual(before)
  })
})

describe('deleting a fragment', () => {
  it('takes only the fragment, and leaves the messages and bars inside it, and undo brings it back', () => {
    const id = sequence()
    const fragment = addFragment(id, 'loop', { x: 300, y: 300 })
    const message = addMessage(id, { from: 'a', to: 'b', text: 'go()', y: 300 })
    const bar = addBar(id, 'b', 280, 340)
    const before = structuredClone(getModel().diagrams[id])
    deleteSequenceItems(id, { bars: [], messages: [], fragments: [fragment] })
    expect(fragmentsOf(id)).toEqual([])
    expect(getModel().diagrams[id].messages!.map((m) => m.id)).toEqual([message])
    expect(getModel().diagrams[id].bars!.map((b) => b.id)).toEqual([bar])
    undo()
    expect(getModel().diagrams[id]).toEqual(before)
    redo()
    expect(fragmentsOf(id)).toEqual([])
  })

  it('takes several things in one undo step', () => {
    const id = sequence()
    const a = addFragment(id, 'opt', { x: 300, y: 300 })
    const b = addFragment(id, 'loop', { x: 300, y: 600 })
    const message = addMessage(id, { from: 'a', to: 'b', text: 'go()', y: 300 })
    deleteSequenceItems(id, { bars: [], messages: [message], fragments: [a, b] })
    expect(fragmentsOf(id)).toEqual([])
    undo()
    expect(fragmentsOf(id)).toHaveLength(2)
    expect(getModel().diagrams[id].messages).toHaveLength(1)
  })
})

describe('moving picked things together', () => {
  it('moves the picked fragments with the messages and bars, and the dividing line of an alt goes with them', () => {
    const id = sequence()
    const fragment = addFragment(id, 'alt', { x: 300, y: 300 })
    const message = addMessage(id, { from: 'a', to: 'b', text: 'go()', y: 300 })
    const before = fragmentsOf(id)[0]
    nudgeSequence(id, { bars: [], messages: [message], fragments: [fragment] }, 0, 50)
    const after = fragmentsOf(id)[0]
    expect(after).toMatchObject({ left: before.left, right: before.right, top: before.top + 50, bottom: before.bottom + 50, elseAt: before.elseAt! + 50 })
    expect(getModel().diagrams[id].messages![0].y).toBe(350)
    undo()
    expect(fragmentsOf(id)[0]).toEqual(before)
  })

  it('moves a fragment across too, as the arrow keys do', () => {
    const id = sequence()
    const fragment = addFragment(id, 'opt', { x: 300, y: 300 })
    const before = fragmentsOf(id)[0]
    nudgeSequence(id, { bars: [], messages: [], fragments: [fragment] }, 20, 10)
    expect(fragmentsOf(id)[0]).toMatchObject({ left: before.left + 20, right: before.right + 20, top: before.top + 10 })
  })

  it('leaves a fragment that is not picked where it is', () => {
    const id = sequence()
    addFragment(id, 'opt', { x: 300, y: 300 })
    const other = addFragment(id, 'loop', { x: 300, y: 700 })
    const before = fragmentsOf(id)
    nudgeSequence(id, { bars: [], messages: [], fragments: [other] }, 0, 50)
    expect(fragmentsOf(id)[0]).toEqual(before[0])
  })
})


/* =========================
   The order fragments are drawn in
   ========================= */

describe('the order fragments are drawn in', () => {
  const frag = (id: string, left: number, right: number, top: number, bottom: number) => ({ id, left, right, top, bottom })
  const big = frag('big', 0, 400, 0, 300)
  const small = frag('small', 50, 200, 50, 150)
  const middle = frag('middle', 20, 300, 20, 200)

  it('draws the largest first, so a smaller one inside it is on top and can be reached', () => {
    expect(drawingOrder([small, big, middle], []).map((f) => f.id)).toEqual(['big', 'middle', 'small'])
  })

  it('draws a picked fragment last, so it can be reached wherever it overlaps', () => {
    expect(drawingOrder([small, big, middle], ['big']).map((f) => f.id)).toEqual(['middle', 'small', 'big'])
  })

  it('keeps the order they were made in for fragments of the same size, and for several picked ones', () => {
    const a = frag('a', 0, 100, 0, 100)
    const b = frag('b', 200, 300, 0, 100)
    expect(drawingOrder([a, b], []).map((f) => f.id)).toEqual(['a', 'b'])
    expect(drawingOrder([b, a, big], ['b', 'a']).map((f) => f.id)).toEqual(['big', 'b', 'a'])
  })

  it('does not change the list it is given', () => {
    const list = [small, big]
    drawingOrder(list, [])
    expect(list.map((f) => f.id)).toEqual(['small', 'big'])
  })
})
