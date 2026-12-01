import { useState } from 'react'
import { DIAGRAM_VIEWS } from '../modeling/diagramViews'
import Board from '../scrumban/Board'
import TaskPanel from '../scrumban/TaskPanel'
import { DIAGRAM_KINDS } from '../../shared/diagramKinds'
import { DIAGRAM_TYPES } from '../../shared/schema'
import { addDiagram, useModel } from '../core/model'
import { SIDEBAR, usePropertiesPanel, useSidebarWidth } from '../core/viewSettings'
import PropertiesPanel from '../modeling/PropertiesPanel'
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
  const [panel] = usePropertiesPanel()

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
        onOpenTask={openTask}
      />
      <Resizer width={sidebarWidth} onChange={setSidebarWidth} min={SIDEBAR.min} max={SIDEBAR.max} initial={SIDEBAR.default} label="Resize sidebar" />
      <main className="main">
        {view === 'board'
          ? <Board selectedId={selectedTask} onSelect={setSelectedTask} />
          : activeId
            ? (() => {
                const { View } = DIAGRAM_VIEWS[diagrams[activeId].type]
                return (
                  <div className="canvas-row">
                    <View key={activeId} diagramId={activeId} focus={focus} onSelect={setSelected} onOpenTask={openTask} onOpenDiagram={onOpenId} onShowElement={showElement} />
                    {panel && <PropertiesPanel diagramId={activeId} onShowElement={showElement} onOpenTask={openTask} />}
                  </div>
                )
              })()
            : (
              <div className="empty">
                <p>No diagrams</p>
                <div className="empty-actions">
                  {DIAGRAM_TYPES.map((type) => (
                    <button key={type} className="button" onClick={() => onOpenId(addDiagram(type))}>{DIAGRAM_KINDS[type].label}</button>
                  ))}
                </div>
              </div>
            )}
      </main>
      {view === 'board' && selectedTask && tasks[selectedTask] && <TaskPanel taskId={selectedTask} />}
    </div>
  )
}
