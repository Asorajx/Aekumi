import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentToast, showToast } from '../../../../frontend/core/toast'


/* =========================
   Toast
   ========================= */

describe('the toast', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('shows the message, then goes away by itself', () => {
    showToast('Done')
    expect(currentToast()).toBe('Done')
    vi.advanceTimersByTime(4900)
    expect(currentToast()).toBe('Done')
    vi.advanceTimersByTime(200)
    expect(currentToast()).toBeNull()
  })

  it('is replaced by a newer one, which then stays for its own full time', () => {
    showToast('First')
    vi.advanceTimersByTime(4000)
    showToast('Second')
    vi.advanceTimersByTime(2000)
    expect(currentToast()).toBe('Second')
    vi.advanceTimersByTime(3100)
    expect(currentToast()).toBeNull()
  })
})
