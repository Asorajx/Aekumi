import { onGrid } from './grid'
import type { WireProps } from './schema'
import { layoutParts } from './wireLayout'
import type { LayoutIn, LayoutOut } from './wireLayout'
import { WIRE } from './wireKinds'


/* =========================
   Patterns
   ========================= */

// Groups of parts that are often needed together. A pattern is added as ordinary parts, laid out like a template without positions, and is not
// linked to afterwards.

type PatternPart = Pick<WireProps, 'kind' | 'items' | 'required' | 'layout'> & { text?: string; parts?: PatternPart[] }

export const WIRE_PATTERNS: Record<string, { label: string; part: PatternPart }> = {
  login: {
    label: 'Login form',
    part: {
      kind: 'card', text: 'Log in', parts: [
        { kind: 'input', text: 'Email', required: true },
        { kind: 'input', text: 'Password', required: true },
        { kind: 'checkbox', text: 'Remember me' },
        { kind: 'button', text: 'Log in' },
        { kind: 'link', text: 'Forgot password?' },
      ],
    },
  },
  contact: {
    label: 'Contact form',
    part: {
      kind: 'card', text: 'Contact us', parts: [
        { kind: 'input', text: 'Name', required: true },
        { kind: 'input', text: 'Email', required: true },
        { kind: 'textarea', text: 'Message', required: true },
        { kind: 'button', text: 'Send' },
      ],
    },
  },
  header: {
    label: 'Page header',
    part: {
      kind: 'container', parts: [
        { kind: 'navbar', text: 'Navigation', items: ['Home', 'Products', 'About'] },
        { kind: 'heading', text: 'Page title' },
      ],
    },
  },
  table: {
    label: 'Table with actions',
    part: {
      kind: 'container', parts: [
        { kind: 'heading', text: 'Records' },
        { kind: 'table' },
        { kind: 'button', text: 'Add' },
      ],
    },
  },
}

export type PlannedPattern = { props: WireProps; parent: number; rect: { x: number; y: number; width: number; height: number } }

// The parts of a pattern with where each goes, so a parent is always before what is in it. "parent" is the position of the part it is inside, or -1
// for the first one. Places are on the page, from the point the pattern starts at.
export function planPattern(id: string, at: { x: number; y: number }): PlannedPattern[] {
  const pattern = WIRE_PATTERNS[id]
  if (!pattern) return []
  const toLayout = (p: PatternPart): LayoutIn => ({ kind: p.kind, ...(p.text ? { text: p.text } : {}), ...((p.items ?? WIRE[p.kind].items) ? { items: p.items ?? WIRE[p.kind].items } : {}), ...(p.layout ? { layout: p.layout } : {}), parts: (p.parts ?? []).map(toLayout) })
  const [root] = layoutParts([toLayout(pattern.part)], at)
  const planned: PlannedPattern[] = []
  const walk = (p: PatternPart, out: LayoutOut, parent: number, ox: number, oy: number) => {
    const meta = WIRE[p.kind]
    const x = ox + out.x
    const y = oy + out.y
    const props: WireProps = { kind: p.kind, text: p.text ?? meta.text ?? '', ...(p.items ?? meta.items ? { items: [...(p.items ?? meta.items!)] } : {}), ...(p.required ? { required: true } : {}), ...(p.layout ? { layout: p.layout } : {}) }
    const index = planned.push({ props, parent, rect: { x: onGrid(x), y: onGrid(y), width: out.width, height: out.height } }) - 1
    p.parts?.forEach((c, i) => walk(c, out.parts[i], index, x, y))
  }
  walk(pattern.part, root, -1, 0, 0)
  return planned
}
