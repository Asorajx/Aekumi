import { useEffect, useRef, useState } from 'react'
import { Handle, Position } from '@xyflow/react'
import type { NodeProps } from '@xyflow/react'
import type { ArchType } from '../../shared/schema'
import { CloseIcon, PlusIcon } from '../components/icons'
import { addAttribute, removeAttribute, setTechnology, updateAttribute, updateElement, useModel } from '../core/model'
import { SIDES, SLOTS } from './anchors'
import { formatAttribute, parseAttribute } from './attributeText'


/* =========================
   Anchor dots
   ========================= */

const POSITION = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left }

// Small dots along each edge, shown when pointing at the node. Dragging from one starts a line,
// and a line dropped near one snaps to it. Every dot can start or end a line.
function Anchors() {
  return (
    <>
      {SIDES.flatMap((side) =>
        SLOTS.map((slot) => (
          <Handle
            key={`${side}-${slot}`}
            id={`${side}-${slot}`}
            type="source"
            position={POSITION[side]}
            className="anchor"
            style={side === 'top' || side === 'bottom' ? { left: `${slot * 100}%` } : { top: `${slot * 100}%` }}
          />
        )),
      )}
    </>
  )
}


/* =========================
   Inline text box
   ========================= */

type InputProps = {
  label: string
  value: string
  placeholder?: string
  onSave: (text: string) => void
  onDone: () => void
  onTab?: (direction: 1 | -1, text: string) => void
  onEmptyBackspace?: () => void
}

// The text is edited in place, with only a caret. It saves on Enter, Tab or when it loses focus, and cancels on
// Escape. All the text is selected when it opens.
function InlineInput({ label, value, placeholder, onSave, onDone, onTab, onEmptyBackspace }: InputProps) {
  const settled = useRef(false)
  const inputRef = useRef<HTMLSpanElement>(null)

  // A new node is hidden until React Flow has measured it, and a hidden box cannot take focus.
  // So focusing is tried again on the next frames until it works.
  useEffect(() => {
    let frame = 0
    let tries = 0
    const input = inputRef.current
    if (input) input.textContent = value
    const focus = () => {
      if (!input) return
      input.focus()
      if (document.activeElement !== input && tries++ < 30) frame = requestAnimationFrame(focus)
    }
    focus()
    return () => cancelAnimationFrame(frame)
    // The text is only set when the box opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Only the first way out counts, so leaving by Tab does not also save on blur.
  const finish = (text: string, save: boolean) => {
    if (settled.current) return
    settled.current = true
    if (save) onSave(text)
  }

  return (
    <span
      ref={inputRef}
      className="node-input nodrag"
      role="textbox"
      aria-label={label}
      data-placeholder={placeholder}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      onFocus={(e) => window.getSelection()?.selectAllChildren(e.currentTarget)}
      onPaste={(e) => {
        // Pasted text stays on one line.
        e.preventDefault()
        document.execCommand('insertText', false, e.clipboardData.getData('text').replace(/\s+/g, ' '))
      }}
      onBlur={(e) => {
        // Leaving by Enter, Escape or Tab has already finished, and Tab may have opened the next box.
        if (settled.current) return
        finish(e.currentTarget.textContent ?? '', true)
        onDone()
      }}
      onKeyDown={(e) => {
        const text = e.currentTarget.textContent ?? ''
        if (e.key === 'Enter') {
          e.preventDefault()
          finish(text, true)
          onDone()
        } else if (e.key === 'Escape') {
          finish(text, false)
          onDone()
        } else if (e.key === 'Tab' && onTab) {
          e.preventDefault()
          finish(text, true)
          onTab(e.shiftKey ? -1 : 1, text)
        } else if (e.key === 'Backspace' && text === '' && onEmptyBackspace) {
          e.preventDefault()
          finish(text, false)
          onEmptyBackspace()
        }
      }}
    />
  )
}

// Clicking the name of a node that was already selected starts editing it, like renaming a file.
// A drag does not count, and neither does the first click on a node that was not selected.
function useRenameOnClick(selected: boolean, start: () => void) {
  const press = useRef({ x: 0, y: 0, wasSelected: false })

  return {
    onPointerDown: (e: React.PointerEvent) => {
      press.current = { x: e.clientX, y: e.clientY, wasSelected: selected }
    },
    onClick: (e: React.MouseEvent) => {
      const { x, y, wasSelected } = press.current
      if (wasSelected && e.detail === 1 && Math.hypot(e.clientX - x, e.clientY - y) < 4) start()
    },
  }
}

// A name is saved only when something other than blank was typed.
const saveName = (id: string, current: string, text: string) => {
  const name = text.trim()
  if (name && name !== current) updateElement(id, { name })
}

// The diagram can ask a node to start renaming, for example from the right-click menu or when it is created.
type NodeData = { elementId: string; renaming?: boolean; onEditDone?: () => void }


/* =========================
   Class node
   ========================= */

// Double-click, or click a selected name, to edit. Tab walks down the name and the attributes and ends
// on a blank row for a new one. The + below the attributes starts a new row too.
export function ClassNode({ data, selected }: NodeProps) {
  const { elements } = useModel()
  const { elementId, renaming, onEditDone } = data as NodeData
  const el = elements[elementId]
  const [editing, setEditing] = useState<string | null>(null) // 'name', 'new' (a row being typed) or an attribute's id
  const [draftKey, setDraftKey] = useState(0)
  const renameOnClick = useRenameOnClick(selected, () => setEditing('name'))

  // The node list updates a moment later, so the element can be missing for one frame.
  if (!el || el.type !== 'class') return null

  const attributes = el.properties.attributes
  const order = ['name', ...attributes.map((a) => a.id)]

  const stop = () => {
    setEditing(null)
    onEditDone?.()
  }
  const go = (next: string) => {
    onEditDone?.()
    setEditing(next)
    if (next === 'new') setDraftKey((k) => k + 1) // A fresh, empty box each time.
  }
  const neighbour = (current: string, direction: 1 | -1) => {
    const next = order[order.indexOf(current) + direction]
    return next ?? (direction === 1 ? 'new' : null)
  }

  return (
    <div className={`class-node${selected ? ' selected' : ''}`}>
      <Anchors />
      <div className="class-name" onDoubleClick={() => setEditing('name')} {...renameOnClick}>
        {editing === 'name' || renaming ? (
          <InlineInput
            label="Edit name"
            value={el.name}
            onSave={(text) => saveName(el.id, el.name, text)}
            onDone={stop}
            onTab={(direction) => {
              const next = neighbour('name', direction)
              next ? go(next) : stop()
            }}
          />
        ) : (
          el.name
        )}
      </div>
      <ul className="class-attributes">
        {attributes.map((a) => (
          <li key={a.id} onDoubleClick={() => setEditing(a.id)}>
            {editing === a.id ? (
              <InlineInput
                label="Edit attribute"
                value={formatAttribute(a)}
                onSave={(text) => updateAttribute(el.id, a.id, parseAttribute(text, a))}
                onDone={stop}
                onTab={(direction) => {
                  const next = neighbour(a.id, direction)
                  next ? go(next) : stop()
                }}
                onEmptyBackspace={() => {
                  removeAttribute(el.id, a.id)
                  go(neighbour(a.id, -1) ?? 'name')
                }}
              />
            ) : (
              <>
                <span>{formatAttribute(a)}</span>
                <button className="node-button nodrag" aria-label="Remove attribute" onClick={() => removeAttribute(el.id, a.id)}><CloseIcon size={12} /></button>
              </>
            )}
          </li>
        ))}
        {editing === 'new' && (
          <li>
            <InlineInput
              key={draftKey}
              label="Edit attribute"
              value=""
              placeholder="name: type"
              // A new attribute only exists once something is typed, so giving up leaves nothing behind.
              onSave={(text) => {
                const typed = parseAttribute(text, { name: '', type: 'string' })
                if (typed.name) addAttribute(el.id, typed)
              }}
              onDone={stop}
              onTab={(direction, text) => (direction === 1 ? (text.trim() ? go('new') : stop()) : go(order[order.length - 1]))}
              onEmptyBackspace={() => go(order[order.length - 1])}
            />
          </li>
        )}
      </ul>
      <button className="node-button node-add nodrag" aria-label="Add attribute" onClick={() => go('new')}><PlusIcon size={12} /></button>
    </div>
  )
}


/* =========================
   Architecture node
   ========================= */

export const TYPE_LABELS: Record<ArchType, string> = {
  system: 'System',
  container: 'Container',
  component: 'Component',
  external_system: 'External system',
  datastore: 'Datastore',
  screen: 'Screen',
}

// Double-click, or click a selected name, to edit it. Tab moves from the name to the technology line.
export function ArchNode({ data, selected }: NodeProps) {
  const { elements } = useModel()
  const { elementId, renaming, onEditDone } = data as NodeData
  const el = elements[elementId]
  const [editing, setEditing] = useState<'name' | 'technology' | null>(null)
  const renameOnClick = useRenameOnClick(selected, () => setEditing('name'))

  if (!el || el.type === 'class') return null

  const stop = () => {
    setEditing(null)
    onEditDone?.()
  }
  const go = (next: 'name' | 'technology') => {
    onEditDone?.()
    setEditing(next)
  }

  return (
    <div className={`arch-node${selected ? ' selected' : ''}`}>
      <Anchors />
      <div className="arch-type">{TYPE_LABELS[el.type]}</div>
      <div className="arch-name" onDoubleClick={() => setEditing('name')} {...renameOnClick}>
        {editing === 'name' || renaming ? (
          <InlineInput
            label="Edit name"
            value={el.name}
            onSave={(text) => saveName(el.id, el.name, text)}
            onDone={stop}
            onTab={(direction) => (direction === 1 ? go('technology') : stop())}
          />
        ) : (
          el.name
        )}
      </div>
      {/* This line always takes its space, so selecting the node does not change its size. */}
      <div className="arch-technology" onDoubleClick={() => setEditing('technology')}>
        {editing === 'technology' ? (
          <InlineInput
            label="Edit technology"
            value={el.properties.technology}
            placeholder="Technology"
            onSave={(text) => setTechnology(el.id, text.trim())}
            onDone={stop}
            onTab={(direction) => (direction === -1 ? go('name') : stop())}
          />
        ) : (
          el.properties.technology || <span className="node-placeholder">Technology</span>
        )}
      </div>
    </div>
  )
}
