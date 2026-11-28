import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Element, Op, Snapshot } from '../../../../shared/schema'
import { getModel, loadModel, moveNodes, pasteElements, resizeNode, undo } from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const order: Element = { id: 'a', type: 'class', name: 'Order', description: '', parentId: null, properties: { attributes: [], operations: [] } }

const snapshot: Snapshot = {
  file: 'x.aekumi',
  untitled: false,
  elements: [order],
  relationships: [],
  diagrams: [{ id: 'd1', type: 'class', name: 'Diagram 1', nodes: [{ elementId: 'a', x: 10, y: 20 }] }],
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
