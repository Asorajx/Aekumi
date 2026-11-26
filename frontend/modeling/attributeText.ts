import type { Attribute } from '../../shared/schema'


/* =========================
   Attribute text
   ========================= */

// An attribute is typed on the diagram as "name: type".

export const formatAttribute = (a: Pick<Attribute, 'name' | 'type'>) => `${a.name}: ${a.type}`

// Anything missing from the text keeps its old value.
export function parseAttribute(text: string, previous: Pick<Attribute, 'name' | 'type'>) {
  const colon = text.indexOf(':')
  const name = (colon === -1 ? text : text.slice(0, colon)).trim()
  const type = colon === -1 ? '' : text.slice(colon + 1).trim()
  return { name: name || previous.name, type: type || previous.type }
}
