import { describe, expect, it } from 'vitest'
import { held, isPanning, PAN_KEYS, setHand } from '../../../../frontend/modeling/canvasKeys'


/* =========================
   Keys held while using a canvas
   ========================= */

describe('canvas keys', () => {
  it('moves the view with Ctrl or with Space', () => {
    expect(PAN_KEYS).toEqual(['Control'])
    expect(isPanning({ ctrlKey: true })).toBe(true)
    expect(isPanning({ ctrlKey: false })).toBe(false)
    held.space = true
    expect(isPanning({ ctrlKey: false })).toBe(true)
    held.space = false
    setHand(true)
    expect(isPanning({ ctrlKey: false })).toBe(true)
    setHand(false)
    expect(isPanning({ ctrlKey: false })).toBe(false)
  })
})
