import { useSnap } from '../core/viewSettings'
import { nudge, place } from '../../shared/grid'


/* =========================
   Snapping
   ========================= */

// The grid helpers in shared/grid.ts with the Snap setting from the View menu already applied. Anything that moves things on
// a diagram should use these, so the setting and the step are the same everywhere.
export function useSnapping() {
  const [snapping] = useSnap()
  return {
    snapping,
    place: (value: number) => place(value, snapping),
    nudge: (from: number, distance: number) => nudge(from, distance, snapping),
  }
}
