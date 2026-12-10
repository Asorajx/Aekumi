import type { Snapshot } from '../../shared/schema'


/* =========================
   Sample project
   ========================= */

const blank: Snapshot = {
  file: 'Untitled',
  untitled: true,
  elements: [],
  relationships: [],
  diagrams: [{ id: 'd1', type: 'class', name: 'Diagram 1', nodes: [] }],
  tasks: [],
}

// The preview opens a larger sample project when one is provided, and a project with one empty diagram when it is not.
const found = import.meta.glob<{ default: Snapshot }>('../../local/previewSample.ts', { eager: true })
const sample: Snapshot = Object.values(found)[0]?.default ?? { ...blank, file: 'Sample.aekumi' }


/* =========================
   Stand-in for Electron
   ========================= */

// Lets the UI run in a normal browser tab. Nothing is saved: everything stays in memory.
const loaded = new Set<(s: Snapshot | null) => void>()
const saved = new Set<(file: string) => void>()
const edits = new Set<(action: 'undo' | 'redo') => void>()

const subscribe = <T>(set: Set<T>) => (callback: T) => {
  set.add(callback)
  return () => { set.delete(callback) }
}

// There is no window frame in a browser tab, so the title strip is hidden there.
document.documentElement.dataset.shell = 'web'

window.aekumi = {
  create: async () => loaded.forEach((cb) => cb(structuredClone(blank))),
  open: async () => loaded.forEach((cb) => cb(structuredClone(sample))),
  openFile: async () => loaded.forEach((cb) => cb(structuredClone(sample))),
  recent: async () => [
    { file: 'C:\Projects\Orders.aekumi', name: 'Orders', folder: 'C:\Projects' },
    { file: 'C:\Projects\Website.aekumi', name: 'Website', folder: 'C:\Projects' },
  ],
  recovered: async () => [],
  restore: async () => {},
  discard: async () => true,
  save: async () => {
    saved.forEach((cb) => cb('Preview.aekumi'))
    return true
  },
  action: async (id) => {
    if (id === 'new') loaded.forEach((cb) => cb(structuredClone(blank)))
    else if (id === 'open') loaded.forEach((cb) => cb(structuredClone(sample)))
    else if (id === 'save' || id === 'saveAs') saved.forEach((cb) => cb('Preview.aekumi'))
    else if (id === 'close') loaded.forEach((cb) => cb(null))
    else if (id === 'fullscreen') await document.documentElement.requestFullscreen()
  },
  titlebar: async () => {},
  link: async (url) => { window.open(url, '_blank', 'noopener') },
  onDialog: () => () => {},
  answerDialog: async () => {},
  updateState: async () => ({ status: 'unsupported' }),
  checkForUpdates: async () => {},
  installUpdate: async () => {},
  onUpdateState: () => () => {},
  saveExport: async () => false,
  initial: async () => null,
  write: async () => {},
  held: async () => {},
  onLoaded: subscribe(loaded),
  onSaved: subscribe(saved),
  onEdit: subscribe(edits),
}

// Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z, which Electron's menu handles in the real app.
window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return
  const key = e.key.toLowerCase()
  if (key === 'z' || key === 'y') {
    e.preventDefault()
    const action = key === 'y' || e.shiftKey ? 'redo' : 'undo'
    edits.forEach((cb) => cb(action))
  }
})
