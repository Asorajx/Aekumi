import { describe, expect, it } from 'vitest'
import { diagramLines, projectLines } from '../../../shared/templateStats'
import type { TemplateSource } from '../../../shared/template'
import type { Element } from '../../../shared/schema'


/* =========================
   Fixtures
   ========================= */

const cls = (id: string): Element => ({ id, type: 'class', name: id, description: '', parentId: null, properties: { attributes: [], operations: [] } })
const note: Element = { id: 'n', type: 'note', name: '', description: '', parentId: null, properties: { text: '', style: 'note' } }

const source: TemplateSource = {
  elements: [cls('a'), cls('b'), cls('c'), note],
  relationships: [{ id: 'r1', type: 'association', from: 'a', to: 'b' }, { id: 'r2', type: 'association', from: 'b', to: 'c' }],
  diagrams: [
    { id: 'd1', type: 'class', name: 'One', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'b', x: 0, y: 0 }, { elementId: 'n', x: 0, y: 0 }] },
    { id: 'd2', type: 'class', name: 'Two', nodes: [{ elementId: 'a', x: 0, y: 0 }] },
    { id: 'd3', type: 'sequence', name: 'Three', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'b', x: 0, y: 0 }], messages: [{ id: 'm', from: 'a', to: 'b', kind: 'call', text: 'x' }] },
  ],
}


/* =========================
   Counts
   ========================= */

describe('projectLines', () => {
  it('counts the elements without the notes, the relationships and the diagrams, and the diagrams of each kind', () => {
    expect(projectLines(source)).toEqual(['3 elements, 2 relationships, 3 diagrams', '2 class diagrams, 1 sequence diagram'])
  })

  it('says one in the singular, and has no line of kinds when there are no diagrams', () => {
    expect(projectLines({ elements: [cls('a')], relationships: [], diagrams: [] })).toEqual(['1 element, 0 relationships, 0 diagrams'])
  })
})

describe('diagramLines', () => {
  it('counts the elements on a diagram, the lines between them and the notes', () => {
    expect(diagramLines(source, 'd1')).toEqual(['2 elements, 1 relationship, 1 note'])
    expect(diagramLines(source, 'd2')).toEqual(['1 element, 0 relationships'])
  })

  it('counts the lifelines and the messages of a sequence diagram', () => {
    expect(diagramLines(source, 'd3')).toEqual(['2 lifelines, 1 message'])
  })

  it('has nothing for a diagram that is not there', () => {
    expect(diagramLines(source, 'nope')).toEqual([])
  })
})
