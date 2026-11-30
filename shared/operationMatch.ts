/* =========================
   Matching a call to an operation
   ========================= */

export type Signature = { name: string; params: string; type: string }

// What was typed on a call. It is only a name when no brackets and no return type were written.
export type Typed = Signature & { nameOnly: boolean }

export type Match = { kind: 'one'; id: string } | { kind: 'several'; ids: string[] } | { kind: 'none' }

// Spaces that change nothing are left out, so "a, b" and "a,b" are the same.
const plain = (text: string) => text.replace(/\s+/g, ' ').trim().replace(/\s*([,:<>[\]()])\s*/g, '$1')

// Which operation a call is a call to. A full definition (name, parameters and return type) must match the whole of an operation. A name alone
// matches by name, and is only taken when exactly one operation has it, so the call is never joined to the wrong one by guessing.
export function matchOperation(typed: Typed, operations: (Signature & { id: string })[]): Match {
  const named = operations.filter((o) => o.name === typed.name)
  if (typed.nameOnly) {
    if (named.length === 0) return { kind: 'none' }
    return named.length === 1 ? { kind: 'one', id: named[0].id } : { kind: 'several', ids: named.map((o) => o.id) }
  }
  const same = named.find((o) => plain(o.params) === plain(typed.params) && plain(o.type) === plain(typed.type))
  return same ? { kind: 'one', id: same.id } : { kind: 'none' }
}
