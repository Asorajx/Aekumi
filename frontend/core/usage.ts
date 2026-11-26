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
