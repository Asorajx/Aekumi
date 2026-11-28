/* =========================
   How a line looks, per diagram
   ========================= */

// What a relationship means (its kind, its two ends, later its name and multiplicity) belongs to the project. How a line is
// drawn belongs to each diagram that shows it: where it leaves each box, how it bends, whether it is dashed, how thick it is,
// and what is at its ends. These are the parts of that look. Projects made before they were kept per diagram stored them on the
// relationship, and splitLooks moves them.
export const LOOK_KEYS = ['fromAnchor', 'toAnchor', 'drawnFrom', 'drawnTo', 'dashed', 'width', 'startEnd', 'endEnd', 'elbow', 'elbowAt', 'elbowOut'] as const

type Row = { id: string; from: string; to: string; properties: Record<string, unknown> }

// For each relationship, the look it had becomes one line on every diagram that shows both of its ends, and what is left
// of its properties stays on the relationship. A look with nothing set makes no line.
export function splitLooks(rows: Row[], membership: Record<string, string[]>) {
  const lines: { diagramId: string; relationshipId: string; look: Record<string, unknown> }[] = []
  const rest: Record<string, Record<string, unknown>> = {}
  for (const row of rows) {
    const look: Record<string, unknown> = {}
    rest[row.id] = {}
    for (const [key, value] of Object.entries(row.properties)) {
      if ((LOOK_KEYS as readonly string[]).includes(key)) {
        if (value !== null && value !== undefined) look[key] = value
      } else rest[row.id][key] = value
    }
    if (Object.keys(look).length === 0) continue
    for (const [diagramId, ids] of Object.entries(membership)) {
      if (ids.includes(row.from) && ids.includes(row.to)) lines.push({ diagramId, relationshipId: row.id, look: { ...look } })
    }
  }
  return { lines, rest }
}
