import { describe, expect, it } from 'vitest'
import { themeOf } from '../../../../frontend/core/theme'


/* =========================
   Theme
   ========================= */

describe('themeOf', () => {
  it('is dark only when dark was saved', () => {
    expect(themeOf('dark')).toBe('dark')
    expect(themeOf('light')).toBe('light')
  })

  it('is light when nothing, or something odd, was saved', () => {
    expect(themeOf(null)).toBe('light')
    expect(themeOf('blue')).toBe('light')
  })
})
