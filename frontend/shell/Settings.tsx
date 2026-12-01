import { useEffect, useRef, useState } from 'react'
import { ACCENTS, ENVIRONMENTS, PRESETS, pairName, presetOf, resolveMode, themeName } from '../../shared/appearance'
import type { AccentId, EnvironmentId, Mode } from '../../shared/appearance'
import { BackIcon } from '../components/icons'
import { useModel } from '../core/model'
import { closeSettings } from '../core/settingsPage'
import { useAppearance } from '../core/viewSettings'
import AppearancePreview from './AppearancePreview'
import { useResolvedMode, useSystemDark } from './useAppearance'
import './settings.css'


/* =========================
   Settings
   ========================= */

const MODES: { id: Mode; label: string }[] = [{ id: 'system', label: 'System' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]

// What the preview shows while an option is pointed at or has the keyboard focus. Nothing is saved until an option is clicked.
type Peek = { mode?: Mode; environment?: EnvironmentId; accent?: AccentId }

// The page that replaces the workspace while it is open. The workspace stays where it is underneath, so nothing in it changes.
export default function Settings() {
  const model = useModel()
  const { mode, environment, accent, setMode, setEnvironment, setAccent, setPair } = useAppearance()
  const systemDark = useSystemDark()
  const now = useResolvedMode() // The colours the page is drawn in, which the swatches are shown in too.
  const [peek, setPeek] = useState<Peek | null>(null)
  const page = useRef<HTMLDivElement>(null)

  // The keys go to this page when it opens, and Escape goes back to the project.
  useEffect(() => {
    page.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeSettings()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const shown = { mode: peek?.mode ?? mode, environment: peek?.environment ?? environment, accent: peek?.accent ?? accent }
  const hover = (next: Peek) => ({
    onPointerEnter: () => setPeek(next),
    onPointerLeave: () => setPeek(null),
    onFocus: () => setPeek(next),
    onBlur: () => setPeek(null),
  })

  return (
    <div className="settings" ref={page} tabIndex={-1}>
      <nav className="settings-nav" aria-label="Settings">
        <button className="settings-back" onClick={closeSettings}>
          <BackIcon />
          {model.file ? 'Back to project' : 'Back'}
        </button>
        <div className="section-label">Settings</div>
        <div className="settings-category" aria-current="page">Appearance</div>
      </nav>
      <main className="settings-main">
        <h1>Appearance</h1>
        <div className="settings-columns">
          <div className="settings-options">
            <section>
              <div className="section-label">Mode</div>
              <div className="segmented" role="group" aria-label="Mode">
                {MODES.map((m) => (
                  <button key={m.id} aria-pressed={m.id === mode} onClick={() => setMode(m.id)} {...hover({ mode: m.id })}>{m.label}</button>
                ))}
              </div>
            </section>
            <section>
              <div className="section-label">Theme<span>{themeName(environment, accent)}</span></div>
              <div className="option-grid presets" role="group" aria-label="Theme">
                {PRESETS.map((p) => (
                  <Option key={`${p.environment}-${p.accent}`} selected={presetOf(environment, accent)?.environment === p.environment && presetOf(environment, accent)?.accent === p.accent} name={pairName(p.environment, p.accent)} onSelect={() => setPair(p.environment, p.accent)} {...hover({ environment: p.environment, accent: p.accent })}>
                    <ThemeChip environment={p.environment} accent={p.accent} mode={now} />
                  </Option>
                ))}
              </div>
            </section>
            <section>
              <div className="section-label">Environment</div>
              <div className="option-grid" role="group" aria-label="Environment">
                {ENVIRONMENTS.map((e) => (
                  <Option key={e.id} selected={e.id === environment} name={e.name} onSelect={() => setEnvironment(e.id)} {...hover({ environment: e.id })}>
                    <i className="swatch" style={{ background: `linear-gradient(135deg, ${e[now].page} 50%, ${e[now].raised} 50%)` }} />
                  </Option>
                ))}
              </div>
            </section>
            <section>
              <div className="section-label">Accent</div>
              <div className="option-grid" role="group" aria-label="Accent">
                {ACCENTS.map((a) => (
                  <Option key={a.id} selected={a.id === accent} name={a.name} onSelect={() => setAccent(a.id)} {...hover({ accent: a.id })}>
                    <i className="swatch" style={{ background: a[now].primary }} />
                  </Option>
                ))}
              </div>
            </section>
          </div>
          <aside className="settings-preview" aria-label="Preview">
            <div className="section-label">Preview<span>{pairName(shown.environment, shown.accent)}</span></div>
            <AppearancePreview environment={shown.environment} accent={shown.accent} mode={resolveMode(shown.mode, systemDark)} />
          </aside>
        </div>
      </main>
    </div>
  )
}

type OptionProps = { selected: boolean; name: string; onSelect: () => void; children: React.ReactNode } & React.HTMLAttributes<HTMLButtonElement>

// One choice: a small picture and its name, which is always shown. The one that is chosen has an outline and a tick.
function Option({ selected, name, onSelect, children, ...events }: OptionProps) {
  return (
    <button className="option" aria-pressed={selected} onClick={onSelect} {...events}>
      {children}
      <span>{name}</span>
    </button>
  )
}

// A small picture of a theme: its page, its panel and the fill of its buttons.
function ThemeChip({ environment, accent, mode }: { environment: EnvironmentId; accent: AccentId; mode: 'light' | 'dark' }) {
  const e = (ENVIRONMENTS.find((x) => x.id === environment) ?? ENVIRONMENTS[0])[mode]
  const a = (ACCENTS.find((x) => x.id === accent) ?? ACCENTS[0])[mode]
  return (
    <i className="theme-chip" style={{ background: e.page }}>
      <b style={{ background: e.surface, boxShadow: `0 0 0 1px ${e.border}` }} />
      <u style={{ background: a.primary }} />
      <s style={{ background: e.raised }} />
    </i>
  )
}
