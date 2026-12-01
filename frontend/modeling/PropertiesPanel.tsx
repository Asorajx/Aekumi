import { useEffect, useRef, useState } from 'react'
import { allowedRelationshipTypes } from '../../shared/relationshipRules'
import { ChevronRightIcon, CloseIcon } from '../components/icons'
import { DIAGRAM_KINDS } from '../../shared/diagramKinds'
import { NOTE_STYLES, STEREOTYPES } from '../../shared/schema'
import type { TemplateScope } from '../../shared/template'
import { diagramLines, projectLines } from '../../shared/templateStats'
import type { NoteStyle } from '../../shared/schema'
import { canReverse, reverseRelationship, setMessageKind, setMessageOperation, setNoteStyle, setNoteText, setRelationshipType, setStereotype, setTechnology, updateElement, updateFragment, updateLine, updateMessage, updateRelationship, useModel } from '../core/model'
import type { RelationshipText } from '../core/model'
import { lineKey } from '../core/reducer'
import { usePicked } from '../core/selection'
import { PANEL, usePanelWidth, usePropertiesPanel } from '../core/viewSettings'
import Resizer from '../shell/Resizer'
import { sourceOf } from '../core/templateImport'
import { diagramsWith, tasksWith } from '../core/usage'
import { formatOperation } from './attributeText'
import { KIND_LABELS } from './lineEnds'
import { lineOf } from './lineStyle'
import type { DrawnLine } from './lineStyle'
import { TYPE_LABELS, USE_CASE_LABELS } from './nodes'
import { labelOf } from './sequence'
import TemplateView from './TemplateView'


/* =========================
   Fields
   ========================= */

type FieldProps = {
  label: string
  value: string
  onChange?: (value: string) => void // Called as it is typed in.
  onCommit?: (value: string) => void // Called when it is left, or Enter is pressed.
  multiline?: boolean
  list?: string
}

// A text field that keeps what is being typed until it is left, so a field can be empty for a moment while it is typed in. Escape
// puts back what was there when it was entered, and Enter leaves it. A description has lines, so it is left with Ctrl+Enter.
function Field({ label, value, onChange, onCommit, multiline = false, list }: FieldProps) {
  const [draft, setDraft] = useState(value)
  const focused = useRef(false)
  const entered = useRef(value)

  // A change from elsewhere, such as Undo, shows at once, unless the field is being typed in.
  useEffect(() => {
    if (!focused.current) setDraft(value)
  }, [value])

  const type = (next: string) => {
    setDraft(next)
    onChange?.(next)
  }
  const leave = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      setDraft(entered.current)
      onChange?.(entered.current)
      e.currentTarget.blur()
    } else if (e.key === 'Enter' && (!multiline || e.ctrlKey)) {
      e.preventDefault()
      e.currentTarget.blur()
    }
  }
  const shared = {
    value: draft,
    onFocus: () => {
      focused.current = true
      entered.current = value
    },
    onBlur: () => {
      focused.current = false
      onCommit?.(draft)
      setDraft(value)
    },
    onKeyDown: leave,
  }

  return (
    <label>
      {label}
      {multiline ? <textarea {...shared} rows={3} onChange={(e) => type(e.target.value)} /> : <input {...shared} list={list} onChange={(e) => type(e.target.value)} />}
    </label>
  )
}


/* =========================
   An element
   ========================= */

const KIND_NAME = (type: string) => (type === 'class' ? 'Class' : type in TYPE_LABELS ? TYPE_LABELS[type as keyof typeof TYPE_LABELS] : USE_CASE_LABELS[type as keyof typeof USE_CASE_LABELS])

type UseProps = { diagramId: string; onShowElement: (elementId: string, diagramId: string) => void; onOpenTask: (taskId: string) => void }

// Where an element is used: the diagrams it is on, and the tasks it is linked to. It opens and closes.
function Usages({ elementId, diagramId, onShowElement, onOpenTask }: UseProps & { elementId: string }) {
  const model = useModel()
  const diagrams = diagramsWith(model, elementId)
  const tasks = tasksWith(model, elementId)
  return (
    <details className="panel-usages" open>
      <summary className="section-label">
        Usages
        <ChevronRightIcon size={12} />
      </summary>
      {diagrams.length + tasks.length === 0 && <p className="panel-note">Not used</p>}
      {diagrams.map((d) => (
        <button key={d.id} className="panel-link" aria-current={d.id === diagramId || undefined} onClick={() => onShowElement(elementId, d.id)}>
          {d.name}
        </button>
      ))}
      {tasks.map((t) => (
        <button key={t.id} className="panel-link" onClick={() => onOpenTask(t.id)}>
          {t.title}
          <span className="panel-link-detail">Task</span>
        </button>
      ))}
    </details>
  )
}

// A note is only on its diagram, so it has no name, description or usages: only its text and style.
function NoteSection({ id }: { id: string }) {
  const { elements } = useModel()
  const el = elements[id]
  if (el?.type !== 'note') return null
  return (
    <>
      <div className="section-label">Note</div>
      <Field label="Text" value={el.properties.text} multiline onCommit={(text) => setNoteText(id, text)} />
      <label>
        Style
        <select value={el.properties.style} onChange={(e) => setNoteStyle(id, e.target.value as NoteStyle)}>
          {NOTE_STYLES.map((s) => <option key={s} value={s}>{s === 'note' ? 'Note' : 'Text'}</option>)}
        </select>
      </label>
    </>
  )
}

function ElementSection({ id, ...use }: UseProps & { id: string }) {
  const { elements } = useModel()
  const el = elements[id]
  if (!el) return null
  if (el.type === 'note') return <NoteSection id={id} />
  return (
    <>
      <div className="section-label">{KIND_NAME(el.type)}</div>
      <Field label="Name" value={el.name} onChange={(name) => name.trim() && updateElement(id, { name }, true)} />
      <Field label="Description" value={el.description} multiline onChange={(description) => updateElement(id, { description }, true)} />
      {el.type === 'class' && (
        <>
          <Field label="Stereotype" value={el.properties.stereotype ?? ''} list="stereotype-presets" onCommit={(text) => setStereotype(id, text)} />
          <datalist id="stereotype-presets">{STEREOTYPES.map((s) => <option key={s} value={s} />)}</datalist>
        </>
      )}
      {'technology' in el.properties && <Field label="Technology" value={el.properties.technology} onChange={(text) => setTechnology(id, text)} />}
      <Usages elementId={id} {...use} />
    </>
  )
}


/* =========================
   A relationship
   ========================= */

function RelationshipSection({ id, diagramId }: { id: string; diagramId: string }) {
  const { relationships, elements, lines } = useModel()
  const relationship = relationships[id]
  if (!relationship) return null
  const from = elements[relationship.from]
  const to = elements[relationship.to]
  const drawn: DrawnLine = { ...relationship, ...lines[lineKey(diagramId, id)] }
  const look = lineOf(drawn)
  const same = relationship.from === relationship.to
  const kinds = allowedRelationshipTypes(from.type, to.type, same)
  const text = (key: keyof RelationshipText, label: string) => <Field label={label} value={relationship[key] ?? ''} onChange={(value) => updateRelationship(id, { [key]: value })} />

  return (
    <>
      <div className="section-label">{KIND_LABELS[relationship.type]}</div>
      <label>
        Kind
        <select value={relationship.type} disabled={kinds.length < 2} onChange={(e) => setRelationshipType(id, e.target.value as typeof relationship.type)}>
          {kinds.map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
        </select>
      </label>
      <p className="panel-ends">
        {from.name} → {to.name}
      </p>
      <button className="button" disabled={!canReverse(id)} onClick={() => reverseRelationship(id)}>Reverse direction</button>
      {text('label', 'Label')}
      {text('fromRole', 'Start role')}
      {text('fromMultiplicity', 'Start multiplicity')}
      {text('toRole', 'End role')}
      {text('toMultiplicity', 'End multiplicity')}
      <div className="section-label">Line</div>
      <label className="panel-check">
        <input type="checkbox" checked={look.dashed} onChange={(e) => updateLine(diagramId, id, { dashed: e.target.checked })} />
        Dashed
      </label>
      {!same && (
        <label className="panel-check">
          <input type="checkbox" checked={look.elbow} onChange={(e) => updateLine(diagramId, id, { elbow: e.target.checked })} />
          Right angles
        </label>
      )}
      <Field
        label="Width"
        value={String(look.width)}
        onCommit={(value) => Number(value) >= 0.5 && updateLine(diagramId, id, { width: Number(value) })}
      />
    </>
  )
}


/* =========================
   A fragment
   ========================= */

// The condition of a fragment, and for an alt the condition of its second part.
function FragmentSection({ id, diagramId }: { id: string; diagramId: string }) {
  const { diagrams } = useModel()
  const fragment = diagrams[diagramId]?.fragments?.find((f) => f.id === id)
  if (!fragment) return null
  return (
    <>
      <div className="section-label">{fragment.kind[0].toUpperCase() + fragment.kind.slice(1)} fragment</div>
      <Field label="Condition" value={fragment.condition} onChange={(condition) => updateFragment(diagramId, id, { condition }, true)} />
      {fragment.kind === 'alt' && <Field label="Else condition" value={fragment.elseCondition ?? ''} onChange={(elseCondition) => updateFragment(diagramId, id, { elseCondition }, true)} />}
    </>
  )
}


/* =========================
   A message
   ========================= */

const MESSAGE_KINDS = [['call', 'Call'], ['async', 'Asynchronous'], ['return', 'Return']] as const

// The words of a message, its kind, the operation it calls, and the lifelines it joins.
function MessageSection({ id, diagramId }: { id: string; diagramId: string }) {
  const { diagrams, elements } = useModel()
  const message = diagrams[diagramId]?.messages?.find((m) => m.id === id)
  if (!message) return null
  const receiver = elements[message.to]
  const operations = receiver?.type === 'class' ? receiver.properties.operations : []
  const name = (elementId: string) => elements[elementId]?.name ?? 'None'

  // A call to an operation keeps its name when the field is left empty, as on the diagram.
  const saveText = (text: string) => {
    const value = text.trim()
    if (value || !message.operationId) updateMessage(diagramId, id, value)
  }

  return (
    <>
      <div className="section-label">Message</div>
      <Field label="Text" value={labelOf(message, operations)} onCommit={saveText} />
      <label>
        Kind
        <select value={message.kind} onChange={(e) => setMessageKind(diagramId, id, e.target.value as typeof message.kind)}>
          {MESSAGE_KINDS.map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
        </select>
      </label>
      {message.kind !== 'return' && receiver?.type === 'class' && (
        <label>
          Operation
          <select value={message.operationId ?? ''} onChange={(e) => setMessageOperation(diagramId, id, e.target.value)}>
            {!message.operationId && <option value="" disabled>Choose</option>}
            {operations.map((o) => <option key={o.id} value={o.id}>{formatOperation({ ...o, visibility: undefined })}</option>)}
          </select>
        </label>
      )}
      <p className="panel-ends">
        {name(message.from)} → {name(message.to)}
      </p>
    </>
  )
}


/* =========================
   The diagram and the project
   ========================= */

// With nothing picked, the panel is about the diagram, and the project it is in: what each is, and how much is in it.
function DiagramSection({ diagramId }: { diagramId: string }) {
  const model = useModel()
  const source = sourceOf(model)
  const diagram = model.diagrams[diagramId]
  if (!diagram) return null
  return (
    <>
      <div className="section-label">Diagram</div>
      <p className="panel-ends">{diagram.name}</p>
      {[DIAGRAM_KINDS[diagram.type].label, ...diagramLines(source, diagramId)].map((line) => <p className="panel-note" key={line}>{line}</p>)}
      <div className="section-label">Project</div>
      {projectLines(source).map((line) => <p className="panel-note" key={line}>{line}</p>)}
    </>
  )
}


/* =========================
   Properties panel
   ========================= */

type View = 'properties' | 'template'
type Level = 'element' | 'diagram' | 'project'
const LEVELS: [Level, string][] = [['element', 'Element'], ['diagram', 'Diagram'], ['project', 'Project']]

// The panel beside a diagram, with two views of the same data. Properties is the forms: what is picked on the diagram, one element or one line, or what
// kind of thing a message or a bar is, and with nothing picked the diagram and the project. Template is the same as text, for what is picked, the
// diagram or the project. The template view is wider, so its text can be read.
export default function PropertiesPanel({ diagramId, onShowElement, onOpenTask }: UseProps) {
  const picked = usePicked(diagramId)
  const model = useModel()
  const { elements, relationships, diagrams } = model
  const [, setOpen] = usePropertiesPanel()
  const [view, setView] = useState<View>('properties')
  const [width, setWidth] = usePanelWidth(view)
  const [chosen, setChosen] = useState<Level | null>(null)
  const [busy, setBusy] = useState<TemplateScope | null>(null) // The template that has text that was changed, which stays until that is dealt with.
  const one = picked.length === 1 ? picked[0] : null
  const known = one && (one.kind === 'element' ? elements[one.id] : one.kind === 'relationship' ? relationships[one.id] : one.kind === 'fragment' ? diagrams[diagramId]?.fragments?.some((f) => f.id === one.id) : true)

  // The template is of the picked element when there is one, and of the diagram when there is not, unless a level was chosen.
  const element = one?.kind === 'element' && elements[one.id] && elements[one.id].type !== 'note' ? one.id : null
  // Picking another element, or nothing, goes back to the usual level, unless the project was chosen.
  useEffect(() => setChosen((c) => (c === 'project' ? c : null)), [element])
  const level: Level = chosen === 'element' && element ? 'element' : chosen === 'project' ? 'project' : chosen === 'diagram' ? 'diagram' : element ? 'element' : 'diagram'
  const scope: TemplateScope = level === 'element' && element ? { kind: 'element', id: element } : level === 'project' ? { kind: 'project' } : { kind: 'diagram', id: diagramId }

  const shown = busy?.kind ?? level
  return (
    <>
      <Resizer width={width} onChange={setWidth} min={PANEL[view].min} max={PANEL[view].max} initial={PANEL[view].default} label="Resize panel" edge="left" />
      <aside className={`properties${view === 'template' ? ' wide' : ''}`} style={{ width }} aria-label="Properties">
        <div className="panel-head">
          <div className="segmented" role="tablist" aria-label="View">
            <button role="tab" aria-selected={view === 'properties'} onClick={() => setView('properties')}>Properties</button>
            <button role="tab" aria-selected={view === 'template'} onClick={() => setView('template')}>Template</button>
          </div>
          <button className="icon-button" aria-label="Close panel" onClick={() => setOpen(false)}><CloseIcon /></button>
        </div>
        {view === 'template' ? (
          <>
            <div className="segmented panel-tabs" role="group" aria-label="Level">
              {LEVELS.map(([id, label]) => (
                <button key={id} aria-pressed={shown === id} disabled={!!busy || (id === 'element' && !element)} onClick={() => setChosen(id)}>{label}</button>
              ))}
            </div>
            {shown !== 'element' && (shown === 'project' ? projectLines(sourceOf(model)) : diagramLines(sourceOf(model), diagramId)).map((line) => <p className="panel-note" key={line}>{line}</p>)}
            <TemplateView key={JSON.stringify(busy ?? scope)} scope={busy ?? scope} onBusy={(on) => setBusy(on ? (busy ?? scope) : null)} />
          </>
        ) : picked.length > 1 ? (
          <p className="panel-note">{`${picked.length} items selected`}</p>
        ) : !one || !known ? (
          <DiagramSection diagramId={diagramId} />
        ) : one.kind === 'element' ? (
          <ElementSection key={one.id} id={one.id} diagramId={diagramId} onShowElement={onShowElement} onOpenTask={onOpenTask} />
        ) : one.kind === 'relationship' ? (
          <RelationshipSection key={one.id} id={one.id} diagramId={diagramId} />
        ) : one.kind === 'fragment' ? (
          <FragmentSection key={one.id} id={one.id} diagramId={diagramId} />
        ) : one.kind === 'message' ? (
          <MessageSection key={one.id} id={one.id} diagramId={diagramId} />
        ) : (
          <div className="section-label">Activation bar</div>
        )}
      </aside>
    </>
  )
}
