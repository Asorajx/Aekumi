import type { Attribute, Operation, Visibility } from './schema'


/* =========================
   Member text
   ========================= */

// Attributes and operations are typed on the diagram, one per line.
// An attribute looks like "- total: number" and an operation like "+ add(item, count): void".
// The first character can be + (public), - (private), # (protected) or ~ (package).

const SYMBOLS: Record<string, Visibility> = { '+': 'public', '-': 'private', '#': 'protected', '~': 'package' }

const symbolOf = (visibility?: Visibility) => {
  const symbol = Object.keys(SYMBOLS).find((s) => SYMBOLS[s] === visibility)
  return symbol ? `${symbol} ` : ''
}

// Takes the visibility symbol off the front of the text, if there is one.
function splitVisibility(text: string) {
  const trimmed = text.trim()
  const visibility = SYMBOLS[trimmed[0]]
  return { visibility, rest: visibility ? trimmed.slice(1).trim() : trimmed }
}

export const formatAttribute = (a: Pick<Attribute, 'name' | 'type' | 'visibility'>) => `${symbolOf(a.visibility)}${a.name}: ${a.type}`

// A missing name or type keeps its old value.
export function parseAttribute(text: string, previous: Pick<Attribute, 'name' | 'type'>) {
  const { visibility, rest } = splitVisibility(text)
  const colon = rest.indexOf(':')
  const name = (colon === -1 ? rest : rest.slice(0, colon)).trim()
  const type = colon === -1 ? '' : rest.slice(colon + 1).trim()
  return { name: name || previous.name, type: type || previous.type, visibility }
}

export const formatOperation = (o: Pick<Operation, 'name' | 'params' | 'type' | 'visibility'>) =>
  `${symbolOf(o.visibility)}${o.name}(${o.params})${o.type ? `: ${o.type}` : ''}`

// The brackets are optional, and a missing name keeps its old value.
export function parseOperation(text: string, previous: Pick<Operation, 'name'>) {
  const { visibility, rest } = splitVisibility(text)
  const open = rest.indexOf('(')
  const close = rest.lastIndexOf(')')
  const hasBrackets = open !== -1
  const name = hasBrackets ? rest.slice(0, open) : rest.split(':')[0]
  const params = hasBrackets ? rest.slice(open + 1, close > open ? close : undefined) : ''
  const after = hasBrackets ? (close > open ? rest.slice(close + 1) : '') : rest
  const colon = after.indexOf(':')
  const type = colon === -1 ? '' : after.slice(colon + 1)
  return { name: name.trim() || previous.name, params: params.trim(), type: type.trim(), visibility }
}

// What is written on a message. A call to an operation is the operation as it is now, so renaming it shows everywhere. Anything
// else is the text that was typed.
export function labelOf(message: { text: string; operationId?: string }, operations: Operation[]): string {
  const operation = message.operationId ? operations.find((o) => o.id === message.operationId) : undefined
  return operation ? formatOperation({ ...operation, visibility: undefined }) : message.text
}
