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

  return (
    <div className="board">
      {STATUSES.map((status) => (
        <section
          key={status}
          className="column"
          aria-label={STATUS_LABELS[status]}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => moveTask(e.dataTransfer.getData('text/plain'), status)}
        >
          <header>
            {STATUS_LABELS[status]}
            <button className="icon-button" onClick={() => onSelect(addTask(status))} aria-label={`Add task to ${STATUS_LABELS[status]}`}><PlusIcon /></button>
          </header>
          {Object.values(tasks)
            .filter((t) => t.status === status)
            .sort((a, b) => a.position - b.position)
            .map((t) => (
              // The card is a box, not a button, so the task and each of its elements are buttons of their own and none is inside another.
              <div
                key={t.id}
                className={`card${t.id === selectedId ? ' selected' : ''}`}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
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
            ))}
        </section>
      ))}
    </div>
  )
}
