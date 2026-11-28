import { classNameOf } from './derive'
import type { Element, Relationship } from './schema'


/* =========================
   A sequence diagram from a use case
   ========================= */

// One use case fills in a sequence diagram: the actor that takes part calls the page, the page calls the controller, and the
// answers come back. A use case that this one includes is another controller that it calls. Only the first actor is used, so
// the picture is one story. The lifelines are named by the same keys the class diagram uses, so the classes are shared.

export type PlannedLifeline = { key: string; kind: 'actor' | 'boundary' | 'control'; name: string; elementId?: string }
export type PlannedMessage = { from: string; to: string; kind: 'call' | 'return'; text: string }
export type SequencePlan = { lifelines: PlannedLifeline[]; messages: PlannedMessage[] }

// A method name from a name that may have spaces: the words joined, the first small and the rest starting with a capital.
export function methodNameOf(name: string): string {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (words.length === 0) return 'run'
  return words.map((w, i) => (i === 0 ? w[0].toLowerCase() : w[0].toUpperCase()) + w.slice(1)).join('')
}

type Source = { elements: Record<string, Element>; relationships: Relationship[] }

// The lifelines and messages for a use case, or nothing when the id is not a use case.
export function planSequence({ elements, relationships }: Source, useCaseId: string): SequencePlan | null {
  const useCase = elements[useCaseId]
  if (useCase?.type !== 'use_case') return null
  const method = methodNameOf(useCase.name)

  // The actor that takes part, whichever way the association was drawn.
  const actorId = relationships
    .filter((r) => r.type === 'association')
    .map((r) => (r.from === useCaseId ? r.to : r.to === useCaseId ? r.from : ''))
    .find((id) => elements[id]?.type === 'actor')

  const page = `${useCaseId}:boundary`
  const controller = `${useCaseId}:control`
  const lifelines: PlannedLifeline[] = []
  const messages: PlannedMessage[] = []

  if (actorId) {
    lifelines.push({ key: actorId, kind: 'actor', name: elements[actorId].name, elementId: actorId })
    lifelines.push({ key: page, kind: 'boundary', name: classNameOf(useCase.name, 'boundary') })
  }
  lifelines.push({ key: controller, kind: 'control', name: classNameOf(useCase.name, 'control') })

  if (actorId) {
    messages.push({ from: actorId, to: page, kind: 'call', text: method }, { from: page, to: controller, kind: 'call', text: method })
  }

  // The use cases that this one includes are called by the controller, and answer it.
  for (const r of relationships) {
    const included = elements[r.to]
    if (r.type !== 'include' || r.from !== useCaseId || included?.type !== 'use_case') continue
    const key = `${included.id}:control`
    if (!lifelines.some((l) => l.key === key)) lifelines.push({ key, kind: 'control', name: classNameOf(included.name, 'control') })
    messages.push({ from: controller, to: key, kind: 'call', text: methodNameOf(included.name) }, { from: key, to: controller, kind: 'return', text: '' })
  }

  if (actorId) messages.push({ from: controller, to: page, kind: 'return', text: '' }, { from: page, to: actorId, kind: 'return', text: '' })
  return { lifelines, messages }
}
