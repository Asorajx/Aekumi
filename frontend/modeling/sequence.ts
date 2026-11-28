import type { Operation } from '../../shared/schema'
import { formatOperation } from './attributeText'


/* =========================
   Sequence diagram layout
   ========================= */

// Where the first message is, and how far apart the messages are, in pixels from the top of the diagram.
export const TOP = 120
export const ROW = 50

// How far a call to itself reaches out and down.
export const SELF_WIDTH = 40
const SELF_HEIGHT = 20

type Lifeline = { id: string; x: number }
// A message has a height of its own once it was placed or moved. Without one it goes in its row, one under the one before.
type Item = { id: string; from: string; to: string; fromX?: number; toX?: number; kind: 'call' | 'return'; y?: number }

export type PlacedMessage = { id: string; y: number; fromX: number; toX: number; self: boolean; kind: Item['kind'] }
// Where each message is drawn. A message goes from the lifeline it leaves to the
// one it reaches. The messages are in order from the top, whatever order they were added in. A message with a lifeline
// that is not on the diagram, and has no place of its own, is left out.
export function layoutSequence(lifelines: Lifeline[], messages: Item[]): { messages: PlacedMessage[]; height: number } {
  const x = new Map(lifelines.map((l) => [l.id, l.x]))
  // An end that is joined to no lifeline is where it was put.
  const ends = (m: Item) => [x.get(m.from) ?? m.fromX, x.get(m.to) ?? m.toX] as const
  const shown = messages.filter((m) => ends(m).every((e) => e !== undefined))
  const ordered = shown
    .map((m, i) => ({ m, i, y: m.y ?? TOP + i * ROW }))
    .sort((a, b) => a.y - b.y || a.i - b.i)
  const placed = ordered.map(({ m, y }): PlacedMessage => ({ id: m.id, y, fromX: ends(m)[0]!, toX: ends(m)[1]!, self: m.from === m.to && x.has(m.from), kind: m.kind }))

  const last = placed.length ? Math.max(...placed.map((m) => m.y)) : TOP - ROW
  const height = Math.max(TOP + Math.max(shown.length, 1) * ROW, last + ROW) + SELF_HEIGHT
  return { messages: placed, height }
}

// The height of the loop that a call to itself makes.
export const SELF_DROP = SELF_HEIGHT

// What is written on a message. A call to an operation is the operation as it is now, so renaming it shows everywhere. Anything
// else is the text that was typed.
export function labelOf(message: { text: string; operationId?: string }, operations: Operation[]): string {
  const operation = message.operationId ? operations.find((o) => o.id === message.operationId) : undefined
  return operation ? formatOperation({ ...operation, visibility: undefined }) : message.text
}
