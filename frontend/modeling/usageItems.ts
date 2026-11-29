import { diagramsWith, tasksWith } from '../core/usage'
import type { Model } from '../core/reducer'
import type { ContextItem } from '../components/ContextMenu'


/* =========================
   Show usages
   ========================= */

// The menu item that lists where an element is used: the diagrams it is on, then the tasks it is linked to. Choosing a diagram opens
// it with the element picked and in view, and choosing a task opens it on the board. The diagram that is open is marked. Every menu
// that is made for an element has this item, so they all list it the same way.
export function usageItem(
  m: Pick<Model, 'diagrams' | 'tasks'>,
  elementId: string,
  openDiagramId: string,
  show: (elementId: string, diagramId: string) => void,
  openTask: (taskId: string) => void,
): ContextItem {
  const items = [
    ...diagramsWith(m, elementId).map((d) => ({ label: d.name, checked: d.id === openDiagramId, onSelect: () => show(elementId, d.id) })),
    ...tasksWith(m, elementId).map((t) => ({ label: t.title, detail: 'Task', onSelect: () => openTask(t.id) })),
  ]
  if (items.length === 0) return { label: 'Show usages', detail: 'Not used', disabled: true, onSelect: () => {} }
  return { label: 'Show usages', items }
}
