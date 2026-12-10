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

// How long ago a time was, in the largest unit that fits, such as "5 minutes ago" or "yesterday".
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31_536_000_000], ['month', 2_592_000_000], ['week', 604_800_000], ['day', 86_400_000], ['hour', 3_600_000], ['minute', 60_000]]
export function ago(time: number, now = Date.now()): string {
  const gap = Math.max(0, now - time)
  const unit = UNITS.find(([, size]) => gap >= size)
  if (!unit) return 'just now'
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-Math.floor(gap / unit[1]), unit[0])
}
