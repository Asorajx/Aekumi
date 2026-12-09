import { allowedRelationshipTypes, canPlaceInDiagram } from './relationshipRules'
import { ARCH_TYPES, DIAGRAM_TYPES, USE_CASE_TYPES } from './schema'
import type { ElementType } from './schema'
import { TEMPLATE_FORMAT, TEMPLATE_VERSION } from './template'


/* =========================
   The guide to templates
   ========================= */

// A short guide to give to any AI with a description of a system, so what it writes can be pasted into Aekumi. The kinds of line and of diagram come
// from the rules the template is checked by, so the guide cannot say anything the checks do not.

const ELEMENT_TYPES: ElementType[] = ['class', ...ARCH_TYPES, ...USE_CASE_TYPES]

// "system, container -> datastore: uses": the kinds of element that can have a line, and the kinds it can go to. Kinds with the same lines are together.
function lineRules() {
  const groups = new Map<string, string[]>()
  for (const from of ELEMENT_TYPES) {
    const targets = new Map<string, string[]>()
    for (const to of ELEMENT_TYPES) {
      const types = allowedRelationshipTypes(from, to).join(', ')
      if (types) targets.set(types, [...(targets.get(types) ?? []), to])
    }
    for (const [types, tos] of targets) groups.set(`${tos.join(', ')}: ${types}`, [...(groups.get(`${tos.join(', ')}: ${types}`) ?? []), from])
  }
  return [...groups].map(([rule, froms]) => `- ${froms.join(', ')} -> ${rule}`).join('\n')
}

// Wireframes are not in a template yet.
const TEMPLATE_DIAGRAMS = DIAGRAM_TYPES.filter((d) => d !== 'wireframe')

const diagramRules = () => TEMPLATE_DIAGRAMS.map((d) => `- ${d}: ${ELEMENT_TYPES.filter((t) => canPlaceInDiagram(d, t)).join(', ')}${d === 'sequence' ? '' : ' (and notes)'}`).join('\n')

// A small template that is right, with new things and changes to things that are there. It is checked by the tests, so it never goes out of date.
export const EXAMPLE = {
  format: TEMPLATE_FORMAT,
  version: TEMPLATE_VERSION,
  elements: [
    {
      key: 'customer', id: 'a1b2c3d4', type: 'class', name: 'Customer', description: 'Someone who buys',
      properties: {
        attributes: [{ id: 'e5f6a7b8', name: 'email', type: 'string' }, { name: 'phone', type: 'string' }],
        operations: [{ id: 'c9d0e1f2', name: 'placeOrder', params: 'items: Item[]', type: 'Order' }],
      },
    },
    { key: 'invoice', type: 'class', name: 'Invoice', properties: { stereotype: 'entity', attributes: [{ name: 'total', type: 'number' }], operations: [{ name: 'send', params: '', type: 'void' }] } },
    { key: 'clerk', type: 'actor', name: 'Shop clerk' },
  ],
  relationships: [
    { id: '0a1b2c3d', type: 'association', from: 'customer', to: 'f0e1d2c3', label: 'places orders', fromMultiplicity: '1', toMultiplicity: '0..*' },
    { type: 'association', from: 'customer', to: 'invoice', label: 'is billed', fromMultiplicity: '1', toMultiplicity: '0..*' },
  ],
  diagrams: [
    { type: 'class', name: 'Billing', elements: ['customer', 'invoice'], notes: [{ text: 'Invoices are never deleted', style: 'note' }] },
    { type: 'sequence', name: 'Send an invoice', lifelines: ['clerk', 'invoice'], messages: [{ from: 'clerk', to: 'invoice', kind: 'call', text: 'send(): void' }, { from: 'invoice', to: 'clerk', kind: 'return', text: 'sent' }] },
  ],
}

// The example as text, with each element, line and diagram on one line, so it is short and still easy to read.
const exampleText = () => {
  const list = (items: unknown[]) => `[\n${items.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]`
  return `{\n  "format": "${EXAMPLE.format}",\n  "version": ${EXAMPLE.version},\n  "elements": ${list(EXAMPLE.elements)},\n  "relationships": ${list(EXAMPLE.relationships)},\n  "diagrams": ${list(EXAMPLE.diagrams)}\n}`
}

export const templateGuide = () => `# Aekumi template guide

Reply with one JSON object in this format, and nothing else. To change something copied out of Aekumi, edit that text and keep its ids.

## Format
- "format": "${TEMPLATE_FORMAT}", "version": ${TEMPLATE_VERSION}, then "elements", "relationships" and "diagrams", each a list.
- element: "type"*, "name"*, "key", "id", "description", "properties". Types: ${ELEMENT_TYPES.join(', ')}.
  - class properties: "stereotype", "attributes" [{"id", "name"*, "type"*, "visibility"}], "operations" [{"id", "name"*, "params"*, "type"*, "visibility"}], and "hideAttributes", "hideOperations" (true or false), "derivedFrom" (leave as copied). A visibility is public, private, protected or package.
  - other building blocks: "properties": {"technology"}. Actors, use cases and boundaries have no properties.
- relationship: "type"*, "from"*, "to"*, "id", "label", "fromRole", "toRole", "fromMultiplicity", "toMultiplicity".
- diagram: "type"* (${TEMPLATE_DIAGRAMS.join(', ')}), "name"*, "id", then
  - other than sequence: "elements" [keys] and "notes" [{"id", "text"*, "style": "note" or "text"}]
  - sequence: "lifelines" [keys] and "messages" [{"id", "from"*, "to"*, "kind"*: "call", "async" or "return", "text"*}]
- * is required in every item you include, even when you only change another field of it. Other fields can be left out, and empty lists are fine.
- Fields that are not listed are refused. Positions are never given: Aekumi arranges new boxes.

## Ids and keys
- An item copied out of Aekumi has an "id". Keep it exactly. An item with an id is changed, not added.
- Only items that already exist have an id. A new item must not have one: Aekumi gives it an id when the template is imported, so never make one up.
- "key" is a short name for an element in the template. Lines, diagrams and messages refer to an element by its key, so an element they use must be in the template, with its "id", "type" and "name". Or refer to it by its id and leave it out.

## Changing what is there
- A field that is left out is not changed. A field set to "" is cleared. Leave out what does not change.
- Nothing is deleted because it is missing. A class keeps its members that are not mentioned.
- The type of an element, the type and ends of a line, and the ends and order of messages that are there cannot change. Their text, and a message's kind, can.
- A new message has no id and goes at the end. On a diagram that has an id, list only the elements to add. Nothing is removed from it, and new boxes go below what is on it.

## Lines (from -> to)
${lineRules()}
Association, aggregation, composition and dependency can also join a class to itself.

## Diagrams
${diagramRules()}
The text of a call is the operation as it is declared in the class that receives it, such as "send(): void", or just its name when the class has only one with that name. A new use case diagram puts its use cases in its system boundary.

## Example
The ids below are only for illustration. Never reuse them, and never copy an id into anything new.
${exampleText()}
`
