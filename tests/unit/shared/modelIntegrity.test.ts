import { describe, expect, it } from 'vitest'
import { checkModel } from '../../../shared/modelIntegrity'
import type { Diagram, DiagramLine, Element, Relationship } from '../../../shared/schema'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string, ops: { id: string; name: string }[] = []): Element => ({
  id, type: 'class', name: id.toUpperCase(), description: '', parentId: null,
  properties: { attributes: [], operations: ops.map((o) => ({ ...o, params: '', type: '' })) },
})
const web: Element = { id: 'w', type: 'container', name: 'Web', description: '', parentId: null, properties: { technology: '' } }
const note: Element = { id: 'n', type: 'note', name: '', description: '', parentId: null, properties: { text: '', style: 'note' } }

const good = () => ({
  elements: { a: cls('a', [{ id: 'op', name: 'run' }]), b: cls('b'), w: web, n: note } as Record<string, Element>,
  relationships: { r: { id: 'r', type: 'association', from: 'a', to: 'b' } } as Record<string, Relationship>,
  diagrams: {
    d: { id: 'd', type: 'class', name: 'D', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'b', x: 0, y: 0 }, { elementId: 'n', x: 0, y: 0 }] },
    s: { id: 's', type: 'sequence', name: 'S', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'b', x: 0, y: 0 }], messages: [{ id: 'm', from: 'b', to: 'a', kind: 'call', text: 'run', operationId: 'op' }, { id: 'm2', from: '', to: 'a', kind: 'call', text: 'x' }] },
  } as Record<string, Diagram>,
  lines: { 'd|r': { diagramId: 'd', relationshipId: 'r', dashed: true } } as Record<string, DiagramLine>,
})


/* =========================
   Checking a model
   ========================= */

describe('checkModel', () => {
  it('finds nothing wrong with a model that holds together', () => {
    expect(checkModel(good())).toEqual([])
  })

  it('finds an element that is not whole', () => {
    const m = good()
    m.elements.a = { ...m.elements.a, properties: { attributes: 'no' } } as unknown as Element
    expect(checkModel(m)[0].path).toBe('element a')
  })

  it('finds a line that joins an element that is not there, and a kind of line that is not allowed between the two', () => {
    const m = good()
    m.relationships.r = { ...m.relationships.r, to: 'gone' }
    m.relationships.r2 = { id: 'r2', type: 'uses', from: 'a', to: 'b' }
    expect(checkModel(m).map((p) => p.path)).toEqual(['relationship r', 'relationship r2'])
  })

  it('finds a box for an element that is not there, one that cannot be on its diagram, and one that is on it twice', () => {
    const m = good()
    m.diagrams.d.nodes.push({ elementId: 'gone', x: 0, y: 0 }, { elementId: 'w', x: 0, y: 0 }, { elementId: 'a', x: 0, y: 0 })
    expect(checkModel(m)).toHaveLength(3)
  })

  it('finds a note that is on two diagrams', () => {
    const m = good()
    m.diagrams.e = { id: 'e', type: 'class', name: 'E', nodes: [{ elementId: 'n', x: 0, y: 0 }] }
    expect(checkModel(m).map((p) => p.message).join(' ')).toMatch(/belongs to one diagram/)
  })

  it('finds a message joined to a lifeline that is not on the diagram, and a call to an operation that is not there', () => {
    const m = good()
    m.diagrams.s.messages = [{ id: 'm', from: 'w', to: 'a', kind: 'call', text: 'x' }, { id: 'm2', from: 'b', to: 'a', kind: 'call', text: 'y', operationId: 'nope' }]
    expect(checkModel(m)).toHaveLength(2)
  })

  it('finds a line style kept for a line or a diagram that is not there', () => {
    const m = good()
    m.lines.x = { diagramId: 'd', relationshipId: 'gone' }
    expect(checkModel(m)).toHaveLength(1)
  })
})
