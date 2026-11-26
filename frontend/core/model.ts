import { useSyncExternalStore } from 'react'
import { allowedRelationshipTypes, canPlaceInDiagram } from '../../shared/relationshipRules'
import type { Anchor, ArchType, Attribute, DiagramNode, DiagramType, Element, Op, Relationship, Snapshot, Status, Task } from '../../shared/schema'
import { emptyHistory, record, redoStep, undoStep } from './history'
import { emptyModel, fromSnapshot, reduce } from './reducer'
import type { Model } from './reducer'


/* =========================
   Store
   ========================= */

const uid = () => crypto.randomUUID().slice(0, 8)

let model = emptyModel
let history = emptyHistory

const listeners = new Set<() => void>()

function set(next: typeof model) {
  model = next
  listeners.forEach((l) => l())
}

const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb))

export const getModel = () => model

export const useModel = () => useSyncExternalStore(subscribe, getModel)

// Whether there is anything to undo or redo, for the buttons. The counts are joined into a string so React can tell when they change.
export function useHistoryState() {
  const counts = useSyncExternalStore(subscribe, () => `${history.undo.length}:${history.redo.length}`)
  const [undos, redos] = counts.split(':').map(Number)
  return { canUndo: undos > 0, canRedo: redos > 0 }
}

let session = 0

export function loadModel(s: Snapshot) {
  history = emptyHistory
  set(fromSnapshot(s, ++session))
}

export function closeModel() {
  history = emptyHistory
  set({ ...emptyModel, session: ++session })
}

// The untitled project was saved to a file. Work and undo history carry on unchanged.
export function markSaved(file: string) {
  set({ ...model, file, untitled: false })
}

export const windowTitle = (m: Pick<Model, 'file' | 'untitled'>) =>
  m.file ? `${projectName(m)} - Aekumi` : 'Aekumi'

export const projectName = (m: Pick<Model, 'file' | 'untitled'>) =>
  m.untitled || !m.file ? 'Untitled' : m.file.split(/[\\/]/).pop()!.replace(/\.aekumi$/, '')


/* =========================
   Saving and history
   ========================= */

// Updates the screen, then sends the same changes to the project file.
function apply(ops: Op[]) {
  set(ops.reduce(reduce, model))
  window.aekumi.write(ops).catch(console.error)
}

function run(forward: Op[], inverse: Op[], key?: string) {
  // The history is updated first, so anything listening sees it along with the change.
  history = record(history, { key, time: Date.now(), forward, inverse })
  apply(forward)
}

export function undo() {
  const step = undoStep(history)
  if (!step) return
  history = step.history
  apply(step.ops)
}

export function redo() {
  const step = redoStep(history)
  if (!step) return
  history = step.history
  apply(step.ops)
}


/* =========================
   Actions
   ========================= */

const nodeOp = (diagramId: string, node: DiagramNode): Op => ({ t: 'node', diagramId, node })

type ElementPatch = { name?: string; description?: string; properties?: Element['properties'] }

// The properties must suit the element's type; storage checks this with Zod.
export function updateElement(id: string, patch: ElementPatch, coalesce = false) {
  const before = model.elements[id]
  run([{ t: 'element', element: { ...before, ...patch } as Element }], [{ t: 'element', element: before }], coalesce ? `element:${id}` : undefined)
}

const attributesOf = (elementId: string) => {
  const el = model.elements[elementId]
  return el.type === 'class' ? el.properties.attributes : []
}

const setAttributes = (elementId: string, attributes: Attribute[], coalesce = false) =>
  updateElement(elementId, { properties: { attributes } }, coalesce)

export function addAttribute(elementId: string, attribute: { name: string; type: string }) {
  const id = uid()
  setAttributes(elementId, [...attributesOf(elementId), { id, ...attribute }])
  return id
}

export const updateAttribute = (elementId: string, attrId: string, patch: Partial<Attribute>) =>
  setAttributes(elementId, attributesOf(elementId).map((a) => (a.id === attrId ? { ...a, ...patch } : a)), true)

export const removeAttribute = (elementId: string, attrId: string) =>
  setAttributes(elementId, attributesOf(elementId).filter((a) => a.id !== attrId))

export const setTechnology = (elementId: string, technology: string) =>
  updateElement(elementId, { properties: { technology } }, true)

const DIAGRAM_NAMES: Record<DiagramType, string> = { class: 'Diagram', architecture: 'Architecture' }

export function addDiagram(type: DiagramType = 'class') {
  const id = uid()
  const diagram = { id, type, name: `${DIAGRAM_NAMES[type]} ${Object.keys(model.diagrams).length + 1}` }
  run([{ t: 'diagram', diagram }], [{ t: 'diagramDelete', id }])
  return id
}

export function renameDiagram(id: string, name: string) {
  const { nodes: _nodes, ...before } = model.diagrams[id]
  run([{ t: 'diagram', diagram: { ...before, name } }], [{ t: 'diagram', diagram: before }])
}

// Only the layout is lost; the elements stay in the model.
export function deleteDiagram(id: string) {
  const { nodes, ...diagram } = model.diagrams[id]
  run([{ t: 'diagramDelete', id }], [{ t: 'diagram', diagram }, ...nodes.map((n) => nodeOp(id, n))])
}

type Point = { x: number; y: number }

// A new node goes where it was asked for, or steps down and to the right of the others.
const nextNode = (diagramId: string, elementId: string, at?: Point): DiagramNode => {
  if (at) return { elementId, ...at }
  const count = model.diagrams[diagramId].nodes.length
  return { elementId, x: 60 + count * 30, y: 60 + count * 30 }
}

// Creates a new class and places it in one diagram.
export function addClass(diagramId: string, at?: Point) {
  const id = uid()
  const element: Element = { id, type: 'class', name: 'NewClass', description: '', parentId: null, properties: { attributes: [] } }
  run([{ t: 'element', element }, nodeOp(diagramId, nextNode(diagramId, id, at))], [{ t: 'elementDelete', id }])
  return id
}

// Creates a new building block (container, datastore, and so on) and places it in one diagram.
export function addElement(diagramId: string, type: ArchType, at?: Point) {
  const id = uid()
  const element: Element = { id, type, name: `New ${type.replace('_', ' ')}`, description: '', parentId: null, properties: { technology: '' } }
  run([{ t: 'element', element }, nodeOp(diagramId, nextNode(diagramId, id, at))], [{ t: 'elementDelete', id }])
  return id
}

// Copies elements, and the connections between them, as new elements in one diagram. They are shifted so
// they do not sit exactly on the originals, or with their top left corner at a point. Elements this kind of
// diagram cannot hold are skipped. Returns the new ids.
export function pasteElements(fromDiagramId: string, ids: string[], diagramId: string, shift: number, at?: Point) {
  const diagram = model.diagrams[diagramId]
  const source = model.diagrams[fromDiagramId]
  const copied = ids.filter((id) => model.elements[id] && canPlaceInDiagram(diagram.type, model.elements[id].type))
  if (copied.length === 0) return []

  const newId = new Map(copied.map((id) => [id, uid()]))
  const ops: Op[] = []
  const spot = (id: string) => source?.nodes.find((n) => n.elementId === id) ?? { x: 60, y: 60 }
  const dx = at ? at.x - Math.min(...copied.map((id) => spot(id).x)) : shift
  const dy = at ? at.y - Math.min(...copied.map((id) => spot(id).y)) : shift
  copied.forEach((id) => {
    const original = model.elements[id]
    ops.push({ t: 'element', element: { ...structuredClone(original), id: newId.get(id)!, name: `${original.name} copy` } })
    ops.push(nodeOp(diagramId, { elementId: newId.get(id)!, x: spot(id).x + dx, y: spot(id).y + dy }))
  })
  Object.values(model.relationships)
    .filter((r) => newId.has(r.from) && newId.has(r.to))
    .forEach((r) => ops.push({ t: 'relationship', relationship: { ...r, id: uid(), from: newId.get(r.from)!, to: newId.get(r.to)! } }))
  run(ops, [...newId.values()].map((id) => ({ t: 'elementDelete' as const, id })))
  return [...newId.values()]
}

// Shows an existing element in another diagram.
export function placeElement(diagramId: string, elementId: string, at?: Point) {
  const diagram = model.diagrams[diagramId]
  if (!canPlaceInDiagram(diagram.type, model.elements[elementId].type)) return
  if (diagram.nodes.some((n) => n.elementId === elementId)) return
  run([nodeOp(diagramId, nextNode(diagramId, elementId, at))], [{ t: 'nodeDelete', diagramId, elementId }])
}

// Layout only: never touches the element. Nodes moved together are one undo step.
export function moveNodes(diagramId: string, moves: DiagramNode[]) {
  const nodes = model.diagrams[diagramId].nodes
  // Nodes that are not here or did not actually move are skipped, so a drag reported twice is one step.
  const moved = moves.filter((m) => nodes.some((n) => n.elementId === m.elementId && (n.x !== m.x || n.y !== m.y)))
  if (moved.length === 0) return
  run(
    moved.map((m) => nodeOp(diagramId, m)),
    moved.map((m) => nodeOp(diagramId, nodes.find((n) => n.elementId === m.elementId)!)),
  )
}

// Removes the element from one diagram only; the model keeps it.
export function removeFromDiagram(diagramId: string, elementId: string) {
  const before = model.diagrams[diagramId].nodes.find((n) => n.elementId === elementId)!
  run([{ t: 'nodeDelete', diagramId, elementId }], [nodeOp(diagramId, before)])
}

// Removes the element, its relationships and its place in every diagram.
export function deleteElement(elementId: string) {
  const relationships = Object.values(model.relationships).filter((r) => r.from === elementId || r.to === elementId)
  const nodes = Object.values(model.diagrams).flatMap((d) => d.nodes.filter((n) => n.elementId === elementId).map((n) => nodeOp(d.id, n)))
  const tasks = Object.values(model.tasks).filter((t) => t.elementIds.includes(elementId))
  run(
    [{ t: 'elementDelete', id: elementId }],
    [
      { t: 'element', element: model.elements[elementId] },
      ...relationships.map((relationship): Op => ({ t: 'relationship', relationship })),
      ...nodes,
      ...tasks.map((task): Op => ({ t: 'task', task })), // Restores the links the delete removed.
    ],
  )
}

export function addTask(status: Status) {
  const id = uid()
  const task: Task = { id, title: 'New task', description: '', status, position: nextPosition(), elementIds: [] }
  run([{ t: 'task', task }], [{ t: 'taskDelete', id }])
  return id
}

export function updateTask(id: string, patch: Partial<Task>, coalesce = false) {
  const before = model.tasks[id]
  run([{ t: 'task', task: { ...before, ...patch } }], [{ t: 'task', task: before }], coalesce ? `task:${id}` : undefined)
}

// Moving to a column puts the task at the end of it.
export function moveTask(id: string, status: Status) {
  if (model.tasks[id]?.status !== status) updateTask(id, { status, position: nextPosition() })
}

export function deleteTask(id: string) {
  run([{ t: 'taskDelete', id }], [{ t: 'task', task: model.tasks[id] }])
}

const nextPosition = () => Math.max(0, ...Object.values(model.tasks).map((t) => t.position)) + 1

export function deleteRelationship(id: string) {
  run([{ t: 'relationshipDelete', id }], [{ t: 'relationship', relationship: model.relationships[id] }])
}

// The rules pick the type; a connection they do not allow is ignored.
export function addRelationship(from: string, to: string, anchors: { fromAnchor?: Anchor; toAnchor?: Anchor } = {}) {
  const type = allowedRelationshipTypes(model.elements[from].type, model.elements[to].type)[0]
  if (!type || from === to) return
  const relationship: Relationship = { id: uid(), type, from, to, ...anchors }
  run([{ t: 'relationship', relationship }], [{ t: 'relationshipDelete', id: relationship.id }])
}
