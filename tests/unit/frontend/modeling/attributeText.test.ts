import { describe, expect, it } from 'vitest'
import { formatAttribute, formatOperation, parseAttribute, parseOperation } from '../../../../frontend/modeling/attributeText'


/* =========================
   Attribute text
   ========================= */

const previous = { name: 'total', type: 'number' }

describe('attribute text', () => {
  it('shows an attribute as name: type', () => {
    expect(formatAttribute(previous)).toBe('total: number')
  })

  it('reads name and type, ignoring extra spaces', () => {
    expect(parseAttribute('  id :  string ', previous)).toEqual({ name: 'id', type: 'string' })
  })

  it('keeps the old type when only a name is typed', () => {
    expect(parseAttribute('amount', previous)).toEqual({ name: 'amount', type: 'number' })
  })

  it('keeps the old name when only a type is typed', () => {
    expect(parseAttribute(': Date', previous)).toEqual({ name: 'total', type: 'Date' })
  })

  it('keeps everything when the text is empty', () => {
    expect(parseAttribute('   ', previous)).toEqual(previous)
  })

  it('takes everything after the first colon as the type', () => {
    expect(parseAttribute('map: Record<string, number>', previous)).toEqual({ name: 'map', type: 'Record<string, number>' })
  })
})

describe('visibility', () => {
  it('reads + - # and ~ in front of an attribute', () => {
    expect(parseAttribute('+ id: string', previous).visibility).toBe('public')
    expect(parseAttribute('- id: string', previous).visibility).toBe('private')
    expect(parseAttribute('#id: string', previous).visibility).toBe('protected')
    expect(parseAttribute('~ id: string', previous).visibility).toBe('package')
  })

  it('has no visibility when there is no symbol', () => {
    expect(parseAttribute('id: string', previous).visibility).toBeUndefined()
  })

  it('shows the symbol in front of the attribute again', () => {
    expect(formatAttribute({ name: 'total', type: 'number', visibility: 'private' })).toBe('- total: number')
  })
})

describe('operation text', () => {
  const none = { name: 'old' }

  it('shows an operation as name(params): type', () => {
    expect(formatOperation({ name: 'add', params: 'item, count', type: 'void', visibility: 'public' })).toBe('+ add(item, count): void')
  })

  it('leaves out the type when there is none', () => {
    expect(formatOperation({ name: 'getSummary', params: '', type: '' })).toBe('getSummary()')
  })

  it('reads the name, the parameters, the type and the visibility', () => {
    expect(parseOperation('- validate(details): boolean', none)).toEqual({ name: 'validate', params: 'details', type: 'boolean', visibility: 'private' })
  })

  it('does not mistake a colon in the parameters for the type', () => {
    expect(parseOperation('add(item: Item, count: number)', none)).toEqual({ name: 'add', params: 'item: Item, count: number', type: '', visibility: undefined })
  })

  it('accepts a name with no brackets', () => {
    expect(parseOperation('getSummary', none)).toEqual({ name: 'getSummary', params: '', type: '', visibility: undefined })
  })

  it('keeps the old name when the name is missing', () => {
    expect(parseOperation('(a)', none).name).toBe('old')
  })
})
