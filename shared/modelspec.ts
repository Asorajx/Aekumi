import { z } from 'zod'
import { DIAGRAM_TYPES, Element, Relationship } from './schema'
import type { Snapshot } from './schema'


/* =========================
   ModelSpec
   ========================= */

// The file format for other tools. Layout is left out because it only affects how things look.
export const ModelSpec = z.object({
  format: z.literal('aekumi-modelspec'),
  version: z.literal(1),
  elements: z.array(Element),
  relationships: z.array(Relationship.omit({ fromAnchor: true, toAnchor: true, drawnFrom: true, drawnTo: true, dashed: true, width: true, startEnd: true, endEnd: true, elbow: true, elbowAt: true, elbowOut: true })),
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
