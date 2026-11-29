import { describe, expect, it } from 'vitest'
import type { Box } from '../../../shared/align'
import { matchSize } from '../../../shared/sizing'


/* =========================
   Match size
   ========================= */

const boxes: Box[] = [
  { id: 'a', x: 0, y: 0, width: 160, height: 80 },
  { id: 'b', x: 300, y: 0, width: 240, height: 171.8 },
  { id: 'c', x: 600, y: 0, width: 200, height: 100 },
]

describe('matchSize', () => {
  it('gives every box the widest width, and no height', () => {
    expect(matchSize(boxes, 'width')).toEqual([{ id: 'a', width: 240 }, { id: 'b', width: 240 }, { id: 'c', width: 240 }])
  })

  it('gives every box the tallest height, rounded up to the grid so none is squeezed below its content', () => {
    expect(matchSize(boxes, 'height')).toEqual([{ id: 'a', height: 180 }, { id: 'b', height: 180 }, { id: 'c', height: 180 }])
  })

  it('does both when asked', () => {
    expect(matchSize(boxes, 'both')[0]).toEqual({ id: 'a', width: 240, height: 180 })
  })

  it('rounds a width that is not on the grid up as well', () => {
    expect(matchSize([{ id: 'a', x: 0, y: 0, width: 161, height: 10 }, { id: 'b', x: 0, y: 0, width: 100, height: 10 }], 'width')[1]).toEqual({ id: 'b', width: 170 })
  })

  it('needs two boxes, and leaves one as it is', () => {
    expect(matchSize(boxes.slice(0, 1), 'both')).toEqual([{ id: 'a' }])
  })
})
