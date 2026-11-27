import type { Element, Snapshot } from '../../shared/schema'


/* =========================
   Sample project
   ========================= */

const cls = (id: string, name: string, attributes: [string, string][]): Element => ({
  id, type: 'class', name, description: '', parentId: null,
  properties: { attributes: attributes.map(([n, t], i) => ({ id: `${id}-a${i}`, name: n, type: t })), operations: [] },
})

const block = (id: string, type: 'container' | 'datastore', name: string, technology: string): Element => ({
  id, type, name, description: '', parentId: null, properties: { technology },
})

const useCase = (id: string, type: 'actor' | 'use_case' | 'system_boundary', name: string): Element => ({
  id, type, name, description: '', parentId: null, properties: {},
})

// The use cases of the Thryft sample, in the places they are drawn.
const THRYFT: [string, string][] = [
  ['filter', 'Filter by Condition Grade'],
  ['restock', 'Set Restock Alert'],
  ['track', 'Track Trade in'],
  ['book', 'Book Trade in Pick-up'],
  ['join', 'Join Thryft Club'],
  ['pay', 'Pay with Thryft Credits'],
  ['payment', 'Make Payment'],
  ['reject', 'Reject Trade in Item'],
  ['grade', 'Grade Trade-in Items'],
  ['charity', 'Add Charity Collection'],
  ['slots', 'Open Pick up Slots'],
]
const THRYFT_SPOTS = [[340, 60], [340, 130], [340, 200], [340, 270], [340, 340], [600, 200], [560, 300], [340, 450], [600, 450], [340, 530], [340, 600]]

const sample: Snapshot = {
  file: 'Sample.aekumi',
  untitled: false,
  elements: [
    cls('customer', 'Customer', [['id', 'string'], ['email', 'string']]),
    cls('order', 'Order', [['id', 'string'], ['total', 'number'], ['placedAt', 'Date']]),
    cls('line', 'OrderLine', [['quantity', 'number']]),
    block('web', 'container', 'Web App', 'React'),
    block('api', 'container', 'API', 'Node.js'),
    block('db', 'datastore', 'Database', 'PostgreSQL'),
    useCase('platform', 'system_boundary', 'Thryft Platform'),
    useCase('customer-actor', 'actor', 'Customer'),
    useCase('admin-actor', 'actor', 'Admin'),
    useCase('staff', 'actor', 'Grading Staff'),
    ...THRYFT.map(([id, name]) => useCase(id, 'use_case', name)),
  ],
  relationships: [
    { id: 'r1', type: 'association', from: 'customer', to: 'order' },
    { id: 'r2', type: 'association', from: 'order', to: 'line' },
    { id: 'r3', type: 'uses', from: 'web', to: 'api' },
    { id: 'r4', type: 'uses', from: 'api', to: 'db' },
    ...['filter', 'restock', 'track', 'book', 'join'].map((id) => ({ id: `c-${id}`, type: 'association' as const, from: 'customer-actor', to: id, endEnd: 'none' as const })),
    { id: 's-grade', type: 'association', from: 'staff', to: 'grade', endEnd: 'none' },
    { id: 'a-charity', type: 'association', from: 'admin-actor', to: 'charity', endEnd: 'none' },
    { id: 'a-slots', type: 'association', from: 'admin-actor', to: 'slots', endEnd: 'none' },
    { id: 'i-book', type: 'include', from: 'book', to: 'payment' },
    { id: 'i-join', type: 'include', from: 'join', to: 'payment' },
    { id: 'e-pay', type: 'extend', from: 'pay', to: 'payment' },
    { id: 'e-reject', type: 'extend', from: 'reject', to: 'grade' },
  ],
  diagrams: [
    {
      id: 'd1', type: 'class', name: 'Orders',
      nodes: [{ elementId: 'customer', x: 40, y: 60 }, { elementId: 'order', x: 300, y: 60 }, { elementId: 'line', x: 560, y: 60 }],
    },
    {
      id: 'd2', type: 'architecture', name: 'Architecture',
      nodes: [{ elementId: 'web', x: 40, y: 80 }, { elementId: 'api', x: 300, y: 80 }, { elementId: 'db', x: 560, y: 80 }],
    },
    {
      id: 'd3', type: 'usecase', name: 'Thryft use cases',
      nodes: [
        { elementId: 'platform', x: 300, y: 20, width: 620, height: 660 },
        { elementId: 'customer-actor', x: 60, y: 200 },
        { elementId: 'admin-actor', x: 60, y: 560 },
        { elementId: 'staff', x: 960, y: 450 },
        ...THRYFT.map(([id], i) => ({ elementId: id, x: THRYFT_SPOTS[i][0], y: THRYFT_SPOTS[i][1] })),
      ],
    },
  ],
  tasks: [
    { id: 't1', title: 'Design the checkout flow', description: '', status: 'backlog', position: 1, elementIds: ['order'] },
    { id: 't2', title: 'Add order history', description: '', status: 'ready', position: 2, elementIds: ['customer'] },
    { id: 't3', title: 'Set up the API', description: '', status: 'in_progress', position: 3, elementIds: ['api'] },
  ],
}

const blank: Snapshot = {
  file: 'Untitled',
  untitled: true,
  elements: [],
  relationships: [],
  diagrams: [{ id: 'd1', type: 'class', name: 'Diagram 1', nodes: [] }],
  tasks: [],
}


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
  onDialog: () => () => {},
  answerDialog: async () => {},
  initial: async () => null,
  write: async () => {},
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
