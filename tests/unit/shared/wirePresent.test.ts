import { describe, expect, it } from 'vitest'
import { clickEvent, screenOf, visibleIds } from '../../../shared/wirePresent'
import type { PresentPart } from '../../../shared/wirePresent'


/* =========================
   Presenting a screen
   ========================= */

const parts: PresentPart[] = [
  { id: 'home', parentId: null, kind: 'screen' },
  { id: 'card', parentId: 'home', kind: 'card', events: [{ on: 'click', do: 'navigate', target: 'cart' }] },
  { id: 'buy', parentId: 'card', kind: 'button' },
  { id: 'modal', parentId: 'home', kind: 'modal' },
  { id: 'inModal', parentId: 'modal', kind: 'text' },
  { id: 'secret', parentId: 'home', kind: 'text', hidden: true },
  { id: 'cart', parentId: null, kind: 'screen' },
  { id: 'item', parentId: 'cart', kind: 'text' },
]

describe('visibleIds', () => {
  it('shows one screen with what is inside it, but a modal and a hidden part only after a click', () => {
    expect([...visibleIds(parts, 'home', {})].sort()).toEqual(['buy', 'card', 'home'])
    expect([...visibleIds(parts, 'home', { modal: true, secret: true })].sort()).toEqual(['buy', 'card', 'home', 'inModal', 'modal', 'secret'])
    expect([...visibleIds(parts, 'cart', {})].sort()).toEqual(['cart', 'item'])
  })

  it('hides what is inside a part that is hidden by a click', () => {
    expect([...visibleIds(parts, 'home', { card: false })].sort()).toEqual(['home'])
  })
})

describe('clickEvent', () => {
  it('finds the click event on the part or on the nearest part around it', () => {
    expect(clickEvent(parts, 'buy')).toEqual({ on: 'click', do: 'navigate', target: 'cart' })
    expect(clickEvent(parts, 'item')).toBeUndefined()
  })

  it('ignores an event that is not a click', () => {
    expect(clickEvent([{ id: 'a', parentId: null, kind: 'input', events: [{ on: 'change', do: 'note' }] }], 'a')).toBeUndefined()
  })
})

describe('screenOf', () => {
  it('is the part at the top of the parts around a part', () => {
    expect(screenOf(parts, 'buy')).toBe('home')
    expect(screenOf(parts, 'cart')).toBe('cart')
  })
})
