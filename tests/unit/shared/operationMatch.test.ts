import { describe, expect, it } from 'vitest'
import { matchOperation } from '../../../shared/operationMatch'


/* =========================
   Matching a call to an operation
   ========================= */

const op = (id: string, name: string, params = '', type = '') => ({ id, name, params, type })
const full = (name: string, params = '', type = '') => ({ name, params, type, nameOnly: false })
const named = (name: string) => ({ name, params: '', type: '', nameOnly: true })

describe('a full definition', () => {
  const ops = [op('a', 'pay', 'amount: int', 'bool'), op('b', 'pay', '', ''), op('c', 'ship')]

  it('is the operation that has the same name, parameters and return type', () => {
    expect(matchOperation(full('pay', 'amount: int', 'bool'), ops)).toEqual({ kind: 'one', id: 'a' })
    expect(matchOperation(full('pay'), ops)).toEqual({ kind: 'one', id: 'b' })
  })

  it('does not mind spaces that change nothing', () => {
    expect(matchOperation(full('pay', '  amount:int ', ' bool'), ops)).toEqual({ kind: 'one', id: 'a' })
    expect(matchOperation(full('f', 'a,  b'), [op('x', 'f', 'a,b')])).toEqual({ kind: 'one', id: 'x' })
    expect(matchOperation(full('f', 'List< int >'), [op('x', 'f', 'List<int>')])).toEqual({ kind: 'one', id: 'x' })
  })

  it('is nothing when the parameters or the return type differ, so it becomes an operation of its own', () => {
    expect(matchOperation(full('pay', 'amount: int'), ops)).toEqual({ kind: 'none' })
    expect(matchOperation(full('pay', 'amount: float', 'bool'), ops)).toEqual({ kind: 'none' })
    expect(matchOperation(full('pay', '', 'int'), ops)).toEqual({ kind: 'none' })
  })

  it('tells names apart by their letters, upper and lower case included', () => {
    expect(matchOperation(full('Pay'), ops)).toEqual({ kind: 'none' })
  })

  it('takes the first of two operations that are the same', () => {
    expect(matchOperation(full('go'), [op('x', 'go'), op('y', 'go')])).toEqual({ kind: 'one', id: 'x' })
  })
})

describe('a name alone', () => {
  it('is the operation with that name when only one has it', () => {
    expect(matchOperation(named('ship'), [op('a', 'pay'), op('c', 'ship', 'to: Address')])).toEqual({ kind: 'one', id: 'c' })
  })

  it('is several when more than one has the name, so the user chooses', () => {
    expect(matchOperation(named('pay'), [op('a', 'pay', 'x'), op('b', 'pay'), op('c', 'ship')])).toEqual({ kind: 'several', ids: ['a', 'b'] })
  })

  it('is nothing when no operation has the name', () => {
    expect(matchOperation(named('refund'), [op('a', 'pay')])).toEqual({ kind: 'none' })
    expect(matchOperation(named('refund'), [])).toEqual({ kind: 'none' })
  })
})
