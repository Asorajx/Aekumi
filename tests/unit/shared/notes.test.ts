import { describe, expect, it } from 'vitest'
import { Element } from '../../../shared/schema'
import type { Snapshot } from '../../../shared/schema'
import { toTemplate } from '../../../shared/template'
import { allowedRelationshipTypes, canPlaceInDiagram, refusal } from '../../../shared/relationshipRules'


/* =========================
   Notes and text boxes
   ========================= */

const note = { id: 'n1', type: 'note', name: '', description: '', parentId: null, properties: { text: 'Remember\nthis', style: 'note' } }

describe('a note element', () => {
  it('is valid with its text and style, and keeps a line break', () => {
    expect(Element.parse(note)).toEqual(note)
  })

  it('can be a text box', () => {
    expect(Element.parse({ ...note, properties: { text: '', style: 'text' } }).properties).toEqual({ text: '', style: 'text' })
  })

  it('is refused with a style that does not exist, or with the properties of a class', () => {
    expect(() => Element.parse({ ...note, properties: { text: 'x', style: 'banner' } })).toThrow()
    expect(() => Element.parse({ ...note, properties: { attributes: [] } })).toThrow()
  })
})

describe('where notes can go', () => {
  it('can be placed on class, architecture and use case diagrams, and not on sequence diagrams', () => {
    expect(canPlaceInDiagram('class', 'note')).toBe(true)
    expect(canPlaceInDiagram('architecture', 'note')).toBe(true)
    expect(canPlaceInDiagram('usecase', 'note')).toBe(true)
    expect(canPlaceInDiagram('sequence', 'note')).toBe(false)
  })

  it('cannot be linked to anything, and the reason says so', () => {
    expect(allowedRelationshipTypes('note', 'class')).toEqual([])
    expect(allowedRelationshipTypes('class', 'note')).toEqual([])
    expect(allowedRelationshipTypes('note', 'note', true)).toEqual([])
    expect(refusal('class', 'note')).toBe('A note cannot be linked')
    expect(refusal('note', 'class')).toBe('A note cannot be linked')
  })
})

describe('the template of a project', () => {
  const snapshot: Snapshot = {
    file: 'x.aekumi',
    untitled: false,
    elements: [
      { id: 'a', type: 'class', name: 'A', description: '', parentId: null, properties: { attributes: [], operations: [] } },
      Element.parse(note),
    ],
    relationships: [],
    diagrams: [{ id: 'd1', type: 'class', name: 'One', nodes: [{ elementId: 'a', x: 0, y: 0 }, { elementId: 'n1', x: 40, y: 40 }] }],
    tasks: [],
  }

  it('has a note with its diagram, not among the elements', () => {
    const spec = toTemplate(snapshot, { kind: 'project' })
    expect(spec.elements.map((e) => e.id)).toEqual(['a'])
    expect(spec.diagrams[0]).toMatchObject({ elements: [spec.elements[0].key], notes: [{ id: 'n1' }] })
  })
})
