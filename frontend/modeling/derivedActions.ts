import type { ContextItem } from '../components/ContextMenu'
import { createSequenceDiagram } from '../core/model'
import type { Element } from '../../shared/schema'


/* =========================
   Creating a diagram from an element
   ========================= */

// What an element can start, for the right-click menu wherever the element is shown: the canvas and the sidebar use the same
// items. A use case fills in a sequence diagram, and the new diagram is opened.
export function createFromItems(element: Element | undefined, open: (diagramId: string) => void): ContextItem[] {
  if (element?.type !== 'use_case') return []
  return [{ label: 'Create sequence diagram', onSelect: () => open(createSequenceDiagram(element.id)) }]
}
