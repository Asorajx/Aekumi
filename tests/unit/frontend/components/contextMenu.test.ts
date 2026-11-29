import { describe, expect, it } from 'vitest'
import { grouped } from '../../../../frontend/components/ContextMenu'
import type { ContextItem } from '../../../../frontend/components/ContextMenu'


/* =========================
   Groups in a menu
   ========================= */

const item = (label: string): ContextItem => ({ label, onSelect: () => {} })
const labels = (items: ContextItem[]) => items.map((i) => (i === 'separator' ? '-' : 'label' in i ? i.label : ''))

describe('grouped', () => {
  it('puts a line between the groups', () => {
    expect(labels(grouped([item('A'), item('B')], [item('C')], [item('D')]))).toEqual(['A', 'B', '-', 'C', '-', 'D'])
  })

  it('leaves out a group with nothing in it, so there is never a line at the start or end, or two together', () => {
    expect(labels(grouped([], [item('A')], [], [item('B')], []))).toEqual(['A', '-', 'B'])
  })

  it('is empty when every group is', () => {
    expect(grouped([], [])).toEqual([])
  })
})
