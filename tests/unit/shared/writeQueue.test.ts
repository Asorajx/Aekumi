import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWriteQueue, writeFailureReason } from '../../../shared/writeQueue'
import type { WriteState } from '../../../shared/writeQueue'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

// A queue whose sends succeed or fail on demand. It records what was sent and every state change.
function setup() {
  const sent: string[][] = []
  const states: WriteState[] = []
  let failure: Error | null = null
  const queue = createWriteQueue<string>({
    send: async (ops) => {
      if (failure) throw failure
      sent.push(ops)
    },
    retryAfter: 5000,
    onState: (s) => states.push(s),
  })
  return { queue, sent, states, fail: (e: Error | null) => (failure = e) }
}

describe('write queue', () => {
  it('sends each push in order', async () => {
    const { queue, sent } = setup()
    queue.push(['a'])
    queue.push(['b'])
    await vi.advanceTimersByTimeAsync(0)
    expect(sent).toEqual([['a'], ['b']])
  })

  it('holds everything after the first failure, so the file never has a gap', async () => {
    const { queue, sent, states, fail } = setup()
    fail(new Error('SQLITE_FULL'))
    queue.push(['a'])
    queue.push(['b'])
    await vi.advanceTimersByTimeAsync(0)
    expect(sent).toEqual([])
    expect(states).toEqual([{ held: true, reason: 'The disk is full.' }])
  })

  it('tells once, however many retries fail', async () => {
    const { queue, states, fail } = setup()
    fail(new Error('SQLITE_BUSY'))
    queue.push(['a'])
    await vi.advanceTimersByTimeAsync(20000)
    expect(states).toHaveLength(1)
  })

  it('retries by itself and sends the held changes in order', async () => {
    const { queue, sent, states, fail } = setup()
    fail(new Error('SQLITE_BUSY'))
    queue.push(['a'])
    queue.push(['b'])
    await vi.advanceTimersByTimeAsync(0)
    fail(null)
    queue.push(['c'])
    await vi.advanceTimersByTimeAsync(5000)
    expect(sent).toEqual([['a'], ['b'], ['c']])
    expect(states.at(-1)).toEqual({ held: false, reason: '' })
  })

  it('retries at once when asked', async () => {
    const { queue, sent, fail } = setup()
    fail(new Error('SQLITE_BUSY'))
    queue.push(['a'])
    await vi.advanceTimersByTimeAsync(0)
    fail(null)
    queue.retry()
    await vi.advanceTimersByTimeAsync(0)
    expect(sent).toEqual([['a']])
  })

  it('reports a new reason when the failure changes', async () => {
    const { queue, states, fail } = setup()
    fail(new Error('SQLITE_BUSY'))
    queue.push(['a'])
    await vi.advanceTimersByTimeAsync(0)
    fail(new Error('SQLITE_FULL'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(states.map((s) => s.reason)).toEqual(['The file is in use by another program.', 'The disk is full.'])
  })

  it('drops everything on reset and stops retrying', async () => {
    const { queue, sent, states, fail } = setup()
    fail(new Error('SQLITE_BUSY'))
    queue.push(['a'])
    await vi.advanceTimersByTimeAsync(0)
    queue.reset()
    fail(null)
    await vi.advanceTimersByTimeAsync(20000)
    expect(sent).toEqual([])
    expect(states.at(-1)).toEqual({ held: false, reason: '' })
    queue.push(['b'])
    await vi.advanceTimersByTimeAsync(0)
    expect(sent).toEqual([['b']])
  })
})

describe('write failure reason', () => {
  it('puts common failures in plain words', () => {
    expect(writeFailureReason(new Error('SQLITE_FULL: database or disk is full'))).toBe('The disk is full.')
    expect(writeFailureReason(new Error('ENOSPC: no space left'))).toBe('The disk is full.')
    expect(writeFailureReason(new Error('SQLITE_BUSY: database is locked'))).toBe('The file is in use by another program.')
    expect(writeFailureReason(new Error('EBUSY'))).toBe('The file is in use by another program.')
    expect(writeFailureReason(new Error('SQLITE_READONLY'))).toBe('The file is read-only.')
    expect(writeFailureReason(new Error('EACCES: permission denied'))).toBe('The file is read-only.')
    expect(writeFailureReason(new Error('SQLITE_IOERR_WRITE'))).toBe('The file cannot be reached.')
    expect(writeFailureReason(new Error('SQLITE_CANTOPEN'))).toBe('The file cannot be reached.')
  })

  it('has a general answer for anything else', () => {
    expect(writeFailureReason(new Error('something odd'))).toBe('The file cannot be written.')
    expect(writeFailureReason('text')).toBe('The file cannot be written.')
  })
})
