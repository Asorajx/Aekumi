import type { ActionId } from '../../shared/actions'
import { redo, undo, useHistoryState, useModel } from '../core/model'
import { useGrid, usePropertiesPanel, useSnap, useTheme } from '../core/viewSettings'
import { canExportDiagram, exportDiagram } from '../modeling/exportImage'
import { runViewCommand } from '../modeling/viewCommands'
import type { MenuSpec } from './MenuBar'


/* =========================
   Menus
   ========================= */

const mod = /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'

// Asks the main process to do something, such as open the file dialog.
const act = (id: ActionId) => () => { window.aekumi.action(id) }

// What File, Edit and View contain, for the project that is open.
export function useMenus(): MenuSpec[] {
  const model = useModel()
  const { canUndo, canRedo } = useHistoryState()
  const [grid, setGrid] = useGrid()
  const [snap, setSnap] = useSnap()
  const [theme, setTheme] = useTheme()
  const [panel, setPanel] = usePropertiesPanel()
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
        { label: 'Export model as JSON', onSelect: act('export'), disabled: !open },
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
        { label: 'Dark theme', onSelect: () => setTheme(theme === 'dark' ? 'light' : 'dark'), checked: theme === 'dark' },
        { label: 'Properties panel', onSelect: () => setPanel(!panel), checked: panel, disabled: !open },
        'separator',
        { label: 'Zoom in', shortcut: `${mod}=`, onSelect: () => runViewCommand('zoomIn'), disabled: !open },
        { label: 'Zoom out', shortcut: `${mod}-`, onSelect: () => runViewCommand('zoomOut'), disabled: !open },
        { label: 'Actual size', shortcut: `${mod}0`, onSelect: () => runViewCommand('actualSize'), disabled: !open },
        { label: 'Fit to window', shortcut: `${mod}1`, onSelect: () => runViewCommand('fit'), disabled: !open },
        { label: 'Zoom to selection', shortcut: `${mod}2`, onSelect: () => runViewCommand('zoomToSelection'), disabled: !open },
        'separator',
        { label: 'Full screen', shortcut: 'F11', onSelect: act('fullscreen') },
      ],
    },
  ]
}
