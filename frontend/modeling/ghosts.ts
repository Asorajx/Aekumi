import type { Point } from './anchors'


/* =========================
   Where suggestions are shown
   ========================= */

const MARGIN = 60
const STEP_X = 300
const STEP_Y = 130

// The boundary classes are in the first column and the control classes in the next, like the usual way of laying them
// out. Each suggestion keeps its place when others are accepted or dismissed, and a suggestion has a place on the diagram
// only once it is accepted.
const COLUMN = { boundary: 0, control: 1 }

export function ghostSpots(classes: { stereotype: keyof typeof COLUMN; row: number }[]): Point[] {
  return classes.map((c) => ({ x: MARGIN + COLUMN[c.stereotype] * STEP_X, y: MARGIN + c.row * STEP_Y }))
}
