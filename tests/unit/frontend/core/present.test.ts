import { beforeEach, describe, expect, it } from 'vitest'
import { endPresent, getPresent, goToScreen, setShown, startPresent } from '../../../../frontend/core/present'


/* =========================
   Presenting a screen
   ========================= */

beforeEach(() => endPresent())

describe('present', () => {
  it('starts on a screen, and ends', () => {
    expect(getPresent()).toBeNull()
    startPresent('d', 's1')
    expect(getPresent()).toEqual({ diagramId: 'd', screenId: 's1', shown: {} })
    endPresent()
    expect(getPresent()).toBeNull()
  })

  it('keeps what clicks showed until another screen is reached, which starts again', () => {
    startPresent('d', 's1')
    setShown('m', true)
    expect(getPresent()?.shown).toEqual({ m: true })
    goToScreen('d', 's2')
    expect(getPresent()).toEqual({ diagramId: 'd', screenId: 's2', shown: {} })
  })

  it('does nothing to go to a screen or show a part when it is not presenting', () => {
    goToScreen('d', 's2')
    setShown('m', true)
    expect(getPresent()).toBeNull()
  })
})
