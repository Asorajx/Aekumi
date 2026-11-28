import { describe, expect, it } from 'vitest'
import { LOOK_KEYS, splitLooks } from '../../../shared/lineLooks'


/* =========================
   Fixtures
   ========================= */

const row = (id: string, from: string, to: string, properties: Record<string, unknown>) => ({ id, from, to, properties })


/* =========================
   Looks that were stored on the relationship
   ========================= */

describe('splitLooks', () => {
  it('moves how a relationship looked to each diagram that shows both of its ends', () => {
    const { lines } = splitLooks(
      [row('r1', 'a', 'b', { dashed: true, elbowAt: 0.3, fromAnchor: { side: 'top', offset: 0.5 } })],
      { d1: ['a', 'b'], d2: ['a', 'b', 'c'], d3: ['a'] },
    )
    expect(lines.map((l) => l.diagramId)).toEqual(['d1', 'd2'])
    expect(lines[0]).toEqual({ diagramId: 'd1', relationshipId: 'r1', look: { dashed: true, elbowAt: 0.3, fromAnchor: { side: 'top', offset: 0.5 } } })
    expect(lines[1].look).toEqual(lines[0].look)
  })

  it('leaves out what was never set, including the empty anchors that were saved as nothing', () => {
    const { lines } = splitLooks([row('r1', 'a', 'b', { fromAnchor: null, toAnchor: null, drawnFrom: null, dashed: undefined })], { d1: ['a', 'b'] })
    expect(lines).toEqual([])
  })

  it('keeps what is not about the look on the relationship', () => {
    const { rest } = splitLooks([row('r1', 'a', 'b', { dashed: true, name: 'places' })], { d1: ['a', 'b'] })
    expect(rest).toEqual({ r1: { name: 'places' } })
  })

  it('knows every part of a look', () => {
    expect([...LOOK_KEYS].sort()).toEqual(['dashed', 'drawnFrom', 'drawnTo', 'elbow', 'elbowAt', 'elbowOut', 'endEnd', 'fromAnchor', 'startEnd', 'toAnchor', 'width'])
  })
})
