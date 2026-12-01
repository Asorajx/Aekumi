import { allowedRelationshipTypes, canPlaceInDiagram } from './relationshipRules'
import { Element, Message, Relationship } from './schema'
import type { Diagram, DiagramLine } from './schema'
import type { Problem } from './template'


/* =========================
   A model that holds together
   ========================= */

type Parts = {
  elements: Record<string, Element>
  relationships: Record<string, Relationship>
  diagrams: Record<string, Diagram>
  lines: Record<string, DiagramLine>
}

// Everything a project needs to hold together: every item is the right shape, every line joins two elements that can be joined that way, every
// box is an element that can be on its diagram, and every message and every link to an operation points at something that is there. It is the check
// after a template has been applied, before it is kept.
export function checkModel(m: Parts): Problem[] {
  const problems: Problem[] = []
  const problem = (path: string, message: string) => problems.push({ path, message })

  for (const [id, e] of Object.entries(m.elements)) {
    const r = Element.safeParse(e)
    if (!r.success) problem(`element ${id}`, `${e.name || id} is not a whole element: ${r.error.issues[0].message}.`)
  }
  for (const [id, r] of Object.entries(m.relationships)) {
    const ok = Relationship.safeParse(r)
    if (!ok.success) problem(`relationship ${id}`, `A line is not whole: ${ok.error.issues[0].message}.`)
    const from = m.elements[r.from]
    const to = m.elements[r.to]
    if (!from || !to) problem(`relationship ${id}`, `A ${r.type} line joins an element that is not there.`)
    else if (!allowedRelationshipTypes(from.type, to.type, r.from === r.to).includes(r.type)) problem(`relationship ${id}`, `A ${from.type} cannot be linked to a ${to.type} as ${r.type}.`)
  }

  const onNote = new Map<string, string>()
  for (const d of Object.values(m.diagrams)) {
    const seen = new Set<string>()
    for (const n of d.nodes) {
      const e = m.elements[n.elementId]
      if (!e) problem(`diagram ${d.name}`, `${d.name} has a box for an element that is not there.`)
      else if (!canPlaceInDiagram(d.type, e.type)) problem(`diagram ${d.name}`, `A ${e.type.replace('_', ' ')} cannot be on ${d.name}, which is a ${d.type} diagram.`)
      if (seen.has(n.elementId)) problem(`diagram ${d.name}`, `${e?.name || 'An element'} is on ${d.name} twice.`)
      seen.add(n.elementId)
      if (e?.type === 'note') {
        if (onNote.has(e.id)) problem(`diagram ${d.name}`, `A note is on ${onNote.get(e.id)} and on ${d.name}. A note belongs to one diagram.`)
        onNote.set(e.id, d.name)
      }
    }
    for (const msg of d.messages ?? []) {
      const ok = Message.safeParse(msg)
      if (!ok.success) problem(`diagram ${d.name}`, `A message on ${d.name} is not whole: ${ok.error.issues[0].message}.`)
      for (const end of [msg.from, msg.to]) if (end !== '' && !seen.has(end)) problem(`diagram ${d.name}`, `The message "${msg.text}" on ${d.name} is joined to a lifeline that is not on the diagram.`)
      if (msg.operationId) {
        const receiver = m.elements[msg.to]
        if (receiver?.type !== 'class' || !(receiver.properties.operations ?? []).some((o) => o.id === msg.operationId)) problem(`diagram ${d.name}`, `The message "${msg.text}" on ${d.name} is a call to an operation that is not there.`)
      }
    }
  }

  for (const l of Object.values(m.lines)) {
    if (!m.relationships[l.relationshipId] || !m.diagrams[l.diagramId]) problem('line', 'A line style is kept for a line or a diagram that is not there.')
  }
  return problems
}
