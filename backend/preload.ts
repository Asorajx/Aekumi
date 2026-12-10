import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { ActionId } from '../shared/actions'
import type { DialogRequest } from '../shared/dialog'
import type { Op, Snapshot } from '../shared/schema'
import type { UpdateState } from '../shared/updates'

contextBridge.exposeInMainWorld('aekumi', {
  create: () => ipcRenderer.invoke('project:create'),
  open: () => ipcRenderer.invoke('project:open'),
  save: () => ipcRenderer.invoke('project:save'),
  openFile: (file: string) => ipcRenderer.invoke('project:openFile', file),
  // Where a file that was dropped on the window is on disk.
  pathOf: (file: File) => webUtils.getPathForFile(file),
  recent: () => ipcRenderer.invoke('recent:list'),
  revealRecent: (file: string) => ipcRenderer.invoke('recent:reveal', file),
  forgetRecent: (file: string) => ipcRenderer.invoke('recent:forget', file),
  recovered: () => ipcRenderer.invoke('recovery:list'),
  restore: (file: string) => ipcRenderer.invoke('recovery:restore', file),
  discard: (file: string) => ipcRenderer.invoke('recovery:discard', file),
  action: (id: ActionId) => ipcRenderer.invoke('app:action', id),
  titlebar: (color: string, symbolColor: string) => ipcRenderer.invoke('app:titlebar', color, symbolColor),
  link: (url: string) => ipcRenderer.invoke('app:link', url),
  initial: () => ipcRenderer.invoke('project:initial'),
  write: (ops: Op[]) => ipcRenderer.invoke('project:write', ops),
  // Says whether changes are being held back because the file could not be written.
  held: (held: boolean) => ipcRenderer.invoke('project:held', held),
  // Asks where to save an exported picture of a diagram, and saves it there. It says whether it was saved.
  saveExport: (name: string, extension: 'png' | 'jpg' | 'svg', data: Uint8Array) => ipcRenderer.invoke('export:save', name, extension, data),
  onEdit: (callback: (action: 'undo' | 'redo') => void) => {
    const listener = (_: unknown, action: 'undo' | 'redo') => callback(action)
    ipcRenderer.on('edit', listener)
    return () => ipcRenderer.removeListener('edit', listener)
  },
  // Questions from the main process, such as "Save changes?". Answer with the position of the button.
  onDialog: (callback: (request: DialogRequest) => void) => {
    const listener = (_: unknown, request: DialogRequest) => callback(request)
    ipcRenderer.on('dialog:ask', listener)
    return () => ipcRenderer.removeListener('dialog:ask', listener)
  },
  answerDialog: (id: number, index: number) => ipcRenderer.invoke('dialog:answer', id, index),
  // Automatic updates: where the check stands, a check by hand, and Restart to install.
  updateState: () => ipcRenderer.invoke('updates:state'),
  checkForUpdates: () => ipcRenderer.invoke('updates:check'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  onUpdateState: (callback: (state: UpdateState) => void) => {
    const listener = (_: unknown, state: UpdateState) => callback(state)
    ipcRenderer.on('updates:state', listener)
    return () => ipcRenderer.removeListener('updates:state', listener)
  },
  // Called when an untitled project has been saved to a file.
  onSaved: (callback: (file: string) => void) => {
    const listener = (_: unknown, file: string) => callback(file)
    ipcRenderer.on('project:saved', listener)
    return () => ipcRenderer.removeListener('project:saved', listener)
  },
  // Returns a function that stops listening.
  onLoaded: (callback: (snapshot: Snapshot | null) => void) => {
    const listener = (_: unknown, snapshot: Snapshot | null) => callback(snapshot)
    ipcRenderer.on('project:loaded', listener)
    return () => ipcRenderer.removeListener('project:loaded', listener)
  },
})
