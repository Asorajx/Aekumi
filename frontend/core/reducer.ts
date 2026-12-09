import type { Diagram, DiagramLine, Element, Op, Relationship, Snapshot, Task } from '../../shared/schema'


/* =========================
   Model
   ========================= */

export type Model = {
  file: string | null
  untitled: boolean
  session: number // Changes each time a project is opened, so the UI can start fresh.
  elements: Record<string, Element>
  relationships: Record<string, Relationship>
  diagrams: Record<string, Diagram>
  lines: Record<string, DiagramLine> // How each diagram draws a relationship, by lineKey.
  tasks: Record<string, Task>
}

// Where a diagram's line for a relationship is kept.
export const lineKey = (diagramId: string, relationshipId: string) => `${diagramId}|${relationshipId}`

export const emptyModel: Model = { file: null, untitled: false, session: 0, elements: {}, relationships: {}, diagrams: {}, lines: {}, tasks: {} }

const byId = <T extends { id: string }>(list: T[]) => Object.fromEntries(list.map((x) => [x.id, x]))

export const fromSnapshot = (s: Snapshot, session = 0): Model => ({
  file: s.file,
  untitled: s.untitled,
  session,
  elements: byId(s.elements),
  relationships: byId(s.relationships),
  diagrams: byId(s.diagrams),
  lines: Object.fromEntries((s.lines ?? []).map((l) => [lineKey(l.diagramId, l.relationshipId), l])),
  tasks: byId(s.tasks),
})


/* =========================
   Operations
   ========================= */

// Every change is a list of small steps. The same steps update this model and the project file.
export function reduce(m: Model, op: Op): Model {
  switch (op.t) {
    case 'element':
      return { ...m, elements: { ...m.elements, [op.element.id]: op.element } }
    case 'elementDelete': {
      const { [op.id]: _removed, ...rest } = m.elements
      // Parts that were inside it are no longer inside anything, as the project file does when it deletes a parent.
      const elements = Object.fromEntries(Object.entries(rest).map(([id, e]) => [id, e.parentId === op.id ? { ...e, parentId: null } : e])) as typeof m.elements
      const relationships = Object.fromEntries(Object.entries(m.relationships).filter(([, r]) => r.from !== op.id && r.to !== op.id))
      const lines = Object.fromEntries(Object.entries(m.lines).filter(([, l]) => l.relationshipId in relationships))
      const diagrams = Object.fromEntries(
        Object.entries(m.diagrams).map(([id, d]) => [id, { ...d, nodes: d.nodes.filter((n) => n.elementId !== op.id) }]),
      )
      const tasks = Object.fromEntries(
        Object.entries(m.tasks).map(([id, t]) => [id, { ...t, elementIds: t.elementIds.filter((e) => e !== op.id) }]),
      )
      return { ...m, elements, relationships, lines, diagrams, tasks }
    }
    case 'task':
      return { ...m, tasks: { ...m.tasks, [op.task.id]: op.task } }
    case 'taskDelete': {
      const { [op.id]: _removed, ...tasks } = m.tasks
      return { ...m, tasks }
    }
    case 'relationship':
      return { ...m, relationships: { ...m.relationships, [op.relationship.id]: op.relationship } }
    case 'relationshipDelete': {
      const { [op.id]: _removed, ...relationships } = m.relationships
      return { ...m, relationships, lines: Object.fromEntries(Object.entries(m.lines).filter(([, l]) => l.relationshipId !== op.id)) }
    }
    case 'diagram':
      return { ...m, diagrams: { ...m.diagrams, [op.diagram.id]: { ...op.diagram, nodes: m.diagrams[op.diagram.id]?.nodes ?? [] } } }
    case 'diagramDelete': {
      const { [op.id]: _removed, ...diagrams } = m.diagrams
      return { ...m, diagrams, lines: Object.fromEntries(Object.entries(m.lines).filter(([, l]) => l.diagramId !== op.id)) }
    }
    case 'line':
      return { ...m, lines: { ...m.lines, [lineKey(op.line.diagramId, op.line.relationshipId)]: op.line } }
    case 'lineDelete': {
      const { [lineKey(op.diagramId, op.relationshipId)]: _removed, ...lines } = m.lines
      return { ...m, lines }
    }
    case 'node': {
      const d = m.diagrams[op.diagramId]
      const exists = d.nodes.some((n) => n.elementId === op.node.elementId)
      const nodes = exists ? d.nodes.map((n) => (n.elementId === op.node.elementId ? op.node : n)) : [...d.nodes, op.node]
      return { ...m, diagrams: { ...m.diagrams, [op.diagramId]: { ...d, nodes } } }
    }
    case 'nodeDelete': {
      const d = m.diagrams[op.diagramId]
      return { ...m, diagrams: { ...m.diagrams, [op.diagramId]: { ...d, nodes: d.nodes.filter((n) => n.elementId !== op.elementId) } } }
    }
  }
}
