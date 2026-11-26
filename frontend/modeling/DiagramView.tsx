import { useEffect, useRef, useState } from 'react'
import {
  ConnectionLineType, ConnectionMode, ReactFlow, ReactFlowProvider, useEdgesState, useNodesState, useReactFlow, useViewport,
} from '@xyflow/react'
import type { Connection, Edge, FinalConnectionState, Node } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { allowedRelationshipTypes, canPlaceInDiagram } from '../../shared/relationshipRules'
import { ARCH_TYPES } from '../../shared/schema'
import ContextMenu from '../components/ContextMenu'
import type { ContextItem } from '../components/ContextMenu'
import {
  addClass, addElement, addRelationship, deleteElement, deleteRelationship, getModel, moveNodes, pasteElements, placeElement, redo, removeFromDiagram, undo,
  useHistoryState, useModel,
} from '../core/model'
import { PlusIcon, RedoIcon, UndoIcon } from '../components/icons'
import { describeUsage } from '../core/usage'
import { useGrid, useSnap } from '../core/viewSettings'
import { nearestOnEdge } from './anchors'
import AnchoredEdge, { rectOf } from './AnchoredEdge'
import { ArchNode, ClassNode, TYPE_LABELS } from './nodes'
import { clipboard } from './clipboard'
import { GRID, gridStep, pageBounds } from './page'
import './modeling.css'

const nodeTypes = { class: ClassNode, arch: ArchNode }
const edgeTypes = { anchored: AnchoredEdge }


/* =========================
   Sheet
   ========================= */

// The white page the diagram sits on, drawn under the nodes and moving with the view. The grid is
// inside the page only.
function Sheet({ page, grid }: { page: { x: number; y: number; width: number; height: number }; grid: boolean }) {
  const { x: tx, y: ty, zoom } = useViewport()
  const step = gridStep(zoom)
  const offset = (v: number) => ((((-v) % step) + step) % step) * zoom
  return (
    <div
      className="page"
      style={{ left: tx + page.x * zoom, top: ty + page.y * zoom, width: page.width * zoom, height: page.height * zoom }}
    >
      {grid && (
        <div
          className="page-grid"
          style={{ backgroundSize: `${step * zoom}px ${step * zoom}px`, backgroundPosition: `${offset(page.x)}px ${offset(page.y)}px` }}
        />
      )}
    </div>
  )
}


/* =========================
   Diagram
   ========================= */

type Props = {
  diagramId: string
  focus: { id: string; n: number } | null // Asks the diagram to select an element and bring it into view.
  onSelect: (elementId: string | null) => void
  onOpenTask: (taskId: string) => void
}

function Diagram({ diagramId, focus, onSelect, onOpenTask }: Props) {
  const { diagrams, elements, relationships, tasks } = useModel()
  const diagram = diagrams[diagramId]
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([])
  // The view fits the content when a diagram opens, but an empty diagram stays put when its first element is added.
  const [startedWithNodes] = useState(diagram.nodes.length > 0)
  const [edges, setEdges] = useEdgesState<Edge>([])
  const { fitView, getInternalNode, screenToFlowPosition } = useReactFlow()

  // Whether Ctrl is held, kept in a ref so pressing it does not re-render the diagram.
  // While it is held, lines ignore the anchors.
  const ctrlRef = useRef(false)
  useEffect(() => {
    const track = (e: KeyboardEvent) => e.key === 'Control' && (ctrlRef.current = e.type === 'keydown')
    const release = () => (ctrlRef.current = false)
    window.addEventListener('keydown', track)
    window.addEventListener('keyup', track)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', track)
      window.removeEventListener('keyup', track)
      window.removeEventListener('blur', release)
    }
  }, [])
  const [connecting, setConnecting] = useState(false)

  const { canUndo, canRedo } = useHistoryState()
  const [grid] = useGrid()
  const [snap] = useSnap()
  const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null)
  const [addMenu, setAddMenu] = useState<{ x: number; y: number } | null>(null)
  const [paneMenu, setPaneMenu] = useState<{ x: number; y: number; at: { x: number; y: number } } | null>(null)
  const [renameId, setRenameId] = useState<string | null>(null)

  // An element that was just added or chosen is selected once its node exists.
  const pendingSelect = useRef<string | null>(null)
  // Pasted elements are all selected once their nodes exist.
  const pastedSelect = useRef<Set<string>>(new Set())

  // Rebuild from the model, keeping React Flow's measured sizes.
  useEffect(() => {
    // Read now, because the update below may run after these are cleared.
    const pasted = pastedSelect.current
    const pending = pendingSelect.current
    setNodes((prev) =>
      diagram.nodes.map((n) => {
        const old = prev.find((p) => p.id === n.elementId)
        return {
          ...old,
          id: n.elementId,
          type: getModel().elements[n.elementId]?.type === 'class' ? 'class' : 'arch',
          position: { x: n.x, y: n.y },
          data: { elementId: n.elementId, renaming: renameId === n.elementId, onEditDone: () => setRenameId(null) },
          selected: pasted.size ? pasted.has(n.elementId) : pending ? n.elementId === pending : old?.selected,
        }
      }),
    )
    if (diagram.nodes.some((n) => n.elementId === pendingSelect.current)) pendingSelect.current = null
    if ([...pastedSelect.current].some((id) => diagram.nodes.some((n) => n.elementId === id))) pastedSelect.current = new Set()
  }, [diagram.nodes, renameId, setNodes])

  // A rename for an element that is gone, for example after Undo, must not reopen if it comes back.
  useEffect(() => {
    if (renameId && !diagram.nodes.some((n) => n.elementId === renameId)) setRenameId(null)
  }, [diagram.nodes, renameId])

  // The sidebar asked for an element: select it and bring it into view.
  useEffect(() => {
    if (!focus || !diagram.nodes.some((n) => n.elementId === focus.id)) return
    pendingSelect.current = focus.id
    setNodes((prev) => prev.map((n) => ({ ...n, selected: n.id === focus.id })))
    const timer = setTimeout(() => fitView({ nodes: [{ id: focus.id }], maxZoom: 1, duration: 250 }), 50)
    return () => clearTimeout(timer)
    // Only a new request should do this, not every change to the diagram.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus])

  // An edge shows only when both ends are in this diagram.
  useEffect(() => {
    const ids = new Set(diagram.nodes.map((n) => n.elementId))
    setEdges(
      Object.values(relationships)
        .filter((r) => ids.has(r.from) && ids.has(r.to))
        .map((r) => ({
          id: r.id,
          source: r.from,
          target: r.to,
          type: 'anchored',
          data: { fromAnchor: r.fromAnchor ?? null, toAnchor: r.toAnchor ?? null },
          markerEnd: { type: 'arrowclosed' as const, color: 'var(--text-faint)' },
        })),
    )
  }, [diagram.nodes, relationships, setEdges])

  // The page grows when a node is dropped past its edge, not while it is being dragged.
  const page = pageBounds(
    diagram.nodes.map((n) => {
      const size = nodes.find((p) => p.id === n.elementId)?.measured
      return { x: n.x, y: n.y, width: size?.width ?? 0, height: size?.height ?? 0 }
    }),
  )

  const hidden = Object.values(elements).filter(
    (e) => canPlaceInDiagram(diagram.type, e.type) && !diagram.nodes.some((n) => n.elementId === e.id),
  )

  // Copies the selected elements, and pastes new copies of them.
  const selectedIds = () => nodes.filter((n) => n.selected).map((n) => n.id)
  const copySelected = () => {
    const ids = selectedIds()
    if (ids.length === 0) return false
    Object.assign(clipboard, { diagramId, ids, pastes: 0 })
    return true
  }
  const pasteCopied = (at?: { x: number; y: number }) => {
    if (clipboard.ids.length === 0) return
    clipboard.pastes += 1
    const added = pasteElements(clipboard.diagramId, clipboard.ids, diagramId, clipboard.pastes * GRID, at)
    pastedSelect.current = new Set(added)
    if (added.length === 1) onSelect(added[0])
  }

  // F2 renames the selected element, and Ctrl+C and Ctrl+V copy and paste.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'c' || e.key === 'v')) {
        if (e.key === 'c' ? copySelected() : clipboard.ids.length > 0) {
          e.preventDefault()
          if (e.key === 'v') pasteCopied()
        }
        return
      }
      if (e.key !== 'F2') return
      const chosen = nodes.filter((n) => n.selected)
      if (chosen.length !== 1) return
      e.preventDefault()
      setRenameId(chosen[0].id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nodes])

  // A new element is selected and ready for its name to be typed.
  const justAdded = (id: string) => {
    pendingSelect.current = id
    setRenameId(id)
    onSelect(id)
  }

  // A group that was dragged together is saved as one step.
  const saveMoves = (dragged: Node[]) => moveNodes(diagramId, dragged.map((n) => ({ elementId: n.id, x: n.position.x, y: n.position.y })))

  // A line dropped on an anchor snaps there. It then meets the side that faces the other node.
  const onConnect = (c: Connection) => addRelationship(c.source, c.target)

  // With Ctrl held the anchors are ignored: the line ends exactly where it was dropped on the node's edge.
  const dropFree = (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
    setConnecting(false)
    if (!ctrlRef.current || !state.fromNode || !('clientX' in event)) return
    const under = document.elementsFromPoint(event.clientX, event.clientY).find((el) => el.classList.contains('react-flow__node'))
    const toId = under?.getAttribute('data-id')
    const toNode = toId ? getInternalNode(toId) : undefined
    const rect = toNode && rectOf(toNode)
    if (!toId || !rect || toId === state.fromNode.id) return
    addRelationship(state.fromNode.id, toId, { toAnchor: nearestOnEdge(rect, screenToFlowPosition({ x: event.clientX, y: event.clientY })) })
  }

  // Only connections the rules allow can be drawn, and none snap to an anchor while Ctrl is held.
  const isValidConnection = (c: Connection | Edge) =>
    !ctrlRef.current && c.source !== c.target && allowedRelationshipTypes(elements[c.source].type, elements[c.target].type).length > 0

  // What can be added: new elements, then the ones that exist but are not on this diagram. With a point they
  // go there, snapped to the grid when snapping is on, and without one they step down from the others.
  const snapped = (at?: { x: number; y: number }) =>
    at && snap ? { x: Math.round(at.x / (GRID / 2)) * (GRID / 2), y: Math.round(at.y / (GRID / 2)) * (GRID / 2) } : at
  const addItems = (at?: { x: number; y: number }): ContextItem[] => {
    const place = snapped(at)
    const create: ContextItem[] =
      diagram.type === 'class'
        ? [{ label: 'Add class', onSelect: () => justAdded(addClass(diagramId, place)) }]
        : ARCH_TYPES.map((t) => ({ label: `Add ${TYPE_LABELS[t].toLowerCase()}`, onSelect: () => justAdded(addElement(diagramId, t, place)) }))
    const existing: ContextItem[] = hidden.map((e) => ({
      label: `Add ${e.name}`,
      detail: 'Existing',
      onSelect: () => {
        pendingSelect.current = e.id
        placeElement(diagramId, e.id, place)
        onSelect(e.id)
      },
    }))
    return existing.length ? [...create, 'separator', ...existing] : create
  }

  // The canvas menu also pastes at the click point when something was copied.
  const paneItems = (at: { x: number; y: number }): ContextItem[] => [
    ...addItems(at),
    ...(clipboard.ids.length ? (['separator', { label: 'Paste', shortcut: 'Ctrl+V', onSelect: () => pasteCopied(snapped(at)) }] as ContextItem[]) : []),
  ]

  const menuItems = (id: string): ContextItem[] => {
    const linked = Object.values(tasks).filter((t) => t.elementIds.includes(id))
    return [
      { label: 'Rename', onSelect: () => setRenameId(id) },
      { label: 'Copy', shortcut: 'Ctrl+C', onSelect: () => Object.assign(clipboard, { diagramId, ids: selectedIds().includes(id) ? selectedIds() : [id], pastes: 0 }) },
      { label: 'Remove from diagram', shortcut: 'Delete', onSelect: () => removeFromDiagram(diagramId, id) },
      { label: 'Delete from model', danger: true, detail: describeUsage({ diagrams, tasks, relationships }, id), onSelect: () => deleteElement(id) },
      ...(linked.length ? (['separator', ...linked.map((t): ContextItem => ({ label: t.title, detail: 'Open task', onSelect: () => onOpenTask(t.id) }))] as ContextItem[]) : []),
    ]
  }

  return (
    <section className="diagram">
      <header className="toolbar">
        <button
          className="button button-add"
          aria-haspopup="menu"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            setAddMenu({ x: box.left, y: box.bottom + 4 })
          }}
        >
          <PlusIcon />
          Add
        </button>
        <button className="icon-button" aria-label="Undo" disabled={!canUndo} onClick={undo}><UndoIcon /></button>
        <button className="icon-button" aria-label="Redo" disabled={!canRedo} onClick={redo}><RedoIcon /></button>
      </header>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        className={connecting ? 'connecting' : undefined}
        onNodesChange={onNodesChange}
        onNodeDragStop={(_, __, dragged) => saveMoves(dragged)}
        onSelectionDragStop={(_, dragged) => saveMoves(dragged)}
        onNodeClick={(_, n) => onSelect(n.id)}
        onPaneClick={() => onSelect(null)}
        onPaneContextMenu={(e) => {
          e.preventDefault()
          const event = e as React.MouseEvent
          setPaneMenu({ x: event.clientX, y: event.clientY, at: screenToFlowPosition({ x: event.clientX, y: event.clientY }) })
        }}
        onNodeContextMenu={(e, n) => {
          e.preventDefault()
          setMenu({ x: e.clientX, y: e.clientY, id: n.id })
        }}
        deleteKeyCode={['Backspace', 'Delete']}
        onNodesDelete={(ns) => ns.forEach((n) => removeFromDiagram(diagramId, n.id))}
        onEdgesDelete={(es) => es.forEach((e) => deleteRelationship(e.id))}
        onConnect={onConnect}
        onConnectStart={() => setConnecting(true)}
        onConnectEnd={dropFree}
        connectionMode={ConnectionMode.Loose}
        connectionRadius={28}
        connectionLineType={ConnectionLineType.SmoothStep}
        isValidConnection={isValidConnection}
        selectionOnDrag
        panOnDrag={[1, 2]}
        panActivationKeyCode="Control"
        multiSelectionKeyCode="Shift"
        zoomOnDoubleClick={false}
        snapToGrid={snap}
        snapGrid={[GRID / 2, GRID / 2]}
        minZoom={0.2}
        fitView={startedWithNodes}
        fitViewOptions={{ maxZoom: 1, padding: 0.4 }}
      >
        <Sheet page={page} grid={grid} />
      </ReactFlow>
      {addMenu && <ContextMenu x={addMenu.x} y={addMenu.y} items={addItems()} onClose={() => setAddMenu(null)} />}
      {paneMenu && <ContextMenu x={paneMenu.x} y={paneMenu.y} items={paneItems(paneMenu.at)} onClose={() => setPaneMenu(null)} />}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menuItems(menu.id)} onClose={() => setMenu(null)} />}
    </section>
  )
}

// The hooks that read the canvas need a provider around the diagram.
export default function DiagramView(props: Props) {
  return (
    <ReactFlowProvider>
      <Diagram {...props} />
    </ReactFlowProvider>
  )
}
