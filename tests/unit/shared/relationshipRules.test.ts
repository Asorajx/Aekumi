import { describe, expect, it } from 'vitest'
import { allowedRelationshipTypes, canPlaceInDiagram, refusal } from '../../../shared/relationshipRules'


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

  it('links an actor to a use case in either direction with a plain association', () => {
    expect(allowedRelationshipTypes('actor', 'use_case')).toEqual(['association'])
    expect(allowedRelationshipTypes('use_case', 'actor')).toEqual(['association'])
  })

  it('lets one use case include or extend another, or be a special case of it', () => {
    expect(allowedRelationshipTypes('use_case', 'use_case')).toEqual(['include', 'extend', 'generalisation'])
  })

  it('lets one actor be a special case of another, and nothing else', () => {
    expect(allowedRelationshipTypes('actor', 'actor')).toEqual(['generalisation'])
  })

  it('does not link a system boundary to anything, or mix use cases with classes', () => {
    expect(allowedRelationshipTypes('system_boundary', 'use_case')).toEqual([])
    expect(allowedRelationshipTypes('actor', 'system_boundary')).toEqual([])
    expect(allowedRelationshipTypes('actor', 'class')).toEqual([])
    expect(allowedRelationshipTypes('class', 'use_case')).toEqual([])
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

  it('puts actors, use cases and system boundaries in use case diagrams only', () => {
    for (const type of ['actor', 'use_case', 'system_boundary'] as const) {
      expect(canPlaceInDiagram('usecase', type)).toBe(true)
      expect(canPlaceInDiagram('class', type)).toBe(false)
      expect(canPlaceInDiagram('architecture', type)).toBe(false)
    }
    expect(canPlaceInDiagram('usecase', 'class')).toBe(false)
    expect(canPlaceInDiagram('usecase', 'container')).toBe(false)
  })
})

describe('refusal', () => {
  it('is null for every pair the rules allow, on each kind of diagram', () => {
    expect(refusal('class', 'class')).toBeNull()
    expect(refusal('container', 'datastore')).toBeNull()
    expect(refusal('component', 'class')).toBeNull()
    expect(refusal('actor', 'use_case')).toBeNull()
    expect(refusal('use_case', 'use_case')).toBeNull()
  })

  it('gives a reason for every pair the rules do not allow', () => {
    const types = ['class', 'system', 'container', 'component', 'external_system', 'datastore', 'screen', 'actor', 'use_case', 'system_boundary'] as const
    for (const from of types)
      for (const to of types) expect(refusal(from, to) === null, `${from} to ${to}`).toBe(allowedRelationshipTypes(from, to).length > 0)
  })

  it('explains the common cases in plain words', () => {
    expect(refusal('container', 'screen')).toBe('Nothing can use a screen')
    expect(refusal('datastore', 'container')).toBe('A datastore cannot use anything')
    expect(refusal('class', 'component')).toBe('A component is realised by a class, not the other way round')
    expect(refusal('actor', 'system_boundary')).toBe('A system boundary cannot be linked')
    expect(refusal('actor', 'class')).toBe('An actor cannot be linked to a class')
    expect(refusal('container', 'container', true)).toBe('Only a class can be joined to itself')
    expect(refusal('use_case', 'use_case', true)).toBe('Only a class can be joined to itself')
  })
})


describe('a line from an element to itself', () => {
  it('is allowed for a class, as an association, an aggregation, a composition or a dependency', () => {
    expect(allowedRelationshipTypes('class', 'class', true)).toEqual(['association', 'aggregation', 'composition', 'dependency'])
    expect(refusal('class', 'class', true)).toBeNull()
  })

  it('is not allowed as a generalisation or a realisation, which join two different classes', () => {
    expect(allowedRelationshipTypes('class', 'class', true)).not.toContain('generalisation')
    expect(allowedRelationshipTypes('class', 'class', true)).not.toContain('realisation')
  })

  it('is not allowed for anything that is not a class, on any other kind of diagram', () => {
    for (const type of ['system', 'container', 'component', 'external_system', 'datastore', 'screen', 'actor', 'use_case', 'system_boundary'] as const) {
      expect(allowedRelationshipTypes(type, type, true)).toEqual([])
      expect(refusal(type, type, true)).toBe('Only a class can be joined to itself')
    }
  })

  it('leaves the rules for two different elements as they were', () => {
    expect(allowedRelationshipTypes('class', 'class')).toEqual(['association', 'aggregation', 'composition', 'generalisation', 'realisation', 'dependency'])
    expect(allowedRelationshipTypes('class', 'class', false)).toEqual(allowedRelationshipTypes('class', 'class'))
  })
})
