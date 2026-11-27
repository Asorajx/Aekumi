/* =========================
   Recent projects
   ========================= */

// The most recent project is first, and the list never holds more than this many.
export const MAX_RECENT = 10

// Puts a file at the front. If it was already in the list, the old entry is dropped.
// Windows paths ignore upper and lower case, so the match does too.
export function pushRecent(list: string[], file: string): string[] {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  return [file, ...list.filter((f) => !same(f, file))].slice(0, MAX_RECENT)
}
