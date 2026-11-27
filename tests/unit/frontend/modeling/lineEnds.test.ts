import { describe, expect, it } from 'vitest'
import type { RelationshipType } from '../../../../shared/schema'
import { endChoices } from '../../../../frontend/modeling/lineEnds'


/* =========================
   Line end choices
   ========================= */

const classKinds: RelationshipType[] = ['association', 'aggregation', 'composition', 'generalisation', 'realisation', 'dependency']

describe('endChoices', () => {
  it('names the kind a shape stands for at the end of the line', () => {
    const end = endChoices(classKinds, 'end')
    expect(end.find((c) => c.shape === 'arrow')).toEqual({ shape: 'arrow', kind: 'association' })
    expect(end.find((c) => c.shape === 'open')).toEqual({ shape: 'open', kind: 'dependency' })
    expect(end.filter((c) => c.shape === 'triangle')).toEqual([
      { shape: 'triangle', kind: 'generalisation' },
      { shape: 'triangle', kind: 'realisation' },
    ])
  })

  it('names the kind a shape stands for at the start of the line', () => {
    const start = endChoices(classKinds, 'start')
    expect(start.find((c) => c.shape === 'diamond')).toEqual({ shape: 'diamond', kind: 'aggregation' })
    expect(start.find((c) => c.shape === 'filledDiamond')).toEqual({ shape: 'filledDiamond', kind: 'composition' })
  })

  it('has plain shapes, with no kind, for the rest, and always has none', () => {
    expect(endChoices(classKinds, 'end').find((c) => c.shape === 'diamond')).toEqual({ shape: 'diamond' })
    expect(endChoices(classKinds, 'start').find((c) => c.shape === 'none')).toEqual({ shape: 'none' })
  })

  it('names no kinds when the line has only one to be', () => {
    expect(endChoices(['uses'], 'end').every((c) => c.kind === undefined)).toBe(true)
  })
})
