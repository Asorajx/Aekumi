import { describe, expect, it } from 'vitest'
import { ghostSpots } from '../../../../frontend/modeling/ghosts'


/* =========================
   Where suggestions are shown
   ========================= */

describe('ghostSpots', () => {
  it('puts the boundary classes in a column on the left and the control classes in the next column, row by row', () => {
    expect(
      ghostSpots([
        { stereotype: 'boundary', row: 0 },
        { stereotype: 'boundary', row: 1 },
        { stereotype: 'control', row: 0 },
        { stereotype: 'control', row: 2 },
      ]),
    ).toEqual([
      { x: 60, y: 60 },
      { x: 60, y: 190 },
      { x: 360, y: 60 },
      { x: 360, y: 320 },
    ])
  })

  it('keeps a suggestion where it is when the ones before it are accepted or dismissed', () => {
    const [spot] = ghostSpots([{ stereotype: 'control', row: 3 }])
    expect(spot).toEqual({ x: 360, y: 450 })
  })

  it('has no spots when there are no suggestions', () => {
    expect(ghostSpots([])).toEqual([])
  })
})
