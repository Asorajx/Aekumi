import { isArchType, isUseCaseType } from './schema'
import type { DiagramType, ElementType, RelationshipType } from './schema'


/* =========================
   Rules
   ========================= */

// Which kinds of element can be linked, and how. Kept in code, not SQL, because the rules will change.

const USES_FROM: ElementType[] = ['system', 'container', 'component', 'screen']
const USES_TO: ElementType[] = ['system', 'container', 'component', 'external_system', 'datastore']

export function allowedRelationshipTypes(from: ElementType, to: ElementType): RelationshipType[] {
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

// Why a line between two elements is refused, in a few plain words, or null when the rules allow one. The same element on both ends
// is refused for now: a line that leaves an element and returns to it is not drawn yet.
export function refusal(from: ElementType, to: ElementType, same = false): string | null {
  if (same) return 'A line cannot join an element to itself'
  if (allowedRelationshipTypes(from, to).length > 0) return null
  if (to === 'screen') return 'Nothing can use a screen'
  if (from === 'system_boundary' || to === 'system_boundary') return 'A system boundary cannot be linked'
  if (from === 'class' && to === 'component') return 'A component is realised by a class, not the other way round'
  if ((from === 'datastore' || from === 'external_system') && isArchType(to)) return `${aOrAn(from)} cannot use anything`
  return `${aOrAn(from)} cannot be linked to ${/^[aeiou]/.test(to) ? 'an' : 'a'} ${nameOf(to)}`
}

// Each kind of diagram holds its own kinds of element.
export const canPlaceInDiagram = (diagram: DiagramType, element: ElementType) =>
  diagram === 'class' ? element === 'class'
    : diagram === 'architecture' ? isArchType(element)
    : diagram === 'sequence' ? element === 'class' || element === 'actor'
    : isUseCaseType(element)
