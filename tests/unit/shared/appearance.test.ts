import { describe, expect, it } from 'vitest'
import { ACCENTS, DEFAULT_APPEARANCE, ENVIRONMENTS, PRESETS, accentOf, environmentOf, modeOf, pairName, presetOf, resolveMode, themeName, variablesFor } from '../../../shared/appearance'


/* =========================
   Contrast helpers
   ========================= */

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
const MODES = ['light', 'dark'] as const


/* =========================
   The palettes
   ========================= */

describe('palettes', () => {
  it('has the approved environments, accents and presets', () => {
    expect(ENVIRONMENTS.map((e) => e.id)).toEqual(['neutral', 'graphite', 'ivory', 'copper', 'fog', 'teal', 'ocean', 'sage', 'lavender', 'rose'])
    expect(ACCENTS.map((a) => a.id)).toEqual(['copper', 'espresso', 'graphite', 'teal', 'salmon', 'ocean', 'sage', 'lavender', 'rose'])
    expect(PRESETS).toHaveLength(12)
    expect(PRESETS[0]).toEqual({ environment: 'neutral', accent: 'copper' })
  })

  it('only presets of environments and accents that exist, each once', () => {
    const seen = new Set<string>()
    for (const p of PRESETS) {
      expect(ENVIRONMENTS.some((e) => e.id === p.environment)).toBe(true)
      expect(ACCENTS.some((a) => a.id === p.accent)).toBe(true)
      seen.add(`${p.environment}+${p.accent}`)
    }
    expect(seen.size).toBe(PRESETS.length)
  })

  it('has colours for every environment and accent in both modes', () => {
    for (const e of ENVIRONMENTS) for (const m of MODES) for (const v of Object.values(e[m])) expect(v).toMatch(/^(#[0-9a-f]{6}|rgba\(.+\))$/i)
    for (const a of ACCENTS) for (const m of MODES) for (const v of Object.values(a[m])) expect(v).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('keeps the default appearance as the Neutral and Copper look', () => {
    expect(DEFAULT_APPEARANCE).toEqual({ environment: 'neutral', accent: 'copper' })
    const light = variablesFor('neutral', 'copper', 'light')
    expect(light['--bg']).toBe('#fafaf9')
    expect(light['--surface']).toBe('#ffffff')
    expect(light['--primary']).toBe('#d49365')
    expect(variablesFor('neutral', 'copper', 'dark')['--bg']).toBe('#1b1c1e')
  })
})


/* =========================
   Contrast of every combination
   ========================= */

describe('contrast', () => {
  it('keeps text, borders and controls readable in every environment', () => {
    for (const e of ENVIRONMENTS) for (const m of MODES) {
      const c = e[m]
      for (const text of [c.text, c.muted, c.faint]) for (const ground of [c.page, c.surface, c.raised]) expect(contrast(text, ground), `${e.id} ${m} text ${text} on ${ground}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(c.node, c.surface), `${e.id} ${m} node border`).toBeGreaterThanOrEqual(3)
      expect(contrast(c.controlEdge, c.page), `${e.id} ${m} control edge`).toBeGreaterThanOrEqual(3)
    }
  })

  it('keeps text on every accent fill readable', () => {
    for (const a of ACCENTS) for (const m of MODES) {
      expect(contrast(a[m].onPrimary, a[m].primary), `${a.id} ${m} button text`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(a[m].onAccent, a[m].accent), `${a.id} ${m} text on accent`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the accent, its text and its second colour visible on every environment', () => {
    for (const e of ENVIRONMENTS) for (const a of ACCENTS) for (const m of MODES) for (const ground of [e[m].page, e[m].surface, e[m].raised]) {
      const name = `${e.id}+${a.id} ${m} on ${ground}`
      expect(contrast(a[m].accent, ground), `ring ${name}`).toBeGreaterThanOrEqual(3)
      expect(contrast(a[m].accentHover, ground), `text ${name}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(a[m].complement, ground), `second ${name}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})


/* =========================
   Variables
   ========================= */

describe('variablesFor', () => {
  it('gives every role the page uses, including the ones made from the accent', () => {
    const v = variablesFor('ocean', 'rose', 'dark')
    for (const name of ['--bg', '--surface', '--surface-raised', '--board-lane', '--border', '--border-strong', '--node-border', '--control-edge', '--text', '--text-muted', '--text-faint', '--placeholder', '--grid', '--hover', '--primary', '--primary-hover', '--on-primary', '--accent', '--accent-hover', '--accent-soft', '--accent-ring', '--focus', '--on-accent', '--complement', '--complement-soft', '--complement-edge', '--scrim'])
      expect(v[name], name).toBeTruthy()
  })

  it('changes with the environment and the accent independently', () => {
    const a = variablesFor('ocean', 'rose', 'light')
    const b = variablesFor('ocean', 'copper', 'light')
    const c = variablesFor('sage', 'rose', 'light')
    expect(a['--bg']).toBe(b['--bg'])
    expect(a['--primary']).not.toBe(b['--primary'])
    expect(a['--primary']).toBe(c['--primary'])
    expect(a['--bg']).not.toBe(c['--bg'])
  })

  it('has its own light and dark values', () => {
    expect(variablesFor('rose', 'copper', 'light')['--bg']).not.toBe(variablesFor('rose', 'copper', 'dark')['--bg'])
  })
})


/* =========================
   Preset or Custom
   ========================= */

describe('presetOf', () => {
  it('finds the preset that a pair is', () => {
    expect(presetOf('fog', 'lavender')).toEqual({ environment: 'fog', accent: 'lavender' })
  })

  it('is nothing for a pair that is not a preset, which is Custom', () => {
    expect(presetOf('ocean', 'rose')).toBeNull()
    expect(presetOf('fog', 'copper')).toBeNull()
  })

  it('names a theme by its preset, or Custom', () => {
    expect(themeName('fog', 'lavender')).toBe('Fog + Lavender')
    expect(themeName('ocean', 'rose')).toBe('Custom')
    expect(pairName('ocean', 'rose')).toBe('Ocean + Rose')
  })
})


/* =========================
   What was saved
   ========================= */

describe('saved choices', () => {
  it('is System for a new installation', () => {
    expect(modeOf(null, null)).toBe('system')
  })

  it('keeps a mode that was saved', () => {
    expect(modeOf('dark', null)).toBe('dark')
    expect(modeOf('light', 'dark')).toBe('light')
    expect(modeOf('system', 'dark')).toBe('system')
  })

  it('keeps what an earlier version saved, as the mode', () => {
    expect(modeOf(null, 'dark')).toBe('dark')
    expect(modeOf(null, 'light')).toBe('light')
  })

  it('is System when what was saved is odd', () => {
    expect(modeOf('blue', null)).toBe('system')
    expect(modeOf(null, 'blue')).toBe('system')
  })

  it('falls back to Neutral and Copper', () => {
    expect(environmentOf(null)).toBe('neutral')
    expect(environmentOf('nowhere')).toBe('neutral')
    expect(environmentOf('rose')).toBe('rose')
    expect(accentOf(null)).toBe('copper')
    expect(accentOf('stone')).toBe('copper')
    expect(accentOf('salmon')).toBe('salmon')
  })

  it('resolves System by what the system is using', () => {
    expect(resolveMode('system', true)).toBe('dark')
    expect(resolveMode('system', false)).toBe('light')
    expect(resolveMode('light', true)).toBe('light')
    expect(resolveMode('dark', false)).toBe('dark')
  })
})
