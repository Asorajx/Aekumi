import type { DiagramNode, Element } from '../../shared/schema'


/* =========================
   Clipboard
   ========================= */

// What was last copied on a diagram. Pasting makes new elements from these, a little further over each time. What was cut is
// put back as the same elements, the first time it is pasted.
// The places the elements had are kept, because a cut takes them off the diagram. So are the notes, because a cut deletes them.
export const clipboard = { diagramId: '', ids: [] as string[], spots: [] as DiagramNode[], notes: [] as Element[], pastes: 0, cut: false }
