import { isArchType, isUseCaseType } from './schema'
import type { DiagramType, ElementType, RelationshipType } from './schema'


/* =========================
   Rules
   ========================= */

// Which kinds of element can be linked, and how. Kept in code, not SQL, because the rules will change.

const USES_FROM: ElementType[] = ['system', 'container', 'component', 'screen']
const USES_TO: ElementType[] = ['system', 'container', 'component', 'external_system', 'datastore']

// A line from an element to itself, which only a class can have: an association, an aggregation, a composition or a dependency. A
// generalisation or a realisation joins two different classes.
const SELF_TYPES: RelationshipType[] = ['association', 'aggregation', 'composition', 'dependency']

export function allowedRelationshipTypes(from: ElementType, to: ElementType, same = false): RelationshipType[] {
  if (same) return from === 'class' && to === 'class' ? [...SELF_TYPES] : []
  const types: RelationshipType[] = []
  if (from === 'class' && to === 'class') types.push('association', 'aggregation', 'composition', 'generalisation', 'realisation', 'dependency')
  if (USES_FROM.includes(from) && USES_TO.includes(to)) types.push('uses')
  if (from === 'component' && to === 'class') types.push('realised_by')
  if ((from === 'actor' && to === 'use_case') || (from === 'use_case' && to === 'actor')) types.push('association')
  if (from === 'use_case' && to === 'use_case') types.push('include', 'extend', 'generalisation')
  if (from === 'actor' && to === 'actor') types.push('generalisation')
  return types
}

const nameOf = (type: ElementType) => type.replace('_', ' ')
const aOrAn = (type: ElementType) => `${/^[aeiou]/.test(type) ? 'An' : 'A'} ${nameOf(type)}`

// Why a line between two elements is refused, in a few plain words, or null when the rules allow one. The same element on both ends is
// allowed only for a class.
export function refusal(from: ElementType, to: ElementType, same = false): string | null {
  if (same) return allowedRelationshipTypes(from, to, true).length > 0 ? null : 'Only a class can be joined to itself'
  if (allowedRelationshipTypes(from, to).length > 0) return null
  if (from === 'note' || to === 'note') return 'A note cannot be linked'
  if (from === 'wire' || to === 'wire') return 'A part of a wireframe cannot be linked'
  if (to === 'screen') return 'Nothing can use a screen'
  if (from === 'system_boundary' || to === 'system_boundary') return 'A system boundary cannot be linked'
  if (from === 'class' && to === 'component') return 'A component is realised by a class, not the other way round'
  if ((from === 'datastore' || from === 'external_system') && isArchType(to)) return `${aOrAn(from)} cannot use anything`
  return `${aOrAn(from)} cannot be linked to ${/^[aeiou]/.test(to) ? 'an' : 'a'} ${nameOf(to)}`
}

// Each kind of diagram holds its own kinds of element. A note can be on any of them but a sequence diagram.
export const canPlaceInDiagram = (diagram: DiagramType, element: ElementType) =>
  diagram === 'class' ? element === 'class' || element === 'note'
    : diagram === 'architecture' ? isArchType(element) || element === 'note'
    : diagram === 'sequence' ? element === 'class' || element === 'actor'
    : diagram === 'wireframe' ? element === 'note' || element === 'wire'
    : isUseCaseType(element) || element === 'note'
