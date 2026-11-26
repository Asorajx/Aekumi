import { z } from 'zod'
import { DIAGRAM_TYPES, Element, Relationship } from './schema'
import type { Snapshot } from './schema'


/* =========================
   ModelSpec
   ========================= */

// The file format for external tools. Layout is left out: it is presentation, not model.
export const ModelSpec = z.object({
  format: z.literal('aekumi-modelspec'),
  version: z.literal(1),
  elements: z.array(Element),
  relationships: z.array(Relationship.omit({ fromAnchor: true, toAnchor: true })),
  diagrams: z.array(z.object({ id: z.string(), type: z.enum(DIAGRAM_TYPES), name: z.string(), elementIds: z.array(z.string()) })),
})

export type ModelSpec = z.infer<typeof ModelSpec>

export const toModelSpec = (s: Snapshot): ModelSpec => ({
  format: 'aekumi-modelspec',
  version: 1,
  elements: s.elements,
  relationships: s.relationships,
  diagrams: s.diagrams.map((d) => ({ id: d.id, type: d.type, name: d.name, elementIds: d.nodes.map((n) => n.elementId) })),
})
