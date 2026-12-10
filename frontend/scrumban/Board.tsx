import { Fragment, useState } from 'react'
import { PlusIcon } from '../components/icons'
import { STATUSES } from '../../shared/schema'
import type { Status } from '../../shared/schema'
import { addTask, moveTask, useModel } from '../core/model'
import './scrumban.css'


/* =========================
   Board
   ========================= */

export const STATUS_LABELS: Record<Status, string> = {
  backlog: 'Backlog',
  ready: 'Ready',
  in_progress: 'In Progress',
  review: 'Review',
  done: 'Done',
}

type Props = { selectedId: string | null; onSelect: (taskId: string) => void; onShowElement: (elementId: string) => void }

export default function Board({ selectedId, onSelect, onShowElement }: Props) {
  const { tasks, elements } = useModel()
  // Where a dragged card would go: the column, and the card it would go before, or null for the end. A line is drawn there.
  const [drop, setDrop] = useState<{ status: Status; before: string | null } | null>(null)

  return (
    <div className="board">
      {STATUSES.map((status) => {
        const cards = Object.values(tasks).filter((t) => t.status === status).sort((a, b) => a.position - b.position)
        const line = <div className="card-drop" />
        return (
          <section
            key={status}
            className="column"
            aria-label={STATUS_LABELS[status]}
            onDragOver={(e) => {
              e.preventDefault()
              if (drop?.status !== status) setDrop({ status, before: null })
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDrop(null)}
            onDrop={(e) => {
              moveTask(e.dataTransfer.getData('text/plain'), status, drop?.status === status ? drop.before : null)
              setDrop(null)
            }}
          >
            <header>
              {STATUS_LABELS[status]}
              <button className="icon-button" onClick={() => onSelect(addTask(status))} aria-label={`Add task to ${STATUS_LABELS[status]}`}><PlusIcon /></button>
            </header>
            {cards.map((t, i) => (
              <Fragment key={t.id}>
                {drop?.status === status && drop.before === t.id && line}
                {/* The card is a box, not a button, so the task and each of its elements are buttons of their own and none is inside another. */}
                <div
                  className={`card${t.id === selectedId ? ' selected' : ''}`}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                  onDragEnd={() => setDrop(null)}
                  // The top half of a card drops before it, and the bottom half after it.
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    const box = e.currentTarget.getBoundingClientRect()
                    const before = e.clientY < box.top + box.height / 2 ? t.id : (cards[i + 1]?.id ?? null)
                    if (drop?.status !== status || drop.before !== before) setDrop({ status, before })
                  }}
                  onClick={() => onSelect(t.id)}
                >
                  <button className="card-title" onClick={(e) => { e.stopPropagation(); onSelect(t.id) }}>{t.title}</button>
                  {t.elementIds.length > 0 && (
                    <span className="chips">
                      {t.elementIds.map((id) => (
                        <button key={id} className="chip" aria-label={`Show ${elements[id].name}`} onClick={(e) => { e.stopPropagation(); onShowElement(id) }}>{elements[id].name}</button>
                      ))}
                    </span>
                  )}
                </div>
              </Fragment>
            ))}
            {drop?.status === status && drop.before === null && line}
          </section>
        )
      })}
    </div>
  )
}
