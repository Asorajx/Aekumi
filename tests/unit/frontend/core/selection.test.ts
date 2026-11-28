import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearPicked, getPicked, setPicked, subscribePicked } from '../../../../frontend/core/selection'


/* =========================
   What is picked
   ========================= */

beforeEach(() => setPicked('', []))

describe('what is picked', () => {
  it('holds what is picked on a diagram, whatever kind of thing it is', () => {
    setPicked('d1', [{ kind: 'element', id: 'a' }, { kind: 'relationship', id: 'r1' }])
    expect(getPicked('d1')).toEqual([{ kind: 'element', id: 'a' }, { kind: 'relationship', id: 'r1' }])
  })

  it('has nothing picked on another diagram', () => {
    setPicked('d1', [{ kind: 'element', id: 'a' }])
    expect(getPicked('d2')).toEqual([])
  })

  it('is cleared by the diagram that was showing it, and not by another', () => {
    setPicked('d1', [{ kind: 'bar', id: 'b' }])
    clearPicked('d2')
    expect(getPicked('d1')).toHaveLength(1)
    clearPicked('d1')
    expect(getPicked('d1')).toEqual([])
  })

  it('tells listeners when it changes, and not when it is set to what it was', () => {
    const listener = vi.fn()
    const stop = subscribePicked(listener)
    setPicked('d1', [{ kind: 'message', id: 'm' }])
    setPicked('d1', [{ kind: 'message', id: 'm' }])
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
    setPicked('d1', [])
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
