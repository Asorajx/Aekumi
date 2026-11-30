import { describe, expect, it } from 'vitest'
import { isStaleLock, lockText, parseLock } from '../../../shared/lock'


/* =========================
   The lock on a project
   ========================= */

const running = (...pids: number[]) => (pid: number) => pids.includes(pid)

describe('the text of a lock', () => {
  it('says which computer and which process hold it, and can be read back', () => {
    expect(lockText('LAPTOP', 4321)).toBe('LAPTOP (pid 4321)')
    expect(parseLock('LAPTOP (pid 4321)')).toEqual({ host: 'LAPTOP', pid: 4321 })
  })

  it('can have spaces and brackets in the name of the computer', () => {
    expect(parseLock('Jun Xiang (work) (pid 12)')).toEqual({ host: 'Jun Xiang (work)', pid: 12 })
  })

  it('is nothing at all when it is not in that form', () => {
    expect(parseLock('')).toBeNull()
    expect(parseLock('someone else')).toBeNull()
    expect(parseLock('LAPTOP (pid abc)')).toBeNull()
  })
})

describe('a lock that was left behind', () => {
  it('is stale when it is from this computer and that process is gone', () => {
    expect(isStaleLock('LAPTOP (pid 100)', 'LAPTOP', 5, running(5))).toBe(true)
  })

  it('is not stale while that process is running, so a project that is open in another window stays protected', () => {
    expect(isStaleLock('LAPTOP (pid 100)', 'LAPTOP', 5, running(5, 100))).toBe(false)
  })

  it('is not stale when it is from another computer, whatever the process number is', () => {
    expect(isStaleLock('DESKTOP (pid 100)', 'LAPTOP', 5, running(5))).toBe(false)
  })

  it('is not stale when it is our own', () => {
    expect(isStaleLock('LAPTOP (pid 5)', 'LAPTOP', 5, running())).toBe(false)
  })

  it('is not stale when it cannot be read, so nothing is opened over a lock that is not understood', () => {
    expect(isStaleLock('', 'LAPTOP', 5, running())).toBe(false)
    expect(isStaleLock('whoever', 'LAPTOP', 5, running())).toBe(false)
  })

  it('is told apart from another computer without minding upper and lower case, as names of computers are', () => {
    expect(isStaleLock('laptop (pid 100)', 'LAPTOP', 5, running(5))).toBe(true)
    expect(isStaleLock('Desktop (pid 100)', 'LAPTOP', 5, running(5))).toBe(false)
  })
})
