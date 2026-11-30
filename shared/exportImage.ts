/* =========================
   Limits
   ========================= */

// How large an exported image can be. The limits are low on purpose: a diagram that reaches them is better split into smaller ones.
export const EXPORT_LIMITS = {
  scale: 2, // The normal resolution of a PNG or JPEG: two pixels to each unit of the diagram.
  floor: 0.5, // The least scale a large diagram is reduced to.
  maxPixels: 24_000_000, // The most pixels in one picture, about 100 MB of memory.
  maxSide: 16_384, // The most pixels along one side.
  maxItems: 20_000, // The most things drawn: boxes, lines, texts and parts of a picture.
  maxUnits: 100_000, // The longest side a diagram can have.
}

export type RasterPlan =
  | { kind: 'ok'; scale: number }
  | { kind: 'reduced'; scale: number; percent: number } // percent is of the normal resolution.
  | { kind: 'blocked'; why: 'size' | 'items' }

export type VectorPlan = { kind: 'ok' } | { kind: 'blocked'; why: 'size' | 'items' }

// What to do with a diagram of this size, in units, that has this many things drawn in it, for a PNG or a JPEG. It is made at the normal
// resolution when that stays inside the limits, and smaller, in proportion, when it does not, down to the least scale. Beyond that it is
// not made.
export function planRaster(width: number, height: number, items: number): RasterPlan {
  const { scale, floor, maxPixels, maxSide, maxItems, maxUnits } = EXPORT_LIMITS
  if (items > maxItems) return { kind: 'blocked', why: 'items' }
  if (width > maxUnits || height > maxUnits) return { kind: 'blocked', why: 'size' }
  const fits = Math.min(scale, Math.sqrt(maxPixels / (width * height)), maxSide / Math.max(width, height))
  if (fits >= scale) return { kind: 'ok', scale }
  // Rounded down, so the picture is never one pixel over a limit.
  const reduced = Math.floor(fits * 1000) / 1000
  if (reduced < floor) return { kind: 'blocked', why: 'size' }
  return { kind: 'reduced', scale: reduced, percent: Math.round((reduced / scale) * 100) }
}

// An SVG has no resolution, so only the number of things and the length of a side count.
export function planVector(width: number, height: number, items: number): VectorPlan {
  const { maxItems, maxUnits } = EXPORT_LIMITS
  if (items > maxItems) return { kind: 'blocked', why: 'items' }
  if (width > maxUnits || height > maxUnits) return { kind: 'blocked', why: 'size' }
  return { kind: 'ok' }
}


/* =========================
   File names
   ========================= */

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

// The name of a diagram as the name of a file: without the characters a file name cannot have, or a name Windows keeps for itself.
export function exportFileName(name: string): string {
  const clean = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 100)
    .trim()
  return clean && !RESERVED.test(clean) ? clean : 'Diagram'
}
