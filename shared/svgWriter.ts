/* =========================
   Colours and numbers
   ========================= */

// SVG 1.1 has no rgba(), and the page also gives colours in the form color(srgb r g b / a), so a colour is a hex value and an opacity.
export function parseColour(css: string): { hex: string; opacity: number } | null {
  const rgb = css.match(/rgba?\(([^)]+)\)/)
  const srgb = css.match(/color\(srgb ([^)]+)\)/)
  if (!rgb && !srgb) return null
  const [r, g, b, a = 1] = rgb
    ? rgb[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    : srgb![1].split(/[ /]+/).filter(Boolean).map(Number).map((v, i) => (i < 3 ? v * 255 : v))
  if (a === 0) return null
  const hex = '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  return { hex, opacity: a }
}

// The attributes that paint with a colour, such as fill="#ffffff", or fill="none" for no colour.
export function paint(name: 'fill' | 'stroke', css: string): string {
  const colour = parseColour(css)
  if (!colour) return ` ${name}="none"`
  return ` ${name}="${colour.hex}"` + (colour.opacity < 1 ? ` ${name}-opacity="${+colour.opacity.toFixed(3)}"` : '')
}

// A length from the page, such as 13px or 5px, 4px, as plain numbers.
export const lengthOf = (css: string) => css.replace(/px/g, '').replace(/,\s*/g, ' ')

export const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const n = (v: number) => +v.toFixed(2)


/* =========================
   The writer
   ========================= */

// Drawing has more things in it than the limit allows.
export class TooManyItems extends Error {}

type Reach = { x0: number; y0: number; x1: number; y1: number }

// The one place that writes SVG. A diagram is drawn on it with a few shapes, and it keeps count of them, and of how far the drawing reaches.
export class SvgWriter {
  readonly parts: string[] = []
  items = 0
  private box: Reach = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }

  private readonly maxItems: number

  constructor(maxItems = Infinity) {
    this.maxItems = maxItems
  }

  reach(): Reach {
    return { ...this.box }
  }

  // Makes the drawing reach a little further, to hold something that was drawn.
  grow(x: number, y: number, width: number, height: number, extra = 0) {
    this.box = {
      x0: Math.min(this.box.x0, x - extra),
      y0: Math.min(this.box.y0, y - extra),
      x1: Math.max(this.box.x1, x + width + extra),
      y1: Math.max(this.box.y1, y + height + extra),
    }
  }

  private add(markup: string, items = 1) {
    this.items += items
    if (this.items > this.maxItems) throw new TooManyItems()
    this.parts.push(markup)
  }

  rect(x: number, y: number, width: number, height: number, attributes: string, rx = 0, ry = rx) {
    this.add(`<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}"${rx ? ` rx="${n(rx)}"` : ''}${ry !== rx ? ` ry="${n(ry)}"` : ''}${attributes}/>`)
    this.grow(x, y, width, height)
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, attributes: string) {
    this.add(`<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}"${attributes}/>`)
    this.grow(cx - rx, cy - ry, rx * 2, ry * 2)
  }

  line(x1: number, y1: number, x2: number, y2: number, attributes: string) {
    this.add(`<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"${attributes}/>`)
    this.grow(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1))
  }

  polygon(points: [number, number][], attributes: string) {
    this.add(`<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}"${attributes}/>`)
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    this.grow(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  }

  // The caller says how far the text reaches, because only it has measured the text.
  text(x: number, y: number, content: string, attributes: string) {
    this.add(`<text x="${n(x)}" y="${n(y)}"${attributes} xml:space="preserve">${escapeXml(content)}</text>`)
  }

  // A piece of SVG that was already on the page, with how many things are in it. The caller grows the drawing for each thing in it, because
  // the box of the whole picture is often larger than what is drawn in it.
  copy(markup: string, items: number) {
    this.add(markup, items)
  }

  // The whole file: a white page, as large as the drawing with room round it, and the drawing on it.
  document(pad: number): { svg: string; width: number; height: number; items: number } | null {
    const { x0, y0, x1, y1 } = this.box
    if (!isFinite(x0)) return null
    const x = n(x0 - pad)
    const y = n(y0 - pad)
    const width = n(x1 - x0 + 2 * pad)
    const height = n(y1 - y0 + 2 * pad)
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">\n<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#ffffff"/>\n${this.parts.join('\n')}\n</svg>\n`
    return { svg, width, height, items: this.items }
  }
}
