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
  return types
}

export const canPlaceInDiagram = (diagram: DiagramType, element: ElementType) =>
  (diagram === 'class') === (element === 'class')
