import { useSyncExternalStore } from 'react'
import { allowedRelationshipTypes, canPlaceInDiagram } from '../../shared/relationshipRules'
import { pendingClasses, suggestClasses } from '../../shared/derive'
import type { SuggestedClass } from '../../shared/derive'
import { isUseCaseType, USE_CASE_TYPES } from '../../shared/schema'
import type { ArchType, Attribute, ClassProps, DiagramNode, DiagramType, Element, Op, Operation, Relationship, RelationshipType, Snapshot, Status, Stereotype, Task, UseCaseType } from '../../shared/schema'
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

const classProps = (elementId: string) => {
  const el = model.elements[elementId]
  if (el.type !== 'class') throw new Error('Only a class has attributes and operations')
  return el.properties
}

// Attributes and operations are edited the same way, so one set of functions serves both lists.
export type ListName = 'attributes' | 'operations'
type Member = Attribute | Operation

const membersOf = (elementId: string, list: ListName): Member[] => classProps(elementId)[list]

const setMembers = (elementId: string, list: ListName, members: Member[], coalesce = false) =>
  updateElement(elementId, { properties: { ...classProps(elementId), [list]: members } as ClassProps }, coalesce)

export function addMember(elementId: string, list: ListName, member: Omit<Attribute, 'id'> | Omit<Operation, 'id'>) {
  const id = uid()
  setMembers(elementId, list, [...membersOf(elementId, list), { id, ...member } as Member])
  return id
}

export const updateMember = (elementId: string, list: ListName, memberId: string, patch: Partial<Attribute> | Partial<Operation>) =>
  setMembers(elementId, list, membersOf(elementId, list).map((m) => (m.id === memberId ? { ...m, ...patch } : m)), true)

export const removeMember = (elementId: string, list: ListName, memberId: string) =>
  setMembers(elementId, list, membersOf(elementId, list).filter((m) => m.id !== memberId))

// Hiding a list also clears it, so a hidden list never holds lines nobody can see. Undo brings both back.
export const setCompartment = (elementId: string, list: ListName, shown: boolean) =>
  updateElement(elementId, {
    properties: {
      ...classProps(elementId),
      ...(shown ? {} : { [list]: [] }),
      [list === 'attributes' ? 'hideAttributes' : 'hideOperations']: shown ? undefined : true,
    },
  })

// A class with no stereotype is a plain class.
export const setStereotype = (elementId: string, stereotype?: Stereotype) =>
  updateElement(elementId, { properties: { ...classProps(elementId), stereotype } })

export const setTechnology = (elementId: string, technology: string) =>
  updateElement(elementId, { properties: { technology } }, true)

const DIAGRAM_NAMES: Record<DiagramType, string> = { class: 'Diagram', architecture: 'Architecture', usecase: 'Use case' }

export function addDiagram(type: DiagramType = 'class') {
  const id = uid()
  const diagram = { id, type, name: `${DIAGRAM_NAMES[type]} ${Object.keys(model.diagrams).length + 1}` }
  run([{ t: 'diagram', diagram }], [{ t: 'diagramDelete', id }])
  return id
}

// A class diagram that follows a use case diagram: it suggests the boundary and control classes for what is drawn there.
// It starts out empty, and the suggestions are accepted into it one by one. Returns '' for any other kind of diagram.
export function createDerivedDiagram(sourceId: string) {
  const source = model.diagrams[sourceId]
  if (source?.type !== 'usecase') return ''
  const id = uid()
  const diagram = { id, type: 'class' as const, name: `Classes for ${source.name}`, sourceId }
  run([{ t: 'diagram', diagram }], [{ t: 'diagramDelete', id }])
  return id
}

// The class a suggestion was accepted as, by the id of the actor or use case it came from.
const acceptedClasses = () =>
  new Map(Object.values(model.elements).flatMap((e) => (e.type === 'class' && e.properties.derivedFrom ? [[e.properties.derivedFrom, e.id] as const] : [])))

// What the use case diagram this diagram follows suggests, leaving out what was accepted or dismissed.
const suggestionsOf = (diagramId: string) => {
  const diagram = model.diagrams[diagramId]
  const source = diagram?.sourceId ? model.diagrams[diagram.sourceId] : undefined
  if (!diagram || !source) return { diagram, classes: [], lines: [] }
  return { diagram, ...suggestClasses({ elements: model.elements, relationships: Object.values(model.relationships), onDiagram: source.nodes.map((n) => n.elementId) }) }
}

export function suggestionsFor(diagramId: string): SuggestedClass[] {
  const { diagram, classes } = suggestionsOf(diagramId)
  return diagram ? pendingClasses(classes, new Set(acceptedClasses().keys()), diagram.dismissed ?? []) : []
}

// Suggestions become real classes, placed where they were shown, with the lines the use case diagram had between them.
// A line is drawn once both of its classes exist. One undo takes it all back.
export function acceptSuggestions(diagramId: string, keys: string[], spots: Record<string, Point>) {
  const { classes, lines } = suggestionsOf(diagramId)
  const have = acceptedClasses()
  const fresh = classes.filter((c) => keys.includes(c.key) && !have.has(c.key))
  if (fresh.length === 0) return

  const made = new Map<string, string>()
  const ops: Op[] = []
  fresh.forEach((c, i) => {
    const id = uid()
    made.set(c.key, id)
    const element: Element = {
      id, type: 'class', name: c.name, description: '', parentId: null,
      properties: { attributes: [], operations: [], stereotype: c.stereotype, derivedFrom: c.key },
    }
    ops.push({ t: 'element', element }, nodeOp(diagramId, { elementId: id, ...(spots[c.key] ?? { x: 60 + i * 30, y: 60 + i * 30 }) }))
  })
  for (const line of lines) {
    const from = made.get(line.from) ?? have.get(line.from)
    const to = made.get(line.to) ?? have.get(line.to)
    if (!from || !to || !(made.has(line.from) || made.has(line.to))) continue
    const exists = Object.values(model.relationships).some((r) => r.type === line.type && ((r.from === from && r.to === to) || (r.from === to && r.to === from)))
    if (!exists) ops.push({ t: 'relationship', relationship: { id: uid(), type: line.type, from, to } })
  }
  run(ops, [...made.values()].map((id) => ({ t: 'elementDelete' as const, id })))
}

// Suggestions that are not wanted. They are left out from now on, and Undo brings them back.
export function dismissSuggestions(diagramId: string, keys: string[]) {
  const { nodes: _nodes, ...before } = model.diagrams[diagramId]
  const dismissed = [...new Set([...(before.dismissed ?? []), ...keys])]
  run([{ t: 'diagram', diagram: { ...before, dismissed } }], [{ t: 'diagram', diagram: before }])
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
export function addClass(diagramId: string, at?: Point, stereotype?: Stereotype) {
  const id = uid()
  const name = stereotype ? `New${stereotype[0].toUpperCase()}${stereotype.slice(1)}` : 'NewClass'
  const element: Element = { id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations: [], stereotype } }
  run([{ t: 'element', element }, nodeOp(diagramId, nextNode(diagramId, id, at))], [{ t: 'elementDelete', id }])
  return id
}

const USE_CASE_NAMES: Record<UseCaseType, string> = { actor: 'New actor', use_case: 'New use case', system_boundary: 'System' }

// A system boundary starts out big enough to hold use cases.
const BOUNDARY_SIZE = { width: 380, height: 260 }

// Creates a new building block (container, datastore, and so on), or an actor, use case or system boundary, and places it
// in one diagram.
export function addElement(diagramId: string, type: ArchType | UseCaseType, at?: Point) {
  const id = uid()
  const base = { id, description: '', parentId: null }
  const element: Element = isUseCaseType(type)
    ? { ...base, type, name: USE_CASE_NAMES[type], properties: {} }
    : { ...base, type, name: `New ${type.replace('_', ' ')}`, properties: { technology: '' } }
  const node = nextNode(diagramId, id, at)
  run([{ t: 'element', element }, nodeOp(diagramId, type === 'system_boundary' ? { ...node, ...BOUNDARY_SIZE } : node)], [{ t: 'elementDelete', id }])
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
  const spot = (id: string): Omit<DiagramNode, 'elementId'> => source?.nodes.find((n) => n.elementId === id) ?? { x: 60, y: 60 }
  const dx = at ? at.x - Math.min(...copied.map((id) => spot(id).x)) : shift
  const dy = at ? at.y - Math.min(...copied.map((id) => spot(id).y)) : shift
  copied.forEach((id) => {
    const original = model.elements[id]
    ops.push({ t: 'element', element: { ...structuredClone(original), id: newId.get(id)!, name: `${original.name} copy` } })
    ops.push(nodeOp(diagramId, { elementId: newId.get(id)!, x: spot(id).x + dx, y: spot(id).y + dy, width: spot(id).width, height: spot(id).height }))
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
export function moveNodes(diagramId: string, moves: DiagramNode[], ends: Record<string, Pick<Relationship, 'drawnFrom' | 'drawnTo'>> = {}) {
  const nodes = model.diagrams[diagramId].nodes
  // Nodes that are not here or did not actually move are skipped, so a drag reported twice is one step.
  const moved = moves.filter((m) => nodes.some((n) => n.elementId === m.elementId && (n.x !== m.x || n.y !== m.y)))
  if (moved.length === 0) return
  // Only the position changes, so a box keeps the size it was given.
  const before = (m: DiagramNode) => nodes.find((n) => n.elementId === m.elementId)!
  // The lines on the boxes keep the crosses they were drawn to, unless they were given others to choose from.
  const changed = Object.keys(ends).map((id) => model.relationships[id]).filter(Boolean)
  run(
    [
      ...moved.map((m) => nodeOp(diagramId, { ...before(m), x: m.x, y: m.y })),
      ...changed.map((r): Op => ({ t: 'relationship', relationship: { ...r, ...ends[r.id] } })),
    ],
    [...moved.map((m) => nodeOp(diagramId, before(m))), ...changed.map((r): Op => ({ t: 'relationship', relationship: r }))],
  )
}

// A box was resized by hand. Dragging a top or left edge moves the box too, so the position is saved with the size.
export function resizeNode(diagramId: string, elementId: string, box: { x: number; y: number; width: number; height: number }) {
  const before = model.diagrams[diagramId].nodes.find((n) => n.elementId === elementId)
  if (!before) return
  if (before.x === box.x && before.y === box.y && before.width === box.width && before.height === box.height) return
  run([nodeOp(diagramId, { ...before, ...box })], [nodeOp(diagramId, before)])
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

// How a line looks. Typing a width counts as one step.
export function updateRelationship(id: string, patch: Partial<Pick<Relationship, 'dashed' | 'width' | 'startEnd' | 'endEnd' | 'elbow' | 'elbowAt' | 'elbowOut' | 'fromAnchor' | 'toAnchor' | 'drawnFrom' | 'drawnTo'>>) {
  const before = model.relationships[id]
  if (!before) return
  run([{ t: 'relationship', relationship: { ...before, ...patch } }], [{ t: 'relationship', relationship: before }], `relationship:${id}`)
}

// Changing the kind of a line gives it the look of that kind, so the changes made to the old look are dropped.
// A kind the two elements cannot have is ignored.
export function setRelationshipType(id: string, type: RelationshipType) {
  const before = model.relationships[id]
  if (!before || before.type === type) return
  if (!allowedRelationshipTypes(model.elements[before.from].type, model.elements[before.to].type).includes(type)) return
  const { dashed: _dashed, startEnd: _startEnd, endEnd: _endEnd, ...rest } = before
  run([{ t: 'relationship', relationship: { ...rest, type } }], [{ t: 'relationship', relationship: before }])
}

// Whether an end of a line can be moved to an element: not onto the element at its other end, and only where the rules
// allow a line between the two.
export function canReconnect(id: string, end: 'from' | 'to', elementId: string): boolean {
  const line = model.relationships[id]
  if (!line || !model.elements[elementId]) return false
  const from = end === 'from' ? elementId : line.from
  const to = end === 'to' ? elementId : line.to
  return from !== to && allowedRelationshipTypes(model.elements[from].type, model.elements[to].type).length > 0
}

// One end of a line is moved to another class, or to another cross of the same one. The end lets go of the crosses it had
// and takes the ones it is given, if any, and the other end is left as it was. The kind and look of the line stay.
// A line from a class to itself, or between two elements the rules do not allow, is ignored.
export function reconnectRelationship(id: string, end: 'from' | 'to', elementId: string, ends: Pick<Relationship, 'fromAnchor' | 'toAnchor' | 'drawnFrom' | 'drawnTo'>) {
  const before = model.relationships[id]
  if (!before || !canReconnect(id, end, elementId)) return
  const from = end === 'from' ? elementId : before.from
  const to = end === 'to' ? elementId : before.to
  const kinds = allowedRelationshipTypes(model.elements[from].type, model.elements[to].type)
  const side = end === 'from' ? { fromAnchor: undefined, drawnFrom: undefined } : { toAnchor: undefined, drawnTo: undefined }
  const type = kinds.includes(before.type) ? before.type : kinds[0]
  const relationship: Relationship = { ...before, type, from, to, ...side, ...ends }
  if (JSON.stringify(relationship) === JSON.stringify(before)) return
  run([{ t: 'relationship', relationship }], [{ t: 'relationship', relationship: before }])
}

// The rules pick the type; a connection they do not allow is ignored.
export function addRelationship(from: string, to: string, anchors: Pick<Relationship, 'fromAnchor' | 'toAnchor' | 'drawnFrom' | 'drawnTo'> = {}) {
  const type = allowedRelationshipTypes(model.elements[from].type, model.elements[to].type)[0]
  if (!type || from === to) return
  // A plain association between an actor and a use case has no arrowhead.
  const plain = type === 'association' && [from, to].some((id) => (USE_CASE_TYPES as readonly string[]).includes(model.elements[id].type))
  const relationship: Relationship = { id: uid(), type, from, to, ...(plain ? { endEnd: 'none' as const } : {}), ...anchors }
  run([{ t: 'relationship', relationship }], [{ t: 'relationshipDelete', id: relationship.id }])
}
