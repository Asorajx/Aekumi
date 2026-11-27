import { describe, expect, it } from 'vitest'
import { allowedRelationshipTypes, canPlaceInDiagram } from '../../../shared/relationshipRules'


/* =========================
   Relationship rules
   ========================= */

describe('allowedRelationshipTypes', () => {
  it('lets one class be linked to another in the usual UML ways, starting with a plain association', () => {
    expect(allowedRelationshipTypes('class', 'class')).toEqual(['association', 'aggregation', 'composition', 'generalisation', 'realisation', 'dependency'])
  })

  it('lets building blocks use each other', () => {
    expect(allowedRelationshipTypes('container', 'container')).toEqual(['uses'])
    expect(allowedRelationshipTypes('container', 'datastore')).toEqual(['uses'])
    expect(allowedRelationshipTypes('component', 'external_system')).toEqual(['uses'])
    expect(allowedRelationshipTypes('system', 'system')).toEqual(['uses'])
    expect(allowedRelationshipTypes('screen', 'component')).toEqual(['uses'])
  })

  it('does not let datastores or external systems use anything', () => {
    expect(allowedRelationshipTypes('datastore', 'container')).toEqual([])
    expect(allowedRelationshipTypes('external_system', 'component')).toEqual([])
  })

  it('does not let anything use a screen', () => {
    expect(allowedRelationshipTypes('container', 'screen')).toEqual([])
    expect(allowedRelationshipTypes('screen', 'screen')).toEqual([])
  })

  it('lets a component be realised by a class, and nothing else', () => {
    expect(allowedRelationshipTypes('component', 'class')).toEqual(['realised_by'])
    expect(allowedRelationshipTypes('container', 'class')).toEqual([])
    expect(allowedRelationshipTypes('class', 'component')).toEqual([])
  })

  it('does not mix classes and building blocks otherwise', () => {
    expect(allowedRelationshipTypes('class', 'container')).toEqual([])
    expect(allowedRelationshipTypes('datastore', 'class')).toEqual([])
  })
})

describe('canPlaceInDiagram', () => {
  it('puts classes in class diagrams only', () => {
    expect(canPlaceInDiagram('class', 'class')).toBe(true)
    expect(canPlaceInDiagram('architecture', 'class')).toBe(false)
  })

  it('puts every building block in architecture diagrams only', () => {
    for (const type of ['system', 'container', 'component', 'external_system', 'datastore', 'screen'] as const) {
      expect(canPlaceInDiagram('architecture', type)).toBe(true)
      expect(canPlaceInDiagram('class', type)).toBe(false)
    }
  })
})
