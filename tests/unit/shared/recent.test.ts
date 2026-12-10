import { describe, expect, it } from 'vitest'
import { MAX_RECENT, ago, pushRecent } from '../../../shared/recent'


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

describe('how long ago a project was changed', () => {
  const now = Date.UTC(2026, 5, 15, 12)
  it('says it in the largest unit that fits', () => {
    expect(ago(now - 20_000, now)).toBe('just now')
    expect(ago(now - 5 * 60_000, now)).toBe('5 minutes ago')
    expect(ago(now - 3 * 3_600_000, now)).toBe('3 hours ago')
    expect(ago(now - 86_400_000, now)).toBe('yesterday')
    expect(ago(now - 2 * 86_400_000, now)).toBe('2 days ago')
    expect(ago(now - 400 * 86_400_000, now)).toBe('last year')
  })

  it('treats a time ahead of the clock as just now', () => {
    expect(ago(now + 60_000, now)).toBe('just now')
  })
})
