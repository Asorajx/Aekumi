import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { MIN_CANVAS, fit, setVisible, sideOf } from '../../shared/dock'
import { DIAGRAM_VIEWS } from '../modeling/diagramViews'
import Board from '../scrumban/Board'
import TaskPanel from '../scrumban/TaskPanel'
import { SidebarIcon } from '../components/icons'
import { mod } from '../core/shortcuts'
import { DIAGRAM_KINDS } from '../../shared/diagramKinds'
import { DIAGRAM_TYPES } from '../../shared/schema'
import { addDiagram, useModel } from '../core/model'
import { setTemplateOpen, toggleSide, useLayout, useTemplateOpen, useWindowWidth } from '../core/layout'
import { PANEL, SIDEBAR, usePanelWidth, useSidebarOpen, useSidebarWidth } from '../core/viewSettings'
import PropertiesPanel from '../modeling/PropertiesPanel'
import TemplatePanel from '../modeling/TemplatePanel'
import { ToolbarSlot } from '../modeling/Toolbar'
import Dock, { Attach, DockDrag, TemplateDock } from './Dock'
import { hosts } from './dockHosts'
import Palette, { PaletteViews } from './Palette'
import Resizer from './Resizer'
import Sidebar, { AddDiagram } from './Sidebar'
import StatusBar from './StatusBar'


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
  const [sidebarOpen, setSidebarOpen] = useSidebarOpen('board')
  const [templateWidth, setTemplateWidth] = usePanelWidth('template')
  const layout = useLayout()
  const template = useTemplateOpen()
  const windowWidth = useWindowWidth()
  const [toolbar, setToolbar] = useState<HTMLElement | null>(null)

  // Without a diagram there is no toolbar to show the panels again, so the side that has the diagrams stays. The widths are for this window only:
  // the layout that is saved is not changed.
  const model = view === 'model'
  const shownLayout = model && !activeId ? setVisible(layout, sideOf(layout, 'diagrams'), true) : layout
  const widths = fit(shownLayout, windowWidth)
  const open = template && !!activeId
  const right = open ? Math.max(0, Math.min(templateWidth, windowWidth - MIN_CANVAS - widths.left)) : widths.right
  const shown = { left: widths.left > 0, right: !open && widths.right > 0 }
  const actions = { diagrams: <AddDiagram onOpenDiagram={(id) => { onOpenId(id); onView('model') }} />, palette: <PaletteViews /> }

  // Ctrl+B shows and hides the left panels, and Ctrl+J the right ones. In the board Ctrl+B does the same for its sidebar. Typing in a field is left alone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')) return
      if (e.key === 'b') model ? toggleSide('left') : setSidebarOpen(!sidebarOpen)
      else if (e.key === 'j' && model) toggleSide('right')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // A template cannot be open without a diagram, and it stays closed when the next one is opened.
  useEffect(() => { if (!activeId || !model) setTemplateOpen(false) }, [activeId, model])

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
      {model && activeId && <div className="toolbar-slot" ref={setToolbar} />}
      <div className="workspace-row" data-left={model && widths.left > 0 ? '' : undefined} data-right={model && (open || widths.right > 0) ? '' : undefined}>
      {model && widths.left > 0 && <Dock side="left" layout={layout} width={widths.left} shown={shown} actions={actions} />}
      {!model && sidebarOpen && (
        <>
          <Attach host={hosts.diagrams} style={{ display: 'contents' }} />
          <Resizer width={sidebarWidth} onChange={setSidebarWidth} min={SIDEBAR.min} max={SIDEBAR.max} initial={SIDEBAR.default} label="Resize sidebar" />
        </>
      )}
      {createPortal(
        <Sidebar
          docked={model}
          activeId={model ? activeId : ''}
          selected={model ? selected : null}
          onOpenDiagram={(id) => { onOpenId(id); onView('model') }}
          onSelect={showElement}
          onOpenTask={openTask}
        />,
        hosts.diagrams,
      )}
      {model && createPortal(<Palette />, hosts.palette)}
      <main className="main">
        {view === 'board'
          ? (
              <>
                <div className="board-bar">
                  <button className="icon-button" aria-label="Sidebar" data-shortcut={`${mod}B`} aria-pressed={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)}><SidebarIcon /></button>
                </div>
                <Board selectedId={selectedTask} onSelect={setSelectedTask} onShowElement={(id) => showElement(id)} />
              </>
            )
          : activeId
            ? (() => {
                const { View } = DIAGRAM_VIEWS[diagrams[activeId].type]
                return (
                  <ToolbarSlot.Provider value={toolbar}>
                    <div className="canvas-row">
                      <View key={activeId} diagramId={activeId} focus={focus} onSelect={setSelected} onOpenTask={openTask} onOpenDiagram={onOpenId} onShowElement={showElement} />
                    </div>
                  </ToolbarSlot.Provider>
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
      {model && activeId && <PropertiesPanel diagramId={activeId} onShowElement={showElement} onOpenTask={openTask} />}
      {model && activeId && <TemplatePanel diagramId={activeId} open={open} />}
      {model && open && <TemplateDock width={right} onChange={setTemplateWidth} onClose={() => setTemplateOpen(false)} min={PANEL.template.min} max={PANEL.template.max} initial={PANEL.template.default} />}
      {model && !open && widths.right > 0 && <Dock side="right" layout={layout} width={widths.right} shown={shown} actions={actions} />}
      {model && <DockDrag shown={shown} />}
      {view === 'board' && selectedTask && tasks[selectedTask] && <TaskPanel taskId={selectedTask} onShowElement={(id) => showElement(id)} />}
      </div>
      {model && activeId && <StatusBar diagramId={activeId} />}
    </div>
  )
}
