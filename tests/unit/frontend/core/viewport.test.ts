import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadModel } from '../../../../frontend/core/model'
import { forgetViews, recalledView, rememberView } from '../../../../frontend/core/viewport'


/* =========================
   Where each diagram was being looked at
   ========================= */

const stored = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => stored.get(k) ?? null,
  setItem: (k: string, v: string) => void stored.set(k, v),
  removeItem: (k: string) => void stored.delete(k),
})

const open = (file: string) => loadModel({ file, untitled: false, elements: [], relationships: [], diagrams: [], nodes: [], tasks: [], lines: [] } as never)

describe('remembering the view of each diagram', () => {
  beforeEach(() => {
    forgetViews()
    open('C:/a.aekumi')
  })

  it('gives back the place and zoom a diagram was left at, and nothing for one that was never opened', () => {
    rememberView('d1', { x: -120, y: 40, zoom: 1.5 })
    expect(recalledView('d1')).toEqual({ x: -120, y: 40, zoom: 1.5 })
    expect(recalledView('d2')).toBeUndefined()
  })

  it('keeps each diagram its own, and the latest one for a diagram', () => {
    rememberView('d1', { x: 1, y: 2, zoom: 1 })
    rememberView('d2', { x: 3, y: 4, zoom: 2 })
    rememberView('d1', { x: 5, y: 6, zoom: 0.5 })
    expect(recalledView('d1')).toEqual({ x: 5, y: 6, zoom: 0.5 })
    expect(recalledView('d2')).toEqual({ x: 3, y: 4, zoom: 2 })
  })

  it('keeps the views of each project apart, and still has them after the project is opened again', () => {
    rememberView('d1', { x: 1, y: 2, zoom: 1 })
    open('C:/b.aekumi')
    expect(recalledView('d1')).toBeUndefined()
    rememberView('d1', { x: 9, y: 9, zoom: 2 })
    open('C:/a.aekumi')
    expect(recalledView('d1')).toEqual({ x: 1, y: 2, zoom: 1 })
  })

  it('keeps the projects used last, and drops the oldest', () => {
    for (let i = 0; i < 25; i++) {
      open(`C:/p${i}.aekumi`)
      rememberView('d1', { x: i, y: 0, zoom: 1 })
    }
    open('C:/p0.aekumi')
    expect(recalledView('d1')).toBeUndefined()
    open('C:/p24.aekumi')
    expect(recalledView('d1')).toEqual({ x: 24, y: 0, zoom: 1 })
    expect(Object.keys(JSON.parse(stored.get('aekumi.views')!))).toHaveLength(20)
  })

  it('ignores a view that is not a place and a zoom, and text that is not JSON', () => {
    stored.set('aekumi.views', JSON.stringify({ 'C:/a.aekumi': { d1: { x: 'a', y: 0, zoom: 1 }, d2: { x: 0, y: 0, zoom: 0 } } }))
    expect(recalledView('d1')).toBeUndefined()
    expect(recalledView('d2')).toBeUndefined()
    stored.set('aekumi.views', '{')
    expect(recalledView('d1')).toBeUndefined()
  })
})
