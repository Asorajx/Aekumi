import { LINE_ENDS } from '../../shared/schema'
import type { LineEnd, RelationshipType } from '../../shared/schema'
import { lineOf } from './lineStyle'


/* =========================
   Line ends and kinds
   ========================= */

// The shapes that can sit at either end of a line, drawn in a 12 by 12 box with the tip at the right.
// A hollow shape is filled with the page colour, and an open one is only an outline.
export const END_SHAPES: Record<Exclude<LineEnd, 'none'>, { path: string; fill: 'line' | 'page' | 'none' }> = {
  arrow: { path: 'M0,0 L12,6 L0,12 z', fill: 'line' },
  open: { path: 'M0,0 L12,6 L0,12', fill: 'none' },
  triangle: { path: 'M0,0 L12,6 L0,12 z', fill: 'page' },
  diamond: { path: 'M0,6 L6,0 L12,6 L6,12 z', fill: 'page' },
  filledDiamond: { path: 'M0,6 L6,0 L12,6 L6,12 z', fill: 'line' },
}

export const END_LABELS: Record<LineEnd, string> = {
  none: 'None',
  arrow: 'Arrow',
  open: 'Open arrow',
  triangle: 'Triangle',
  diamond: 'Diamond',
  filledDiamond: 'Filled diamond',
}

// Kinds that are written on the line.
export const LINE_LABELS: Partial<Record<RelationshipType, string>> = { include: '«include»', extend: '«extend»' }

export const KIND_LABELS: Record<RelationshipType, string> = {
  association: 'Association',
  aggregation: 'Aggregation',
  composition: 'Composition',
  generalisation: 'Generalisation',
  realisation: 'Realisation',
  dependency: 'Dependency',
  uses: 'Uses',
  realised_by: 'Realised by',
  include: 'Include',
  extend: 'Extend',
}

// What can be chosen for one end of a line. A shape that a kind of line is drawn with also names that kind, and
// choosing it changes the kind. Nothing is named when the line has no other kind to be.
export function endChoices(kinds: RelationshipType[], end: 'start' | 'end'): { shape: LineEnd; kind?: RelationshipType }[] {
  return LINE_ENDS.flatMap((shape) => {
    const named = shape === 'none' || kinds.length < 2 ? [] : kinds.filter((kind) => lineOf({ type: kind })[end] === shape)
    return named.length ? named.map((kind) => ({ shape, kind })) : [{ shape }]
  })
}
