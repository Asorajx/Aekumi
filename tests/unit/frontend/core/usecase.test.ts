import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lineKey } from '../../../../frontend/core/reducer'
import type { Op, Snapshot } from '../../../../shared/schema'
import {
  acceptSuggestions, addDiagram, addElement, addRelationship, createDerivedDiagram, createSequenceDiagram, dismissSuggestions, getModel, loadModel, placeElement, setRelationshipType, suggestionsFor, undo, updateElement,
} from '../../../../frontend/core/model'


/* =========================
   Fixtures
   ========================= */

const snapshot: Snapshot = { file: 'x.aekumi', untitled: false, elements: [], relationships: [], diagrams: [], tasks: [] }
const write = vi.fn<(ops: Op[]) => Promise<void>>(async () => {})

beforeEach(() => {
  vi.stubGlobal('window', { aekumi: { write } })
  write.mockClear()
  loadModel(structuredClone(snapshot))
})


/* =========================
   Use case diagrams
   ========================= */

describe('use case diagrams', () => {
  it('addDiagram creates a use case diagram with its own name', () => {
    const id = addDiagram('usecase')
    expect(getModel().diagrams[id]).toMatchObject({ type: 'usecase', name: 'Use case 1' })
  })

  it('addElement creates an actor, a use case and a system boundary, each placed in the diagram', () => {
    const diagram = addDiagram('usecase')
    const actor = addElement(diagram, 'actor')
    const useCase = addElement(diagram, 'use_case')
    const boundary = addElement(diagram, 'system_boundary')
    expect(getModel().elements[actor]).toMatchObject({ type: 'actor', name: 'New actor', properties: {} })
    expect(getModel().elements[useCase]).toMatchObject({ type: 'use_case', name: 'New use case' })
    expect(getModel().elements[boundary]).toMatchObject({ type: 'system_boundary', name: 'System' })
    expect(getModel().diagrams[diagram].nodes.map((n) => n.elementId)).toEqual([actor, useCase, boundary])
  })

  it('a system boundary starts out big enough to hold use cases', () => {
    const diagram = addDiagram('usecase')
    const boundary = addElement(diagram, 'system_boundary')
    const node = getModel().diagrams[diagram].nodes.find((n) => n.elementId === boundary)!
    expect(node.width).toBeGreaterThan(300)
    expect(node.height).toBeGreaterThan(200)
  })

  it('a line from an actor to a use case is a plain association, and undo removes it', () => {
    const diagram = addDiagram('usecase')
    const actor = addElement(diagram, 'actor')
    const useCase = addElement(diagram, 'use_case')
    addRelationship(diagram, actor, useCase)
    const [line] = Object.values(getModel().relationships)
    expect(line).toMatchObject({ type: 'association', from: actor, to: useCase })
    expect(getModel().lines[lineKey(diagram, line.id)]).toMatchObject({ endEnd: 'none' })
    undo()
    expect(Object.values(getModel().relationships)).toHaveLength(0)
  })

  it('lines between use cases start as an include, and a boundary takes no lines', () => {
    const diagram = addDiagram('usecase')
    const one = addElement(diagram, 'use_case')
    const two = addElement(diagram, 'use_case')
    const boundary = addElement(diagram, 'system_boundary')
    addRelationship(diagram, one, two)
    addRelationship(diagram, one, boundary)
    expect(Object.values(getModel().relationships).map((r) => r.type)).toEqual(['include'])
  })

  it('only use case elements can be placed in a use case diagram', () => {
    const classes = addDiagram('class')
    const diagram = addDiagram('usecase')
    const actor = addElement(diagram, 'actor')
    placeElement(classes, actor)
    expect(getModel().diagrams[classes].nodes).toHaveLength(0)
  })
})


/* =========================
   Classes from a use case diagram
   ========================= */

describe('classes from a use case diagram', () => {
  // A customer who pays, and a use case that includes another.
  const drawn = () => {
    const uc = addDiagram('usecase')
    const customer = addElement(uc, 'actor')
    const pay = addElement(uc, 'use_case')
    const order = addElement(uc, 'use_case')
    updateElement(customer, { name: 'Customer' })
    updateElement(pay, { name: 'Pay' })
    updateElement(order, { name: 'Place order' })
    addRelationship(uc, customer, pay)
    addRelationship(uc, order, pay) // An include.
    return { uc, customer, pay, order }
  }

  it('createDerivedDiagram makes an empty class diagram that follows the use case diagram, and undo removes it', () => {
    const { uc } = drawn()
    const id = createDerivedDiagram(uc)
    expect(getModel().diagrams[id]).toMatchObject({ type: 'class', sourceId: uc, nodes: [] })
    expect(getModel().diagrams[id].name).toContain(getModel().diagrams[uc].name)
    undo()
    expect(getModel().diagrams[id]).toBeUndefined()
  })

  it('only a use case diagram can be followed', () => {
    const classes = addDiagram('class')
    expect(createDerivedDiagram(classes)).toBe('')
  })

  it('lists a page for the use case the actor takes part in and a controller for each use case as suggestions', () => {
    const { uc } = drawn()
    const id = createDerivedDiagram(uc)
    expect(suggestionsFor(id).map((c) => c.name)).toEqual(['PayPage', 'PayController', 'PlaceOrderController'])
  })

  it('accepting suggestions creates the classes where asked, joined to each other, in one undo step', () => {
    const { uc, pay } = drawn()
    const id = createDerivedDiagram(uc)
    acceptSuggestions(id, [`${pay}:boundary`, `${pay}:control`], { [`${pay}:boundary`]: { x: 10, y: 20 }, [`${pay}:control`]: { x: 300, y: 20 } })

    const classes = Object.values(getModel().elements).filter((e) => e.type === 'class')
    expect(classes.map((c) => c.name).sort()).toEqual(['PayController', 'PayPage'])
    const page = classes.find((c) => c.name === 'PayPage')!
    expect(page.type === 'class' && page.properties).toMatchObject({ stereotype: 'boundary', derivedFrom: `${pay}:boundary` })
    expect(getModel().diagrams[id].nodes).toHaveLength(2)
    expect(getModel().diagrams[id].nodes.find((n) => n.elementId === page.id)).toMatchObject({ x: 10, y: 20 })
    const links = Object.values(getModel().relationships).filter((r) => classes.some((c) => c.id === r.from))
    expect(links).toHaveLength(1)
    expect(links[0]).toMatchObject({ type: 'association', from: page.id })

    undo()
    expect(Object.values(getModel().elements).filter((e) => e.type === 'class')).toHaveLength(0)
    expect(getModel().diagrams[id].nodes).toHaveLength(0)
  })

  it('accepted suggestions are not suggested again, and a line is drawn once both of its ends are accepted', () => {
    const { uc, pay, order } = drawn()
    const id = createDerivedDiagram(uc)
    acceptSuggestions(id, [`${pay}:control`], { [`${pay}:control`]: { x: 0, y: 0 } })
    expect(suggestionsFor(id).map((c) => c.key)).toEqual([`${pay}:boundary`, `${order}:control`])
    acceptSuggestions(id, [`${order}:control`], { [`${order}:control`]: { x: 0, y: 100 } })
    const dependencies = Object.values(getModel().relationships).filter((r) => r.type === 'dependency')
    expect(dependencies).toHaveLength(1) // Placing an order includes paying.
    acceptSuggestions(id, [`${pay}:control`, `${order}:control`], {}) // Already accepted, so nothing happens twice.
    expect(Object.values(getModel().elements).filter((e) => e.type === 'class')).toHaveLength(2)
  })

  it('a dismissed suggestion is left out, and undo brings it back', () => {
    const { uc, pay } = drawn()
    const id = createDerivedDiagram(uc)
    dismissSuggestions(id, [`${pay}:boundary`])
    expect(suggestionsFor(id).map((c) => c.key)).not.toContain(`${pay}:boundary`)
    undo()
    expect(suggestionsFor(id).map((c) => c.key)).toContain(`${pay}:boundary`)
  })

  it('a class diagram that follows nothing has no suggestions', () => {
    expect(suggestionsFor(addDiagram('class'))).toEqual([])
  })
})


/* =========================
   Sequence diagram from a use case
   ========================= */

// An actor and a use case that it takes part in, and a second use case that the first includes.
const drawn = () => {
  const diagram = addDiagram('usecase')
  const actor = addElement(diagram, 'actor')
  const useCase = addElement(diagram, 'use_case')
  const other = addElement(diagram, 'use_case')
  updateElement(actor, { name: 'Customer' })
  updateElement(useCase, { name: 'Place order' })
  updateElement(other, { name: 'Pay' })
  addRelationship(diagram, actor, useCase)
  addRelationship(diagram, useCase, other)
  const include = Object.values(getModel().relationships).find((r) => r.from === useCase && r.to === other)!
  setRelationshipType(include.id, 'include')
  return { diagram, actor, useCase, other, include }
}

describe('a sequence diagram from a use case', () => {
  it('has the actor, the page and the controller across, the messages in order, and makes the classes and their operations', () => {
    const { actor, useCase } = drawn()
    const id = createSequenceDiagram(useCase)
    const diagram = getModel().diagrams[id]
    expect(diagram).toMatchObject({ type: 'sequence', name: 'Sequence for Place order' })
    expect(diagram.nodes.map((n) => getModel().elements[n.elementId].name)).toEqual(['Customer', 'PlaceOrderPage', 'PlaceOrderController', 'PayController'])
    expect(diagram.nodes[0].elementId).toBe(actor)
    expect(diagram.messages!.map((m) => m.kind)).toEqual(['call', 'call', 'call', 'return', 'return', 'return'])
    const page = Object.values(getModel().elements).find((e) => e.type === 'class' && e.name === 'PlaceOrderPage')!
    expect(page.type === 'class' && page.properties.operations.map((o) => o.name)).toEqual(['placeOrder'])
    expect(page.type === 'class' && page.properties.derivedFrom).toBe(`${useCase}:boundary`)
    // The call to the page is a call to the operation that was made on it.
    expect(page.type === 'class' && diagram.messages![0].operationId).toBe(page.type === 'class' && page.properties.operations[0].id)
    expect(diagram.messages![3].operationId).toBeUndefined() // A return is only text.
  })

  it('puts every lifeline and message on the grid, with the messages a row apart', () => {
    const { useCase } = drawn()
    const id = createSequenceDiagram(useCase)
    const diagram = getModel().diagrams[id]
    expect(diagram.nodes.every((n) => n.x % 10 === 0 && n.y % 10 === 0)).toBe(true)
    const ys = diagram.messages!.map((m) => m.y!)
    expect(ys.every((y) => y % 10 === 0)).toBe(true)
    expect(ys[1] - ys[0]).toBe(50)
  })

  it('uses the classes that were accepted from the use case diagram, so they are not made twice', () => {
    const { diagram, useCase } = drawn()
    const follower = createDerivedDiagram(diagram)
    acceptSuggestions(follower, [`${useCase}:boundary`, `${useCase}:control`], {})
    const before = Object.keys(getModel().elements).length
    createSequenceDiagram(useCase)
    expect(Object.keys(getModel().elements).length).toBe(before + 1) // Only the controller of the included use case is new.
    expect(Object.values(getModel().elements).filter((e) => e.type === 'class' && e.name === 'PlaceOrderPage')).toHaveLength(1)
  })

  it('has the included use case as another controller that is called and answers', () => {
    const { useCase } = drawn()
    const id = createSequenceDiagram(useCase)
    const diagram = getModel().diagrams[id]
    expect(diagram.nodes.map((n) => getModel().elements[n.elementId].name)).toContain('PayController')
    expect(diagram.messages).toHaveLength(6)
  })

  it('is one undo step, and does nothing for anything that is not a use case', () => {
    const { actor, useCase } = drawn()
    const elementsBefore = Object.keys(getModel().elements).length
    const id = createSequenceDiagram(useCase)
    undo()
    expect(getModel().diagrams[id]).toBeUndefined()
    expect(Object.keys(getModel().elements)).toHaveLength(elementsBefore)
    expect(createSequenceDiagram(actor)).toBe('')
  })
})

