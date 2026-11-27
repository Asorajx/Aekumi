import { describe, expect, it } from 'vitest'
import { hasWork, leftovers } from '../../../shared/recovery'


/* =========================
   Recovering unsaved projects
   ========================= */

describe('leftovers', () => {
  it('lists the untitled projects that were left behind, newest first', () => {
    expect(leftovers(['untitled-100.aekumi', 'untitled-300.aekumi', 'untitled-200.aekumi'], null)).toEqual([
      'untitled-300.aekumi',
      'untitled-200.aekumi',
      'untitled-100.aekumi',
    ])
  })

  it('leaves out the project that is open now, and files that are not untitled projects', () => {
    expect(leftovers(['untitled-100.aekumi', 'untitled-200.aekumi', 'notes.txt', 'untitled-300.aekumi.v1.bak'], 'untitled-200.aekumi')).toEqual(['untitled-100.aekumi'])
  })
})

describe('hasWork', () => {
  const empty = { elements: [], tasks: [] }

  it('is false for a project nothing was added to', () => {
    expect(hasWork(empty)).toBe(false)
  })

  it('is true once it has an element or a task', () => {
    expect(hasWork({ ...empty, elements: [{}] })).toBe(true)
    expect(hasWork({ ...empty, tasks: [{}] })).toBe(true)
  })
})
