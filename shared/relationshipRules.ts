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

// Each kind of diagram holds its own kinds of element.
export const canPlaceInDiagram = (diagram: DiagramType, element: ElementType) =>
  diagram === 'class' ? element === 'class'
    : diagram === 'architecture' ? isArchType(element)
    : diagram === 'sequence' ? element === 'class' || element === 'actor'
    : isUseCaseType(element)
