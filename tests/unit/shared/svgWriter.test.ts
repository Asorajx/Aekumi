import { describe, expect, it } from 'vitest'
import { escapeXml, lengthOf, parseColour, paint, SvgWriter, TooManyItems } from '../../../shared/svgWriter'


/* =========================
   Colours
   ========================= */

describe('a colour', () => {
  it('is read from rgb and rgba, as the page gives it', () => {
    expect(parseColour('rgb(53, 56, 61)')).toEqual({ hex: '#35383d', opacity: 1 })
    expect(parseColour('rgba(184, 116, 68, 0.4)')).toEqual({ hex: '#b87444', opacity: 0.4 })
  })

  it('is read from the form that colour-mix comes back in', () => {
    expect(parseColour('color(srgb 1 0.5 0)')).toEqual({ hex: '#ff8000', opacity: 1 })
    expect(parseColour('color(srgb 0.9647 0.9373 0.9176 / 0.5)')).toEqual({ hex: '#f6efea', opacity: 0.5 })
  })

  it('is nothing at all when it is transparent, or is not a colour', () => {
    expect(parseColour('rgba(0, 0, 0, 0)')).toBeNull()
    expect(parseColour('transparent')).toBeNull()
    expect(parseColour('')).toBeNull()
  })

  it('is written as a hex colour and an opacity, because SVG 1.1 has no rgba', () => {
    expect(paint('fill', 'rgb(255, 255, 255)')).toBe(' fill="#ffffff"')
    expect(paint('stroke', 'rgba(0, 0, 0, 0.25)')).toBe(' stroke="#000000" stroke-opacity="0.25"')
    expect(paint('fill', 'rgba(0, 0, 0, 0)')).toBe(' fill="none"')
  })
})

describe('a length', () => {
  it('is a plain number, without px', () => {
    expect(lengthOf('13px')).toBe('13')
    expect(lengthOf('5px, 4px')).toBe('5 4')
    expect(lengthOf('0.75px')).toBe('0.75')
    expect(lengthOf('none')).toBe('none')
  })
})

describe('text in a file', () => {
  it('has the characters XML needs escaped', () => {
    expect(escapeXml('a < b && "c" > d')).toBe('a &lt; b &amp;&amp; &quot;c&quot; &gt; d')
  })
})


/* =========================
   The writer
   ========================= */

describe('the SVG writer', () => {
  it('counts what is drawn, and where the drawing reaches', () => {
    const w = new SvgWriter()
    w.rect(10, 20, 100, 50, ' fill="#ffffff"')
    w.ellipse(200, 100, 40, 20, ' fill="none"')
    w.line(0, 0, 300, 5, ' stroke="#000000"')
    w.polygon([[0, 0], [10, 0], [10, 10]], ' fill="#eeeeee"')
    expect(w.items).toBe(4)
    expect(w.reach()).toEqual({ x0: 0, y0: 0, x1: 300, y1: 120 })
  })

  it('rounds a box more across than down when given two sizes', () => {
    const w = new SvgWriter()
    w.rect(0, 0, 160, 80, '', 80, 12)
    expect(w.parts).toEqual(['<rect x="0" y="0" width="160" height="80" rx="80" ry="12"/>'])
  })

  it('writes each shape as plain SVG', () => {
    const w = new SvgWriter()
    w.rect(10, 20.456, 100, 50, ' fill="#ffffff"', 3)
    w.ellipse(200, 100, 40, 20, ' fill="none"')
    w.line(0, 0, 300, 5, ' stroke="#000000"')
    w.polygon([[0, 0], [10.123, 0], [10, 10]], ' fill="#eeeeee"')
    w.text(5, 6, 'a < b', ' font-size="12"')
    expect(w.parts).toEqual([
      '<rect x="10" y="20.46" width="100" height="50" rx="3" fill="#ffffff"/>',
      '<ellipse cx="200" cy="100" rx="40" ry="20" fill="none"/>',
      '<line x1="0" y1="0" x2="300" y2="5" stroke="#000000"/>',
      '<polygon points="0,0 10.12,0 10,10" fill="#eeeeee"/>',
      '<text x="5" y="6" font-size="12" xml:space="preserve">a &lt; b</text>',
    ])
  })

  it('makes a document with a white page and the drawing, with room round it', () => {
    const w = new SvgWriter()
    w.rect(100, 100, 200, 50, ' fill="#ffffff"')
    const doc = w.document(20)!
    expect(doc.width).toBe(240)
    expect(doc.height).toBe(90)
    expect(doc.svg).toContain('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="90" viewBox="80 80 240 90">')
    expect(doc.svg).toContain('<rect x="80" y="80" width="240" height="90" fill="#ffffff"/>')
    expect(doc.svg).toContain('<rect x="100" y="100" width="200" height="50" fill="#ffffff"/>')
    expect(doc.svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
  })

  it('has no document when nothing was drawn', () => {
    expect(new SvgWriter().document(20)).toBeNull()
  })

  it('stops when there is more than the limit, and does not carry on', () => {
    const w = new SvgWriter(3)
    w.rect(0, 0, 1, 1, '')
    w.rect(0, 0, 1, 1, '')
    w.rect(0, 0, 1, 1, '')
    expect(() => w.rect(0, 0, 1, 1, '')).toThrow(TooManyItems)
  })

  it('counts a piece of SVG that was copied as the number of things in it, and leaves how far it reaches to the caller', () => {
    const w = new SvgWriter()
    w.copy('<g><path d="M0,0"/><path d="M1,1"/></g>', 2)
    expect(w.items).toBe(2)
    expect(w.reach().x0).toBe(Infinity)
    w.grow(0, 0, 10, 10, 2)
    expect(w.reach()).toEqual({ x0: -2, y0: -2, x1: 12, y1: 12 })
  })
})
