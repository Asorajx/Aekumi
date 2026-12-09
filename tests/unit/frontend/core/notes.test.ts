import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import {
  addNote, deleteDiagram, getModel, loadModel, pasteAsReference, pasteElements, redo, removeElementsFromDiagram, resizeNode, setNoteStyle, setNoteText, undo,
} from '../../../../frontend/core/model'
import { settled } from './settled'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, name: string): Element => ({ id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [] } })

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [cls('a', 'Employee')],
  relationships: [],
  diagrams: [
    { id: 'd1', type: 'class', name: 'One', nodes: [{ elementId: 'a', x: 0, y: 0 }] },
    { id: 'd2', type: 'class', name: 'Two', nodes: [] },
    { id: 'seq', type: 'sequence', name: 'Sequence', nodes: [] },
  ],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

const model = () => getModel()
const notes = () => Object.values(model().elements).filter((e) => e.type === 'note')
const noteOn = (diagramId: string, id: string) => model().diagrams[diagramId].nodes.find((n) => n.elementId === id)
const textOf = (id: string) => (model().elements[id] as Extract<Element, { type: 'note' }>).properties.text

// A note on the first diagram, with some text, a place and a size.
function aNote() {
  const id = addNote('d1', { x: 100, y: 80 })
  setNoteText(id, 'First line\nSecond line')
  resizeNode('d1', id, { x: 100, y: 80, width: 240, height: 120 })
  return id
}


/* =========================
   Adding
   ========================= */

describe('adding a note', () => {
  it('makes one element and one place on the diagram, with no name or description', () => {
    const id = addNote('d1', { x: 100, y: 80 })
    expect(model().elements[id]).toEqual({ id, type: 'note', name: '', description: '', parentId: null, properties: { text: '', style: 'note' } })
    expect(noteOn('d1', id)).toMatchObject({ x: 100, y: 80 })
    expect(notes()).toHaveLength(1)
  })

  it('can be a text box', () => {
    const id = addNote('d1', { x: 0, y: 0 }, 'text')
    expect((model().elements[id] as { properties: { style: string } }).properties.style).toBe('text')
  })

  it('is one undo step that takes away the element and its place, and redo brings both back', () => {
    const id = addNote('d1', { x: 100, y: 80 })
    undo()
    expect(model().elements[id]).toBeUndefined()
    expect(noteOn('d1', id)).toBeUndefined()
    redo()
    expect(model().elements[id]).toBeDefined()
    expect(noteOn('d1', id)).toMatchObject({ x: 100, y: 80 })
  })

  it('is not allowed on a sequence diagram', () => {
    expect(addNote('seq', { x: 0, y: 0 })).toBe('')
    expect(notes()).toHaveLength(0)
    expect(write).not.toHaveBeenCalled()
  })

  it('is saved to the project as one write', () => {
    addNote('d1', { x: 100, y: 80 })
    expect(write).toHaveBeenCalledTimes(1)
    expect(write.mock.calls[0][0].map((o) => o.t)).toEqual(['element', 'node'])
  })
})


/* =========================
   Text and style
   ========================= */

describe('editing a note', () => {
  it('keeps line breaks, and every committed edit is its own undo step', () => {
    const id = addNote('d1', { x: 0, y: 0 })
    setNoteText(id, 'One\nTwo')
    setNoteText(id, 'One\nTwo\nThree')
    expect(textOf(id)).toBe('One\nTwo\nThree')
    undo()
    expect(textOf(id)).toBe('One\nTwo')
    undo()
    expect(textOf(id)).toBe('')
  })

  it('does not write anything when the text did not change', () => {
    const id = addNote('d1', { x: 0, y: 0 })
    setNoteText(id, 'Same')
    write.mockClear()
    setNoteText(id, 'Same')
    expect(write).not.toHaveBeenCalled()
  })

  it('can be emptied', () => {
    const id = aNote()
    setNoteText(id, '')
    expect(textOf(id)).toBe('')
  })
})

describe('switching between a note and a text box', () => {
  it('keeps the text, the place and the size, and undo switches back', () => {
    const id = aNote()
    const before = noteOn('d1', id)
    setNoteStyle(id, 'text')
    expect(model().elements[id]).toMatchObject({ properties: { text: 'First line\nSecond line', style: 'text' } })
    expect(noteOn('d1', id)).toEqual(before)
    undo()
    expect(model().elements[id]).toMatchObject({ properties: { style: 'note' } })
    expect(noteOn('d1', id)).toEqual(before)
  })

  it('does nothing when it already has that style', () => {
    const id = aNote()
    write.mockClear()
    setNoteStyle(id, 'note')
    expect(write).not.toHaveBeenCalled()
  })
})


/* =========================
   Taking away, with no orphans
   ========================= */

describe('removing a note from its diagram', () => {
  it('deletes the element too, so nothing is left behind', () => {
    const id = aNote()
    removeElementsFromDiagram('d1', [id])
    expect(model().elements[id]).toBeUndefined()
    expect(noteOn('d1', id)).toBeUndefined()
    expect(notes()).toHaveLength(0)
  })

  it('writes the element delete before the end, and undo restores the element, its text, place and size', async () => {
    const id = aNote()
    const element = model().elements[id]
    const node = noteOn('d1', id)
    await settled()
    removeElementsFromDiagram('d1', [id])
    expect(write.mock.calls.at(-1)![0].map((o) => o.t)).toContain('elementDelete')
    undo()
    expect(model().elements[id]).toEqual(element)
    expect(noteOn('d1', id)).toEqual(node)
  })

  it('writes the element before its place when it is undone, so storage never holds a place without an element', () => {
    const id = aNote()
    removeElementsFromDiagram('d1', [id])
    undo()
    const ops = write.mock.calls.at(-1)![0].map((o) => o.t)
    expect(ops.indexOf('element')).toBeLessThan(ops.indexOf('node'))
  })

  it('leaves the model elements that were removed with it where they are', () => {
    const id = aNote()
    removeElementsFromDiagram('d1', [id, 'a'])
    expect(model().elements.a).toBeDefined()
    expect(model().elements[id]).toBeUndefined()
    undo()
    expect(noteOn('d1', id)).toBeDefined()
    expect(model().diagrams.d1.nodes.some((n) => n.elementId === 'a')).toBe(true)
  })
})

describe('deleting a diagram that has notes', () => {
  it('deletes its notes too, and keeps the notes of other diagrams', () => {
    const mine = aNote()
    const other = addNote('d2', { x: 0, y: 0 })
    deleteDiagram('d1')
    expect(model().elements[mine]).toBeUndefined()
    expect(model().elements[other]).toBeDefined()
    expect(model().elements.a).toBeDefined()
    expect(notes().map((e) => e.id)).toEqual([other])
  })

  it('writes the notes deleted before the diagram', async () => {
    aNote()
    await settled()
    deleteDiagram('d1')
    const ops = write.mock.calls.at(-1)![0].map((o) => o.t)
    expect(ops.indexOf('elementDelete')).toBeLessThan(ops.indexOf('diagramDelete'))
  })

  it('is undone in one step that brings back the diagram, its notes and their places', () => {
    const id = aNote()
    const element = model().elements[id]
    const node = noteOn('d1', id)
    deleteDiagram('d1')
    undo()
    expect(model().diagrams.d1).toBeDefined()
    expect(model().elements[id]).toEqual(element)
    expect(noteOn('d1', id)).toEqual(node)
    const ops = write.mock.calls.at(-1)![0].map((o) => o.t)
    expect(ops.indexOf('diagram')).toBeLessThan(ops.indexOf('element'))
    expect(ops.indexOf('element')).toBeLessThan(ops.indexOf('node'))
  })
})


/* =========================
   Copies are independent
   ========================= */

describe('copying a note', () => {
  it('makes a new element with its own id, the same text and style, and no name added', () => {
    const id = aNote()
    const [copy] = pasteElements('d1', [id], 'd1', 40)
    expect(copy).not.toBe(id)
    expect(model().elements[copy]).toEqual({ ...model().elements[id], id: copy })
    expect(noteOn('d1', copy)).toMatchObject({ x: 140, y: 120, width: 240, height: 120 })
  })

  it('does not change the original when the copy is edited, moved or removed', () => {
    const id = aNote()
    const [copy] = pasteElements('d1', [id], 'd1', 40)
    setNoteText(copy, 'Changed')
    expect(textOf(id)).toBe('First line\nSecond line')
    removeElementsFromDiagram('d1', [copy])
    expect(model().elements[id]).toBeDefined()
    expect(noteOn('d1', id)).toBeDefined()
  })

  it('can be pasted on another diagram, where it is a separate note', () => {
    const id = aNote()
    const [copy] = pasteElements('d1', [id], 'd2', 0)
    expect(noteOn('d2', copy)).toBeDefined()
    expect(noteOn('d1', copy)).toBeUndefined()
    expect(noteOn('d2', id)).toBeUndefined()
  })

  it('is not pasted on a sequence diagram', () => {
    const id = aNote()
    expect(pasteElements('d1', [id], 'seq', 0)).toEqual([])
    expect(notes()).toHaveLength(1)
  })

  it('is one undo step that takes away the copy only', () => {
    const id = aNote()
    const [copy] = pasteElements('d1', [id], 'd1', 40)
    undo()
    expect(model().elements[copy]).toBeUndefined()
    expect(model().elements[id]).toBeDefined()
  })

  it('stays a copy when it is pasted as a reference, because a note is never shared', () => {
    const id = aNote()
    const [copy] = pasteAsReference('d1', [id], 'd2', 0)
    expect(copy).not.toBe(id)
    expect(noteOn('d2', id)).toBeUndefined()
    expect(textOf(copy)).toBe('First line\nSecond line')
    expect(noteOn('d1', id)).toBeDefined()
  })

  it('can still be pasted after it was cut, as a new note with the text it had', () => {
    const id = aNote()
    const kept = [structuredClone(model().elements[id])]
    const spots = model().diagrams.d1.nodes.filter((n) => n.elementId === id)
    removeElementsFromDiagram('d1', [id])
    const [pasted] = pasteAsReference('d1', [id], 'd2', 0, undefined, spots, kept)
    expect(textOf(pasted)).toBe('First line\nSecond line')
    expect(noteOn('d2', pasted)).toMatchObject({ width: 240, height: 120 })
    expect(notes()).toHaveLength(1)
  })

  it('can be pasted again after a cut, as another new note', () => {
    const id = aNote()
    const kept = [structuredClone(model().elements[id])]
    const spots = model().diagrams.d1.nodes.filter((n) => n.elementId === id)
    removeElementsFromDiagram('d1', [id])
    const [first] = pasteAsReference('d1', [id], 'd2', 40, undefined, spots, kept)
    const [second] = pasteElements('d1', [id], 'd2', 80, undefined, spots, kept)
    expect(second).not.toBe(first)
    expect(textOf(second)).toBe('First line\nSecond line')
    expect(notes()).toHaveLength(2)
  })
})
