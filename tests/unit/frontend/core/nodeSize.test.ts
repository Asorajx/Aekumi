import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { getModel, loadModel, moveNodes, pasteElements, resizeNode, sizeNodes, undo } from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const order: Element = { id: 'a', type: 'class', name: 'Order', description: '', parentId: null, properties: { attributes: [], operations: [] } }

const actor: Element = { id: 'p', type: 'actor', name: 'Shopper', description: '', parentId: null, properties: {} }

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [order, actor],
  relationships: [],
  diagrams: [{ id: 'd1', type: 'class', name: 'Diagram 1', nodes: [{ elementId: 'a', x: 10, y: 20 }, { elementId: 'p', x: 300, y: 20 }] }],
  tasks: [],
}

const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})

const node = (elementId = 'a') => getModel().diagrams.d1.nodes.find((n) => n.elementId === elementId)


/* =========================
   Resizing a box
   ========================= */

describe('resizing a box on a diagram', () => {
  it('starts with no size, so the box fits its content', () => {
    expect(node()?.width).toBeUndefined()
    expect(node()?.height).toBeUndefined()
  })

  it('saves the new size and position', () => {
    resizeNode('d1', 'a', { x: 0, y: 10, width: 240, height: 120 })
    expect(node()).toEqual({ elementId: 'a', x: 0, y: 10, width: 240, height: 120 })
  })

  it('is one undo step that brings back the old size and position', () => {
    resizeNode('d1', 'a', { x: 0, y: 10, width: 240, height: 120 })
    undo()
    expect(node()).toEqual({ elementId: 'a', x: 10, y: 20 })
  })

  it('does nothing when the size did not change', () => {
    resizeNode('d1', 'a', { x: 10, y: 20, width: 240, height: 120 })
    write.mockClear()
    resizeNode('d1', 'a', { x: 10, y: 20, width: 240, height: 120 })
    expect(write).not.toHaveBeenCalled()
  })

  it('keeps the size when the box is moved afterwards', () => {
    resizeNode('d1', 'a', { x: 10, y: 20, width: 240, height: 120 })
    moveNodes('d1', [{ elementId: 'a', x: 50, y: 60 }])
    expect(node()).toEqual({ elementId: 'a', x: 50, y: 60, width: 240, height: 120 })
  })

  it('is copied with a pasted element', () => {
    resizeNode('d1', 'a', { x: 10, y: 20, width: 240, height: 120 })
    const [copy] = pasteElements('d1', ['a'], 'd1', 40)
    expect(node(copy)).toMatchObject({ width: 240, height: 120 })
  })
})


/* =========================
   Setting and clearing sizes together
   ========================= */

describe('sizing several boxes at once', () => {
  beforeEach(() => {
    const b = { ...order, id: 'b', name: 'Line' }
    loadModel({
      ...structuredClone(snapshot),
      elements: [order, b],
      diagrams: [{ id: 'd1', type: 'class', name: 'Diagram 1', nodes: [{ elementId: 'a', x: 10, y: 20, width: 200, height: 100 }, { elementId: 'b', x: 300, y: 20 }] }],
    })
    write.mockClear()
  })

  it('sets the width and keeps the rest, and one undo puts every box back', () => {
    sizeNodes('d1', [{ elementId: 'a', width: 240 }, { elementId: 'b', width: 240 }])
    expect(node('a')).toEqual({ elementId: 'a', x: 10, y: 20, width: 240, height: 100 })
    expect(node('b')).toEqual({ elementId: 'b', x: 300, y: 20, width: 240 }) // It had no height, so it still fits its content.
    undo()
    expect(node('a')).toEqual({ elementId: 'a', x: 10, y: 20, width: 200, height: 100 })
    expect(node('b')).toEqual({ elementId: 'b', x: 300, y: 20 })
  })

  it('clears a size with null, so the box fits its content again', () => {
    sizeNodes('d1', [{ elementId: 'a', width: null, height: null }])
    expect(node('a')).toEqual({ elementId: 'a', x: 10, y: 20 })
    undo()
    expect(node('a')).toMatchObject({ width: 200, height: 100 })
  })

  it('keeps sizes on the grid', () => {
    sizeNodes('d1', [{ elementId: 'b', width: 243, height: 118 }])
    expect(node('b')).toMatchObject({ width: 240, height: 120 })
  })

  it('writes nothing when no size changes, and skips boxes that are not on the diagram', () => {
    sizeNodes('d1', [{ elementId: 'a', width: 200, height: 100 }, { elementId: 'b', width: null }, { elementId: 'nowhere', width: 300 }])
    expect(write).not.toHaveBeenCalled()
  })
})


/* =========================
   Resizing an actor
   ========================= */

describe('resizing an actor on a diagram', () => {
  it('keeps the size as it was given, so its shape is kept, and not on the grid', () => {
    resizeNode('d1', 'p', { x: 300, y: 20, width: 108, height: 128 })
    expect(node('p')).toMatchObject({ width: 108, height: 128 })
  })

  it('rounds to whole numbers', () => {
    resizeNode('d1', 'p', { x: 300, y: 20, width: 81.4, height: 96.2 })
    expect(node('p')).toMatchObject({ width: 81, height: 96 })
  })

  it('puts the size back with Undo', () => {
    resizeNode('d1', 'p', { x: 300, y: 20, width: 108, height: 128 })
    undo()
    expect(node('p')?.width).toBeUndefined()
  })
})
