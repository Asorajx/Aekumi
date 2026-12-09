import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TemplateScope } from '../../shared/template'
import { isOwned } from '../../shared/schema'
import { diagramLines, projectLines } from '../../shared/templateStats'
import { useModel } from '../core/model'
import { usePicked } from '../core/selection'
import { sourceOf } from '../core/templateImport'
import { templateHost } from '../shell/dockHosts'
import StatLine from './StatLine'
import TemplateView from './TemplateView'


/* =========================
   Template panel
   ========================= */

type Level = 'element' | 'diagram' | 'project'
const LEVELS: [Level, string][] = [['element', 'Element'], ['diagram', 'Diagram'], ['project', 'Project']]

// The template as text, for what is picked, the diagram or the project. It is drawn into the element of the template, which is shown while the template
// is open. It stays drawn while text that was changed has not been dealt with, so that text is kept when the template is closed.
export default function TemplatePanel({ diagramId, open }: { diagramId: string; open: boolean }) {
  const picked = usePicked(diagramId)
  const model = useModel()
  const { elements } = model
  const one = picked.length === 1 ? picked[0] : null
  const [chosen, setChosen] = useState<Level | null>(null)
  const [busy, setBusy] = useState<TemplateScope | null>(null) // The template that has text that was changed, which stays until that is dealt with.

  // The template is of the picked element when there is one, and of the diagram when there is not, unless a level was chosen.
  const element = one?.kind === 'element' && elements[one.id] && !isOwned(elements[one.id]) ? one.id : null
  // Picking another element, or nothing, goes back to the usual level, unless the project was chosen.
  useEffect(() => setChosen((c) => (c === 'project' ? c : null)), [element])
  const level: Level = chosen === 'element' && element ? 'element' : chosen === 'project' ? 'project' : chosen === 'diagram' ? 'diagram' : element ? 'element' : 'diagram'
  const scope: TemplateScope = level === 'element' && element ? { kind: 'element', id: element } : level === 'project' ? { kind: 'project' } : { kind: 'diagram', id: diagramId }
  const shown = busy?.kind ?? level

  if (!open && !busy) return null
  return createPortal(
    <div className="properties in-dock">
      <div className="segmented panel-tabs" role="group" aria-label="Level">
        {LEVELS.map(([id, label]) => (
          <button key={id} aria-pressed={shown === id} disabled={!!busy || (id === 'element' && !element)} onClick={() => setChosen(id)}>{label}</button>
        ))}
      </div>
      {shown !== 'element' && (shown === 'project' ? projectLines(sourceOf(model)) : diagramLines(sourceOf(model), diagramId)).map((line) => <StatLine key={line} text={line} />)}
      <TemplateView key={JSON.stringify(busy ?? scope)} scope={busy ?? scope} onBusy={(on) => setBusy(on ? (busy ?? scope) : null)} />
    </div>,
    templateHost,
  )
}
