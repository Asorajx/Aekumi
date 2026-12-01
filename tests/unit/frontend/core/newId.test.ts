import { describe, expect, it } from 'vitest'
import { newId } from '../../../../frontend/core/model'


/* =========================
   New ids
   ========================= */

describe('newId', () => {
  it('is never only digits, which an object would put first, out of the order things were made in', () => {
    for (let i = 0; i < 20000; i++) expect(newId()).not.toMatch(/^\d+$/)
  })

  it('is eight characters', () => {
    expect(newId()).toHaveLength(8)
  })
})
