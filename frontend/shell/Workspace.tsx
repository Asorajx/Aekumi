import { useState } from 'react'
import DiagramView from '../modeling/DiagramView'
import SequenceView from '../modeling/SequenceView'
import Board from '../scrumban/Board'
import TaskPanel from '../scrumban/TaskPanel'
import { addDiagram, useModel } from '../core/model'
import { useSidebarWidth } from '../core/viewSettings'
import Resizer from './Resizer'
import Sidebar from './Sidebar'


/* =========================
   Workspace
   ========================= */

type Props = {
  view: 'model' | 'board'
  onView: (view: 'model' | 'board') => void
  activeId: string // The open diagram, which the title bar shows the name of.
  onOpenId: (id: string) => void
}

export default function Workspace({ view, onView, activeId, onOpenId }: Props) {
  const { diagrams, tasks } = useModel()
  const [selected, setSelected] = useState<string | null>(null)
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null)
  const [selectedTask, setSelectedTask] = useState<string | null>(null)
  const [sidebarWidth, setSidebarWidth] = useSidebarWidth()

  // Choosing an element in the sidebar opens a diagram that has it, selects it and brings it into view.
  const showElement = (id: string, diagramId?: string) => {
    setSelected(id)
    setFocus({ id, n: Date.now() })
    onView('model')
    if (diagramId && diagrams[diagramId]) onOpenId(diagramId)
    else if (!diagrams[activeId]?.nodes.some((n) => n.elementId === id)) {
      const holder = Object.values(diagrams).find((d) => d.nodes.some((n) => n.elementId === id))
      if (holder) onOpenId(holder.id)
    }
  }

  const openTask = (id: string) => {
    setSelectedTask(id)
    onView('board')
  }

  return (
    <div className="workspace" style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties}>
      <Sidebar
        view={view}
        onView={onView}
        activeId={view === 'model' ? activeId : ''}
        selected={view === 'model' ? selected : null}
        onOpenDiagram={(id) => { onOpenId(id); onView('model') }}
        onSelect={showElement}
      />
      <Resizer width={sidebarWidth} onChange={setSidebarWidth} />
      <main className="main">
        {view === 'board'
          ? <Board selectedId={selectedTask} onSelect={setSelectedTask} />
          : activeId
            ? diagrams[activeId].type === 'sequence'
              ? <SequenceView key={activeId} diagramId={activeId} focus={focus} />
              : <DiagramView key={activeId} diagramId={activeId} focus={focus} onSelect={setSelected} onOpenTask={openTask} />
            : (
              <div className="empty">
                <p>No diagrams</p>
                <div className="empty-actions">
                  <button className="button" onClick={() => onOpenId(addDiagram('class'))}>Class diagram</button>
                  <button className="button" onClick={() => onOpenId(addDiagram('architecture'))}>Architecture diagram</button>
                  <button className="button" onClick={() => onOpenId(addDiagram('usecase'))}>Use case diagram</button>
                  <button className="button" onClick={() => onOpenId(addDiagram('sequence'))}>Sequence diagram</button>
                </div>
              </div>
            )}
      </main>
      {view === 'board' && selectedTask && tasks[selectedTask] && <TaskPanel taskId={selectedTask} />}
    </div>
  )
}
