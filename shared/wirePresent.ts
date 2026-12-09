import type { WireEvent } from './schema'
import type { WireKind } from './wireKinds'


/* =========================
   Presenting a screen
   ========================= */

// What is needed of a part to present a screen: the part it is inside, what it is, whether it starts hidden, and what it does when it is clicked.
export type PresentPart = { id: string; parentId: string | null; kind: WireKind; hidden?: boolean; events?: WireEvent[] }

// The parts that are shown for a screen: the screen and everything inside it, except what is hidden and what is inside it. A modal starts hidden and
// a part that starts hidden stays so, until a click shows it. "shown" holds what clicks have changed.
export function visibleIds(parts: PresentPart[], screenId: string, shown: Record<string, boolean>): Set<string> {
  const byId = new Map(parts.map((p) => [p.id, p]))
  const visible = (id: string): boolean => {
    if (id === screenId) return true
    const part = byId.get(id)
    if (!part?.parentId) return false
    const on = shown[id] ?? !(part.kind === 'modal' || part.hidden)
    return on && visible(part.parentId)
  }
  return new Set(parts.filter((p) => visible(p.id)).map((p) => p.id))
}

// What a click on a part does: the first click event on the part, or else on the nearest part around it, such as a button's card.
export function clickEvent(parts: PresentPart[], id: string): WireEvent | undefined {
  const byId = new Map(parts.map((p) => [p.id, p]))
  for (let part = byId.get(id); part; part = part.parentId ? byId.get(part.parentId) : undefined) {
    const event = part.events?.find((e) => e.on === 'click')
    if (event) return event
  }
  return undefined
}

// The screen a part is on: the part at the top of the parts around it.
export function screenOf(parts: PresentPart[], id: string): string {
  const byId = new Map(parts.map((p) => [p.id, p]))
  let top = id
  for (let part = byId.get(top); part?.parentId && byId.has(part.parentId); part = byId.get(top)) top = part.parentId
  return top
}
