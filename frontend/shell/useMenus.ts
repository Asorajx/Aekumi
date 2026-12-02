import type { ActionId } from '../../shared/actions'
import { redo, undo, useHistoryState, useModel } from '../core/model'
import { openSettings } from '../core/settingsPage'
import { isEmpty } from '../../shared/dock'
import { toggleSide, useLayout } from '../core/layout'
import { useGrid, useSnap } from '../core/viewSettings'
import { canExportDiagram, exportDiagram } from '../modeling/exportImage'
import { runViewCommand } from '../modeling/viewCommands'
import type { MenuSpec } from './MenuBar'
import { mod } from '../core/shortcuts'


/* =========================
   Menus
   ========================= */


// Asks the main process to do something, such as open the file dialog.
const act = (id: ActionId) => () => { window.aekumi.action(id) }

// What File, Edit and View contain, for the project that is open.
export function useMenus(): MenuSpec[] {
  const model = useModel()
  const { canUndo, canRedo } = useHistoryState()
  const [grid, setGrid] = useGrid()
  const [snap, setSnap] = useSnap()
  const layout = useLayout()
  const open = model.file !== null

  return [
    {
      label: 'File',
      items: [
        { label: 'New project', shortcut: `${mod}N`, onSelect: act('new') },
        { label: 'Open project', shortcut: `${mod}O`, onSelect: act('open') },
        { label: 'Save', shortcut: `${mod}S`, onSelect: act('save'), disabled: !model.untitled },
        { label: 'Save as', shortcut: `${mod}Shift+S`, onSelect: act('saveAs'), disabled: !open },
        { label: 'Close project', shortcut: `${mod}W`, onSelect: act('close'), disabled: !open },
        'separator',
        {
          label: 'Export diagram as',
          disabled: () => !open || !canExportDiagram(),
          items: [
            { label: 'PNG', onSelect: () => exportDiagram('png') },
            { label: 'JPEG', onSelect: () => exportDiagram('jpeg') },
            { label: 'SVG', onSelect: () => exportDiagram('svg') },
          ],
        },
        { label: 'Export as template', onSelect: act('export'), disabled: !open },
        'separator',
        { label: 'Exit', onSelect: act('quit') },
      ],
    },
    {
      label: 'Edit',
      items: [
        { label: 'Undo', shortcut: `${mod}Z`, onSelect: undo, disabled: !canUndo },
        { label: 'Redo', shortcut: `${mod}Y`, onSelect: redo, disabled: !canRedo },
      ],
    },
    {
      label: 'View',
      items: [
        { label: 'Grid', onSelect: () => setGrid(!grid), checked: grid, disabled: !open },
        { label: 'Snap to grid', onSelect: () => setSnap(!snap), checked: snap, disabled: !open },
        { label: 'Left panels', shortcut: `${mod}B`, onSelect: () => toggleSide('left'), checked: layout.sides.left.visible && !isEmpty(layout, 'left'), disabled: !open || isEmpty(layout, 'left') },
        { label: 'Right panels', shortcut: `${mod}J`, onSelect: () => toggleSide('right'), checked: layout.sides.right.visible && !isEmpty(layout, 'right'), disabled: !open || isEmpty(layout, 'right') },
        'separator',
        { label: 'Zoom in', shortcut: `${mod}=`, onSelect: () => runViewCommand('zoomIn'), disabled: !open },
        { label: 'Zoom out', shortcut: `${mod}-`, onSelect: () => runViewCommand('zoomOut'), disabled: !open },
        { label: 'Actual size', shortcut: `${mod}0`, onSelect: () => runViewCommand('actualSize'), disabled: !open },
        { label: 'Fit to window', shortcut: `${mod}1`, onSelect: () => runViewCommand('fit'), disabled: !open },
        { label: 'Zoom to selection', shortcut: `${mod}2`, onSelect: () => runViewCommand('zoomToSelection'), disabled: !open },
        'separator',
        { label: 'Full screen', shortcut: 'F11', onSelect: act('fullscreen') },
        'separator',
        { label: 'Settings', shortcut: `${mod},`, onSelect: openSettings },
      ],
    },
  ]
}
