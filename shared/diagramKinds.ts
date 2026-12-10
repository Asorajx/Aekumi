import type { DiagramType } from './schema'


/* =========================
   Kinds of diagram
   ========================= */

// What each kind of diagram is called: the start of the name a new one gets, and its name in menus. A kind added to
// DIAGRAM_TYPES does not compile until it is described here.
export const DIAGRAM_KINDS: Record<DiagramType, { name: string; label: string }> = {
  class: { name: 'Class diagram', label: 'Class diagram' },
  architecture: { name: 'Architecture', label: 'Architecture diagram' },
  usecase: { name: 'Use case', label: 'Use case diagram' },
  sequence: { name: 'Sequence', label: 'Sequence diagram' },
  wireframe: { name: 'Wireframe', label: 'Wireframe' },
}
