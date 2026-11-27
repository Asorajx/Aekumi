import type { LineEnd, RelationshipType } from '../../shared/schema'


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

export const KIND_LABELS: Record<RelationshipType, string> = {
  association: 'Association',
  aggregation: 'Aggregation',
  composition: 'Composition',
  generalisation: 'Generalisation',
  realisation: 'Realisation',
  dependency: 'Dependency',
  uses: 'Uses',
  realised_by: 'Realised by',
}
