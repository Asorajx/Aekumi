import { z } from 'zod'
import { DIAGRAM_TYPES, Element, isNote, Relationship } from './schema'
import type { Snapshot } from './schema'


/* =========================
   ModelSpec
   ========================= */

// The file format for other tools. Layout is left out because it only affects how things look.
export const ModelSpec = z.object({
  format: z.literal('aekumi-modelspec'),
  version: z.literal(1),
  elements: z.array(Element),
  relationships: z.array(Relationship),
  diagrams: z.array(z.object({ id: z.string(), type: z.enum(DIAGRAM_TYPES), name: z.string(), elementIds: z.array(z.string()) })),
})

export type ModelSpec = z.infer<typeof ModelSpec>

// Notes are only on the picture, so they are left out.
export const toModelSpec = (s: Snapshot): ModelSpec => {
  const notes = new Set(s.elements.filter(isNote).map((e) => e.id))
  return {
    format: 'aekumi-modelspec',
    version: 1,
    elements: s.elements.filter((e) => !notes.has(e.id)),
    relationships: s.relationships,
    diagrams: s.diagrams.map((d) => ({ id: d.id, type: d.type, name: d.name, elementIds: d.nodes.map((n) => n.elementId).filter((id) => !notes.has(id)) })),
  }
}
