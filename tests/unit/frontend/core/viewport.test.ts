import { describe, expect, it } from 'vitest'
import { forgetViews, recalledView, rememberView } from '../../../../frontend/core/viewport'


/* =========================
   Where each diagram was being looked at
   ========================= */

describe('remembering the view of each diagram', () => {
  it('gives back the place and zoom a diagram was left at, and nothing for one that was never opened', () => {
    forgetViews()
    rememberView('d1', { x: -120, y: 40, zoom: 1.5 })
    expect(recalledView('d1')).toEqual({ x: -120, y: 40, zoom: 1.5 })
    expect(recalledView('d2')).toBeUndefined()
  })

  it('keeps each diagram its own, and the latest one for a diagram', () => {
    forgetViews()
    rememberView('d1', { x: 1, y: 2, zoom: 1 })
    rememberView('d2', { x: 3, y: 4, zoom: 2 })
    rememberView('d1', { x: 5, y: 6, zoom: 0.5 })
    expect(recalledView('d1')).toEqual({ x: 5, y: 6, zoom: 0.5 })
    expect(recalledView('d2')).toEqual({ x: 3, y: 4, zoom: 2 })
  })

  it('forgets them all, for a project that is closed', () => {
    rememberView('d1', { x: 1, y: 2, zoom: 1 })
    forgetViews()
    expect(recalledView('d1')).toBeUndefined()
  })
})
