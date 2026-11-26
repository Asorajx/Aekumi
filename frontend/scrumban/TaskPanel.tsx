import { CloseIcon } from '../components/icons'
import { STATUSES } from '../../shared/schema'
import type { Status } from '../../shared/schema'
import { STATUS_LABELS } from './Board'
import { deleteTask, moveTask, updateTask, useModel } from '../core/model'


/* =========================
   Task panel
   ========================= */

export default function TaskPanel({ taskId }: { taskId: string | null }) {
  const { tasks, elements } = useModel()
  const task = taskId ? tasks[taskId] : null

  if (!task) return <aside className="properties" />

  const unlinked = Object.values(elements).filter((e) => !task.elementIds.includes(e.id))

  return (
    <aside className="properties">
      <label>
        Title
        <input value={task.title} onChange={(e) => updateTask(task.id, { title: e.target.value }, true)} />
      </label>
      <label>
        Description
        <textarea rows={4} value={task.description} onChange={(e) => updateTask(task.id, { description: e.target.value }, true)} />
      </label>
      <label>
        Status
        <select value={task.status} onChange={(e) => moveTask(task.id, e.target.value as Status)}>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
      </label>

      <div className="section-label">Elements</div>
      {task.elementIds.map((id) => (
        <div className="attribute-row link-row" key={id}>
          <span>{elements[id].name}</span>
          <button className="icon-button" aria-label={`Unlink ${elements[id].name}`} onClick={() => updateTask(task.id, { elementIds: task.elementIds.filter((e) => e !== id) })}><CloseIcon /></button>
        </div>
      ))}
      <select
        aria-label="Link element"
        value=""
        onChange={(e) => e.target.value && updateTask(task.id, { elementIds: [...task.elementIds, e.target.value] })}
      >
        <option value="">Link element…</option>
        {unlinked.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>

      <button className="button button-danger button-block" onClick={() => deleteTask(task.id)}>Delete task</button>
    </aside>
  )
}
