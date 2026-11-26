import { z } from 'zod'


/* =========================
   Element properties
   ========================= */

export const Attribute = z.object({ id: z.string(), name: z.string(), type: z.string() })
export const ClassProps = z.object({ attributes: z.array(Attribute) })
export const ArchProps = z.object({ technology: z.string() })


/* =========================
   Model
   ========================= */

export const ARCH_TYPES = ['system', 'container', 'component', 'external_system', 'datastore', 'screen'] as const
export const DIAGRAM_TYPES = ['class', 'architecture'] as const
export const RELATIONSHIP_TYPES = ['association', 'uses', 'realised_by'] as const

const elementBase = { id: z.string(), name: z.string(), description: z.string(), parentId: z.string().nullable() }

// The properties must match the type, so a class never carries building-block data.
export const Element = z.union([
  z.object({ ...elementBase, type: z.literal('class'), properties: ClassProps }),
  z.object({ ...elementBase, type: z.enum(ARCH_TYPES), properties: ArchProps }),
])

// Where a line meets a node when the user placed it themselves: a side, and how far along it (0 to 1).
// A line with no anchor chooses the side that faces the other node.
export const Anchor = z.object({ side: z.enum(['top', 'right', 'bottom', 'left']), offset: z.number().min(0).max(1) })

export const Relationship = z.object({
  id: z.string(),
  type: z.enum(RELATIONSHIP_TYPES),
  from: z.string(),
  to: z.string(),
  fromAnchor: Anchor.nullable().optional(),
  toAnchor: Anchor.nullable().optional(),
})

export const DiagramNode = z.object({ elementId: z.string(), x: z.number(), y: z.number() })
export const Diagram = z.object({ id: z.string(), type: z.enum(DIAGRAM_TYPES), name: z.string(), nodes: z.array(DiagramNode) })

export const STATUSES = ['backlog', 'ready', 'in_progress', 'review', 'done'] as const

// A task links to the elements it is about, so the links live on the task.
export const Task = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  status: z.enum(STATUSES),
  position: z.number(),
  elementIds: z.array(z.string()),
})

export type Status = (typeof STATUSES)[number]
export type Task = z.infer<typeof Task>
export type ArchType = (typeof ARCH_TYPES)[number]
export type DiagramType = (typeof DIAGRAM_TYPES)[number]
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number]
export type ElementType = Element['type']
export type Attribute = z.infer<typeof Attribute>
export type Element = z.infer<typeof Element>
export type Anchor = z.infer<typeof Anchor>
export type Relationship = z.infer<typeof Relationship>
export type DiagramNode = z.infer<typeof DiagramNode>
export type Diagram = z.infer<typeof Diagram>

export type Snapshot = {
  file: string
  untitled: boolean
  elements: Element[]
  relationships: Relationship[]
  diagrams: Diagram[]
  tasks: Task[]
}


/* =========================
   Write operations
   ========================= */

// Each UI change is sent to storage as one of these.
export type Op =
  | { t: 'element'; element: Element }
  | { t: 'elementDelete'; id: string }
  | { t: 'relationship'; relationship: Relationship }
  | { t: 'relationshipDelete'; id: string }
  | { t: 'diagram'; diagram: { id: string; type: DiagramType; name: string } }
  | { t: 'task'; task: Task }
  | { t: 'taskDelete'; id: string }
  | { t: 'diagramDelete'; id: string }
  | { t: 'node'; diagramId: string; node: DiagramNode }
  | { t: 'nodeDelete'; diagramId: string; elementId: string }
