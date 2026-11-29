import type { Model } from './reducer'


/* =========================
   Usage
   ========================= */

// A short summary of where an element is used, shown before it is deleted from the model.
export function describeUsage(m: Pick<Model, 'diagrams' | 'tasks' | 'relationships'>, elementId: string) {
  const diagrams = Object.values(m.diagrams).filter((d) => d.nodes.some((n) => n.elementId === elementId)).map((d) => d.name)
  const tasks = Object.values(m.tasks).filter((t) => t.elementIds.includes(elementId)).length
  const connections = Object.values(m.relationships).filter((r) => r.from === elementId || r.to === elementId).length

  const count = (n: number, noun: string) => (n === 1 ? `1 ${noun}` : `${n} ${noun}s`)
  const parts = [diagrams.length ? `On ${diagrams.join(', ')}` : 'On no diagram']
  if (connections) parts.push(count(connections, 'connection'))
  if (tasks) parts.push(count(tasks, 'task'))
  return parts.join(' · ')
}

// The diagrams that show an element, in the order they are kept.
export const diagramsWith = (m: Pick<Model, 'diagrams'>, elementId: string) =>
  Object.values(m.diagrams).filter((d) => d.nodes.some((n) => n.elementId === elementId)).map((d) => ({ id: d.id, name: d.name }))

// The tasks that are linked to an element.
export const tasksWith = (m: Pick<Model, 'tasks'>, elementId: string) =>
  Object.values(m.tasks).filter((t) => t.elementIds.includes(elementId)).map((t) => ({ id: t.id, title: t.title }))
