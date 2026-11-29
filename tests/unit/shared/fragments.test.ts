import { describe, expect, it } from 'vitest'
import { DEFAULT_HEIGHT, DEFAULT_WIDTH, enclosedBy, MIN_HEIGHT, MIN_PART, MIN_WIDTH, moveFragment, newFragment, tidyFragment, wrapBox } from '../../../shared/fragments'
import { Diagram, Fragment } from '../../../shared/schema'
import type { Fragment as FragmentType } from '../../../shared/schema'


/* =========================
   Fragments
   ========================= */

const alt: FragmentType = { id: 'f', kind: 'alt', left: 100, right: 400, top: 200, bottom: 400, condition: 'in stock', elseAt: 300, elseCondition: 'else' }
const loop: FragmentType = { id: 'g', kind: 'loop', left: 100, right: 400, top: 200, bottom: 400, condition: 'each item' }

describe('the shape of a fragment', () => {
  it('has a kind of alt, loop or opt, and no other', () => {
    for (const kind of ['alt', 'loop', 'opt']) expect(Fragment.parse({ ...loop, kind }).kind).toBe(kind)
    expect(() => Fragment.parse({ ...loop, kind: 'par' })).toThrow()
  })

  it('is optional on a diagram, so diagrams made before have none', () => {
    expect(Diagram.parse({ id: 'd', type: 'sequence', name: 'S', nodes: [] }).fragments).toBeUndefined()
    expect(Diagram.parse({ id: 'd', type: 'sequence', name: 'S', nodes: [], fragments: [alt] }).fragments).toEqual([alt])
  })
})

describe('newFragment', () => {
  it('is the usual size, on the grid, around the place given', () => {
    const f = newFragment('opt', { x: 403, y: 297 })
    expect(f).toMatchObject({ kind: 'opt', condition: '' })
    expect(f.right - f.left).toBe(DEFAULT_WIDTH)
    expect(f.bottom - f.top).toBe(DEFAULT_HEIGHT)
    for (const edge of [f.left, f.right, f.top, f.bottom]) expect(edge % 10).toBe(0)
    expect((f.left + f.right) / 2).toBeCloseTo(403, -1)
  })

  it('gives an alt its dividing line in the middle, and the others none', () => {
    const a = newFragment('alt', { x: 400, y: 300 })
    expect(a.elseAt).toBe((a.top + a.bottom) / 2)
    expect(a.elseCondition).toBe('else')
    expect(newFragment('loop', { x: 400, y: 300 }).elseAt).toBeUndefined()
  })
})

describe('wrapBox', () => {
  it('is a box a little way outside everything it is given, on the grid', () => {
    const box = wrapBox([{ left: 100, right: 300, top: 200, bottom: 230 }, { left: 150, right: 250, top: 300, bottom: 340 }])
    expect(box).toEqual({ left: 70, right: 330, top: 170, bottom: 370 })
  })

  it('is never smaller than the least size', () => {
    const box = wrapBox([{ left: 100, right: 110, top: 200, bottom: 205 }])
    expect(box.right - box.left).toBeGreaterThanOrEqual(MIN_WIDTH)
    expect(box.bottom - box.top).toBeGreaterThanOrEqual(MIN_HEIGHT)
  })

  it('stays on the grid when the boxes do not', () => {
    const box = wrapBox([{ left: 101, right: 299, top: 203, bottom: 231 }])
    for (const edge of Object.values(box)) expect(edge % 10).toBe(0)
    expect(box.left).toBeLessThanOrEqual(101 - 30 + 9) // Never inside what it wraps.
    expect(box.right).toBeGreaterThanOrEqual(299 + 30)
  })
})

describe('tidyFragment', () => {
  it('keeps at least the least width and height, from the left and top', () => {
    const t = tidyFragment({ ...loop, left: 380, right: 400, top: 390, bottom: 400 })
    expect(t.right - t.left).toBe(MIN_WIDTH)
    expect(t.bottom - t.top).toBe(MIN_HEIGHT)
    expect(t.left).toBe(380)
    expect(t.top).toBe(390)
  })

  it('puts the dividing line of an alt inside, a least part from each edge', () => {
    expect(tidyFragment({ ...alt, elseAt: 190 }).elseAt).toBe(200 + MIN_PART)
    expect(tidyFragment({ ...alt, elseAt: 999 }).elseAt).toBe(400 - MIN_PART)
    expect(tidyFragment({ ...alt, elseAt: undefined }).elseAt).toBe(300)
  })

  it('moves the dividing line back inside when the fragment is made shorter', () => {
    const t = tidyFragment({ ...alt, bottom: 250 })
    expect(t.bottom - t.top).toBeGreaterThanOrEqual(MIN_HEIGHT)
    expect(t.elseAt!).toBeGreaterThanOrEqual(t.top + MIN_PART)
    expect(t.elseAt!).toBeLessThanOrEqual(t.bottom - MIN_PART)
  })

  it('leaves no dividing line, or text for it, on a loop or an opt', () => {
    const t = tidyFragment({ ...loop, elseAt: 300, elseCondition: 'x' })
    expect(t).not.toHaveProperty('elseAt')
    expect(t).not.toHaveProperty('elseCondition')
  })

  it('puts every edge on the grid', () => {
    const t = tidyFragment({ ...alt, left: 103, right: 407, top: 201, bottom: 409, elseAt: 303 })
    for (const edge of [t.left, t.right, t.top, t.bottom, t.elseAt!]) expect(edge % 10).toBe(0)
  })

  it('does not change the one it is given', () => {
    const before = structuredClone(alt)
    tidyFragment({ ...alt, elseAt: 999 })
    expect(alt).toEqual(before)
  })
})

describe('moveFragment', () => {
  it('moves every edge and the dividing line by the same distance, and keeps the size', () => {
    const m = moveFragment(alt, 50, -30)
    expect(m).toMatchObject({ left: 150, right: 450, top: 170, bottom: 370, elseAt: 270 })
  })
})

describe('enclosedBy', () => {
  const area = { left: 50, right: 450, top: 150, bottom: 450 }

  it('is true when the whole boundary is inside the box', () => {
    expect(enclosedBy(alt, area)).toBe(true)
  })

  it('is false when any edge is outside it, or the box only touches the fragment', () => {
    expect(enclosedBy(alt, { ...area, right: 399 })).toBe(false)
    expect(enclosedBy(alt, { ...area, top: 250 })).toBe(false)
    expect(enclosedBy(alt, { left: 150, right: 350, top: 250, bottom: 350 })).toBe(false) // Inside the fragment, so not enclosing it.
  })
})
