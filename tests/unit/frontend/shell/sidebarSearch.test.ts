import { describe, expect, it } from 'vitest'
import { matchesSearch, wordsOf } from '../../../../frontend/shell/sidebarSearch'


/* =========================
   Fixtures
   ========================= */

// A row is searched by its type and its name together.
const row = (kind: string, name: string, query: string) => matchesSearch(wordsOf(query), kind, name)


/* =========================
   Search
   ========================= */

describe('sidebar search', () => {
  it('finds everything for an empty search', () => {
    expect(row('Class', 'Customer', '')).toBe(true)
    expect(row('Class', 'Customer', '   ')).toBe(true)
  })

  it('finds by a part of the name, as before', () => {
    expect(row('Class', 'Customer', 'cust')).toBe(true)
    expect(row('Class', 'Customer', 'order')).toBe(false)
  })

  it('finds by the type', () => {
    expect(row('Actor', 'Grading Staff', 'actor')).toBe(true)
    expect(row('Use case', 'Book Trade in', 'use case')).toBe(true)
    expect(row('Class', 'Customer', 'actor')).toBe(false)
  })

  it('finds by the type and the name together, in either order', () => {
    expect(row('Container', 'Library Web App', 'container library')).toBe(true)
    expect(row('Container', 'Library Web App', 'library container')).toBe(true)
    expect(row('Datastore', 'Library Database', 'container library')).toBe(false)
  })

  it('needs every word to be found', () => {
    expect(row('Class', 'Customer', 'class customer')).toBe(true)
    expect(row('Class', 'Customer', 'class order')).toBe(false)
  })

  it('does not mind capitals or extra spaces', () => {
    expect(row('Class', 'Customer', '  CLASS    cUSTomer ')).toBe(true)
  })

  it('finds words in a type of more than one word, one by one', () => {
    expect(row('External system', 'Payments', 'system payments')).toBe(true)
    expect(row('System boundary', 'Thryft Platform', 'boundary')).toBe(true)
  })

  it('finds a diagram by its kind and name', () => {
    expect(row('Class diagram', 'Orders', 'diagram orders')).toBe(true)
    expect(row('Class diagram', 'Orders', 'architecture')).toBe(false)
  })
})
