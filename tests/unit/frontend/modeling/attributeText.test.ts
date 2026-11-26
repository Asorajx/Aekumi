import { describe, expect, it } from 'vitest'
import { formatAttribute, parseAttribute } from '../../../../frontend/modeling/attributeText'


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
