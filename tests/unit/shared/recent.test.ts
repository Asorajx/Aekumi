import { describe, expect, it } from 'vitest'
import { MAX_RECENT, pushRecent } from '../../../shared/recent'


/* =========================
   Recent projects
   ========================= */

describe('recent projects', () => {
  it('puts the newest file first', () => {
    expect(pushRecent(['a.aekumi'], 'b.aekumi')).toEqual(['b.aekumi', 'a.aekumi'])
  })

  it('moves a file that is already listed to the front, whatever the case', () => {
    expect(pushRecent(['a.aekumi', 'B.aekumi'], 'b.aekumi')).toEqual(['b.aekumi', 'a.aekumi'])
  })

  it('keeps only the most recent files', () => {
    const many = Array.from({ length: MAX_RECENT }, (_, i) => `${i}.aekumi`)
    const list = pushRecent(many, 'new.aekumi')
    expect(list).toHaveLength(MAX_RECENT)
    expect(list[0]).toBe('new.aekumi')
    expect(list).not.toContain(`${MAX_RECENT - 1}.aekumi`)
  })
})
