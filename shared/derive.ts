import type { Element, Relationship, RelationshipType, Stereotype } from './schema'


/* =========================
   Classes from use cases
   ========================= */

// A diagram can fill itself from another one. Each use case suggests a controller class, which does the work, and each use
// case that an actor takes part in also suggests a page, which is what the actor works with. The entity classes, the things
// the system keeps, cannot be told from the names, so they are left for the user to add.

// A class is named by the use case it comes from and its kind, which is how an accepted one is remembered. The row is
// the place of the use case in the diagram, so a page and its controller are shown side by side.
export type SuggestedClass = { key: string; name: string; stereotype: Extract<Stereotype, 'boundary' | 'control'>; row: number }
export type SuggestedLine = { from: string; to: string; type: RelationshipType }

// A class name from a name that may have spaces: the words joined, each starting with a capital, and the kind added.
export function classNameOf(name: string, kind: 'boundary' | 'control'): string {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean)
  const joined = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Unnamed'
  return joined + (kind === 'boundary' ? 'Page' : 'Controller')
}

type Source = { elements: Record<string, Element>; relationships: Relationship[]; onDiagram: string[] }

// The classes and lines a use case diagram suggests. A line is suggested only when both of its ends are on the diagram.
export function suggestClasses({ elements, relationships, onDiagram }: Source): { classes: SuggestedClass[]; lines: SuggestedLine[] } {
  const here = new Set(onDiagram)
  const kind = (id: string) => elements[id]?.type
  const useCases = onDiagram.map((id) => elements[id]).filter((e) => e?.type === 'use_case')

  // The use cases that an actor takes part in.
  const withActor = new Set<string>()
  for (const r of relationships) {
    if (r.type !== 'association' || !here.has(r.from) || !here.has(r.to)) continue
    if (kind(r.from) === 'actor' && kind(r.to) === 'use_case') withActor.add(r.to)
    if (kind(r.from) === 'use_case' && kind(r.to) === 'actor') withActor.add(r.from)
  }

  const pages = useCases.flatMap((e, row): SuggestedClass[] => (withActor.has(e.id) ? [{ key: `${e.id}:boundary`, name: classNameOf(e.name, 'boundary'), stereotype: 'boundary', row }] : []))
  const controllers = useCases.map((e, row): SuggestedClass => ({ key: `${e.id}:control`, name: classNameOf(e.name, 'control'), stereotype: 'control', row }))

  const lines: SuggestedLine[] = [...withActor].filter((id) => here.has(id)).map((id) => ({ from: `${id}:boundary`, to: `${id}:control`, type: 'association' as const }))
  // Keep the pages in the order the use cases were drawn in.
  lines.sort((a, b) => onDiagram.indexOf(a.from.split(':')[0]) - onDiagram.indexOf(b.from.split(':')[0]))
  for (const r of relationships) {
    if (!here.has(r.from) || !here.has(r.to) || kind(r.from) !== 'use_case' || kind(r.to) !== 'use_case') continue
    if (r.type === 'include' || r.type === 'extend') lines.push({ from: `${r.from}:control`, to: `${r.to}:control`, type: 'dependency' })
    else if (r.type === 'generalisation') lines.push({ from: `${r.from}:control`, to: `${r.to}:control`, type: 'generalisation' })
  }
  return { classes: [...pages, ...controllers], lines }
}

// The suggestions that are still waiting: not accepted yet, and not dismissed.
export const pendingClasses = (classes: SuggestedClass[], accepted: Set<string>, dismissed: string[]) =>
  classes.filter((c) => !accepted.has(c.key) && !dismissed.includes(c.key))
