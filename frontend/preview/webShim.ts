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

// The classes and messages of the sequence diagram in the lab test sample: grading the items in a trade in.
const op = (id: string, name: string, params: string, type = '') => ({ id, name, params, type, visibility: 'public' as const })
const bce = (id: string, name: string, stereotype: 'boundary' | 'control' | undefined, operations: ReturnType<typeof op>[]): Element => ({
  id, type: 'class', name, description: '', parentId: null, properties: { attributes: [], operations, stereotype },
})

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
    bce('g-page', 'GradeTradeInPage', 'boundary', [
      op('p1', 'openTradeIn', 'tradeInId: String'), op('p2', 'displayTradeIn', 'tradeIn: TradeIn'), op('p3', 'gradeItem', 'barcode: String, grade: String'),
      op('p4', 'displayItemValue', 'value: double'), op('p5', 'finishGrading', ''), op('p6', 'displayCompleted', 'total: double'),
    ]),
    bce('g-ctrl', 'GradeTradeInController', 'control', [
      op('c1', 'openTradeIn', 'tradeInId: String', 'TradeIn'), op('c2', 'gradeItem', 'barcode: String, grade: String', 'double'), op('c3', 'finishGrading', '', 'double'),
    ]),
    bce('g-title', 'Title', undefined, [op('t1', 'getTradeInValue', 'barcode: String, grade: String', 'double')]),
    bce('g-item', 'TradeInItem', undefined, [op('i1', 'create', 'tradeInId: String, barcode: String, grade: String, value: double', 'void')]),
    bce('g-trade', 'TradeIn', undefined, [op('r1', 'findById', 'tradeInId: String', 'TradeIn'), op('r2', 'complete', '', 'double')]),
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
    ...['filter', 'restock', 'track', 'book', 'join'].map((id) => ({ id: `c-${id}`, type: 'association' as const, from: 'customer-actor', to: id })),
    { id: 's-grade', type: 'association', from: 'staff', to: 'grade' },
    { id: 'a-charity', type: 'association', from: 'admin-actor', to: 'charity' },
    { id: 'a-slots', type: 'association', from: 'admin-actor', to: 'slots' },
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
      id: 'd4', type: 'sequence', name: 'Grade trade in sequence',
      nodes: [
        { elementId: 'staff', x: 40, y: 20 },
        { elementId: 'g-page', x: 240, y: 20 },
        { elementId: 'g-ctrl', x: 440, y: 20 },
        { elementId: 'g-title', x: 640, y: 20 },
        { elementId: 'g-item', x: 840, y: 20 },
        { elementId: 'g-trade', x: 1040, y: 20 },
      ],
      messages: [
        { id: 'm1', from: 'staff', to: 'g-page', kind: 'call', text: 'openTradeIn(tradeInId)', operationId: 'p1' },
        { id: 'm2', from: 'g-page', to: 'g-ctrl', kind: 'call', text: 'openTradeIn(tradeInId)', operationId: 'c1' },
        { id: 'm3', from: 'g-ctrl', to: 'g-trade', kind: 'call', text: 'findById(tradeInId)', operationId: 'r1' },
        { id: 'm4', from: 'g-trade', to: 'g-ctrl', kind: 'return', text: 'tradeIn' },
        { id: 'm5', from: 'g-ctrl', to: 'g-page', kind: 'return', text: 'tradeIn' },
        { id: 'm6', from: 'g-page', to: 'g-page', kind: 'call', text: 'displayTradeIn(tradeIn)', operationId: 'p2' },
        { id: 'm7', from: 'staff', to: 'g-page', kind: 'call', text: 'gradeItem(barcode, grade)', operationId: 'p3' },
        { id: 'm8', from: 'g-page', to: 'g-ctrl', kind: 'call', text: 'gradeItem(barcode, grade)', operationId: 'c2' },
        { id: 'm9', from: 'g-ctrl', to: 'g-title', kind: 'call', text: 'getTradeInValue(barcode, grade)', operationId: 't1' },
        { id: 'm10', from: 'g-title', to: 'g-ctrl', kind: 'return', text: 'value' },
        { id: 'm11', from: 'g-ctrl', to: 'g-item', kind: 'call', text: 'create(tradeInId, barcode, grade, value)', operationId: 'i1' },
        { id: 'm12', from: 'g-ctrl', to: 'g-page', kind: 'return', text: 'value' },
        { id: 'm13', from: 'g-page', to: 'g-page', kind: 'call', text: 'displayItemValue(value)', operationId: 'p4' },
        { id: 'm14', from: 'staff', to: 'g-page', kind: 'call', text: 'finishGrading()', operationId: 'p5' },
        { id: 'm15', from: 'g-page', to: 'g-ctrl', kind: 'call', text: 'finishGrading()', operationId: 'c3' },
        { id: 'm16', from: 'g-ctrl', to: 'g-trade', kind: 'call', text: 'complete()', operationId: 'r2' },
        { id: 'm17', from: 'g-trade', to: 'g-ctrl', kind: 'return', text: 'total' },
        { id: 'm18', from: 'g-ctrl', to: 'g-page', kind: 'return', text: 'total' },
        { id: 'm19', from: 'g-page', to: 'g-page', kind: 'call', text: 'displayCompleted(total)', operationId: 'p6' },
      ],
      bars: [
        { id: 'b1', lifeline: 'g-page', top: 120, bottom: 140 },
        { id: 'b2', lifeline: 'g-ctrl', top: 170, bottom: 320 },
        { id: 'b3', lifeline: 'g-trade', top: 220, bottom: 270 },
        { id: 'b4', lifeline: 'g-page', top: 370, bottom: 390 },
        { id: 'b5', lifeline: 'g-page', top: 420, bottom: 440 },
        { id: 'b6', lifeline: 'g-ctrl', top: 470, bottom: 670 },
        { id: 'b7', lifeline: 'g-title', top: 520, bottom: 570 },
        { id: 'b8', lifeline: 'g-item', top: 620, bottom: 640 },
        { id: 'b9', lifeline: 'g-page', top: 720, bottom: 740 },
        { id: 'b10', lifeline: 'g-page', top: 770, bottom: 790 },
        { id: 'b11', lifeline: 'g-ctrl', top: 820, bottom: 970 },
        { id: 'b12', lifeline: 'g-trade', top: 870, bottom: 920 },
        { id: 'b13', lifeline: 'g-page', top: 1020, bottom: 1040 },
      ],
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
  // A plain association between an actor and a use case has no arrowhead.
  lines: ['c-filter', 'c-restock', 'c-track', 'c-book', 'c-join', 's-grade', 'a-charity', 'a-slots'].map((relationshipId) => ({ diagramId: 'd3', relationshipId, endEnd: 'none' as const })),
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
