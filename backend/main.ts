import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, shell } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import type Database from 'better-sqlite3'
import { autoUpdater } from 'electron-updater'
import * as project from './project'
import { TemplateSchema, toTemplate } from '../shared/template'
import type { ActionId } from '../shared/actions'
import type { DialogRequest } from '../shared/dialog'
import { isStaleLock } from '../shared/lock'
import { pushRecent } from '../shared/recent'
import { isKnownLink } from '../shared/licences'
import { hasWork, leftovers } from '../shared/recovery'
import type { Op, Snapshot } from '../shared/schema'
import type { UpdateState } from '../shared/updates'


/* =========================
   State
   ========================= */

let win: BrowserWindow | null = null

// Must match --titlebar-height in the app's styles.
const TITLEBAR_HEIGHT = 36
let db: Database.Database | null = null
let currentFile: string | null = null

// An untitled project lives in the app's data folder until the user saves it somewhere.
let untitled = false
let dirty = false

// The page could not write some changes to the file, so it holds them and the file is missing them.
let held = false

function close() {
  if (!db || !currentFile) return
  db.close()
  if (untitled) fs.rmSync(currentFile, { force: true })
  else project.releaseLock(currentFile)
  db = null
  currentFile = null
  untitled = false
  dirty = false
  held = false
}

// Opens or creates the file, then returns everything the UI needs.
function start(file: string, create: boolean, isUntitled = false) {
  close()
  db = create ? project.createProject(file) : project.openProject(file)
  currentFile = file
  untitled = isUntitled
  dirty = false
  if (!untitled) {
    project.writeLock(file)
    rememberRecent(file)
  }
  return project.load(db, file, untitled)
}

function refreshMenu() {
  for (const id of ['close', 'export']) menu.getMenuItemById(id)!.enabled = db !== null
  menu.getMenuItemById('save')!.enabled = untitled
  menu.getMenuItemById('saveAs')!.enabled = db !== null
}

// The UI listens for this, whether the change came from a button or the menu.
const send = (snapshot: Snapshot | null) => {
  win?.webContents.send('project:loaded', snapshot)
  refreshMenu()
}

const filters = [{ name: 'Aekumi project', extensions: ['aekumi'] }]


/* =========================
   Recent projects
   ========================= */

const recentPath = () => path.join(app.getPath('userData'), 'recent.json')

function readRecent(): string[] {
  try {
    const list = JSON.parse(fs.readFileSync(recentPath(), 'utf8'))
    return Array.isArray(list) ? list.filter((f) => typeof f === 'string') : []
  } catch {
    return []
  }
}

const writeRecent = (list: string[]) => fs.writeFileSync(recentPath(), JSON.stringify(list))
const rememberRecent = (file: string) => writeRecent(pushRecent(readRecent(), file))
const forgetRecent = (file: string) => writeRecent(readRecent().filter((f) => f !== file))


/* =========================
   Questions
   ========================= */

// Questions such as "Save changes?" are shown by the app itself, so they match it. If the window cannot
// show one, the system's own box is used, so the app can never get stuck waiting.
let rendererReady = false
let nextQuestionId = 1
const waiting = new Map<number, { resolve: (index: number) => void; cancel: number }>()

type Question = Omit<DialogRequest, 'id'>

function ask(question: Question): Promise<number> {
  if (!win || !rendererReady || win.webContents.isDestroyed() || win.webContents.isCrashed()) {
    return dialog
      .showMessageBox(win!, { type: 'warning', message: question.title, detail: question.detail, buttons: question.buttons, defaultId: question.primary, cancelId: question.cancel })
      .then((result) => result.response)
  }
  const id = nextQuestionId++
  return new Promise((resolve) => {
    waiting.set(id, { resolve, cancel: question.cancel })
    win!.webContents.send('dialog:ask', { id, ...question })
  })
}

// If the page reloads or goes away, anything still being asked counts as cancelled.
function cancelWaiting() {
  rendererReady = false
  waiting.forEach(({ resolve, cancel }) => resolve(cancel))
  waiting.clear()
}


/* =========================
   Project actions
   ========================= */

// Copies the open project to a new file and carries on working in the copy.
function moveTo(filePath: string) {
  const old = currentFile!
  db!.close() // Closing first makes sure everything is written before the copy.
  fs.copyFileSync(old, filePath) // The save dialog already asked about overwriting.
  if (untitled) fs.rmSync(old, { force: true })
  else project.releaseLock(old)
  db = project.openProject(filePath)
  currentFile = filePath
  untitled = false
  dirty = false
  project.writeLock(filePath)
  rememberRecent(filePath)

  win?.webContents.send('project:saved', filePath)
  refreshMenu()
}

// Moves an untitled project to a place the user picks. Returns false if they cancel.
async function save() {
  if (!db || !currentFile || !untitled) return true
  const { filePath } = await dialog.showSaveDialog(win!, { defaultPath: 'Untitled.aekumi', filters })
  if (!filePath) return false
  moveTo(filePath)
  return true
}

// Saves the open project under a new name or in a new place. Returns false if they cancel.
async function saveAs() {
  if (!db || !currentFile) return true
  if (untitled) return save()
  const { filePath } = await dialog.showSaveDialog(win!, { defaultPath: currentFile, filters })
  if (!filePath) return false
  if (path.resolve(filePath).toLowerCase() !== path.resolve(currentFile).toLowerCase()) moveTo(filePath)
  return true
}

// True when it is safe to leave the current project: nothing to lose, saved, or discarded on purpose.
async function leaveProject() {
  if (held) {
    const response = await ask({ title: 'Some changes are not saved', detail: 'They are lost if you leave now. Use Save as to keep them.', buttons: ['Cancel', 'Leave anyway'], primary: 0, cancel: 0, danger: 1 })
    return response === 1
  }
  if (!untitled || !dirty) return true
  const response = await ask({ title: 'Save changes to Untitled?', buttons: ['Save', "Don't Save", 'Cancel'], primary: 0, cancel: 2, danger: 1 })
  if (response === 2) return false
  return response === 0 ? save() : true
}

const untitledDir = () => path.join(app.getPath('userData'), 'untitled')

async function newProject() {
  if (!(await leaveProject())) return
  fs.mkdirSync(untitledDir(), { recursive: true })
  send(start(path.join(untitledDir(), `untitled-${Date.now()}.aekumi`), true, true))
}


/* =========================
   Recovery
   ========================= */

// Whether the file is an untitled project that was left behind, so the UI cannot make the app touch other files.
const isLeftover = (file: string) => path.dirname(file) === untitledDir() && leftovers([path.basename(file)], null).length === 1

// The untitled projects a crash left behind that have something in them, newest first. Empty ones are removed.
function recoverable() {
  if (!fs.existsSync(untitledDir())) return []
  const found: { file: string; savedAt: number }[] = []
  for (const name of leftovers(fs.readdirSync(untitledDir()), currentFile && path.basename(currentFile))) {
    const file = path.join(untitledDir(), name)
    try {
      const old = project.openProject(file)
      const work = hasWork(project.load(old, file, true))
      old.close()
      if (work) found.push({ file, savedAt: fs.statSync(file).mtimeMs })
      else fs.rmSync(file, { force: true })
    } catch {
      // A file that cannot be read is left where it is.
    }
  }
  return found
}

// A recovered project opens as an untitled one with unsaved changes, so closing it asks whether to save.
function restore(file: string) {
  if (db || !isLeftover(file)) return
  send(start(file, false, true))
  dirty = true
}

async function openProject() {
  const { filePaths } = await dialog.showOpenDialog(win!, { filters, properties: ['openFile'] })
  if (filePaths[0]) await openFile(filePaths[0])
}

// Whether a process is running. Signal 0 only asks; a process that belongs to someone else is running too.
function isRunning(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

async function openFile(file: string) {
  const holder = project.readLock(file)
  // A lock that a crash left behind on this computer is not a reason to ask.
  if (holder && !isStaleLock(holder, os.hostname(), process.pid, isRunning)) {
    const response = await ask({ title: `Already open on ${holder}`, buttons: ['Cancel', 'Open anyway'], primary: 0, cancel: 0 })
    if (response === 0) return
  }

  if (!(await leaveProject())) return

  try {
    send(start(file, false))
  } catch (e) {
    send(null)
    await cannotOpen(file, e)
  }
}

async function cannotOpen(file: string, error: unknown) {
  forgetRecent(file)
  await ask({ title: 'Cannot open project', detail: (error as Error).message, buttons: ['OK'], primary: 0, cancel: 0 })
}

async function closeProject() {
  if (!(await leaveProject())) return
  close()
  send(null)
}

// Saves the whole project as a template, the text form that can be pasted back into a project.
async function exportTemplate() {
  if (!db || !currentFile) return
  const name = untitled ? 'Untitled' : path.basename(currentFile, '.aekumi')
  const { filePath } = await dialog.showSaveDialog(win!, {
    defaultPath: `${name}.template.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (!filePath) return
  fs.writeFileSync(filePath, JSON.stringify(TemplateSchema.parse(toTemplate(project.load(db, currentFile, untitled), { kind: 'project' })), null, 2))
}


/* =========================
   IPC
   ========================= */

ipcMain.handle('project:create', newProject)
ipcMain.handle('project:open', openProject)
ipcMain.handle('project:save', save)
ipcMain.handle('project:openFile', (_, file: string) => openFile(file))
ipcMain.handle('recovery:list', recoverable)
ipcMain.handle('recovery:restore', (_, file: string) => restore(file))
// Says whether the file was removed, so a project that could not be deleted stays in the list.
ipcMain.handle('recovery:discard', (_, file: string) => {
  if (!isLeftover(file)) return false
  try {
    fs.rmSync(file, { force: true })
    return true
  } catch {
    return false
  }
})

// The projects opened lately, newest first. Files that no longer exist are dropped.
ipcMain.handle('recent:list', () => {
  const all = readRecent()
  const found = all.filter((f) => fs.existsSync(f))
  if (found.length !== all.length) writeRecent(found)
  return found.map((file) => ({ file, name: path.basename(file, '.aekumi'), folder: path.dirname(file), changedAt: fs.statSync(file).mtimeMs }))
})

// Only a file that is in the list can be shown in its folder or taken off the list.
ipcMain.handle('recent:reveal', (_, file: string) => readRecent().includes(file) && shell.showItemInFolder(file))
ipcMain.handle('recent:forget', (_, file: string) => forgetRecent(file))
const EXPORT_FILTERS = {
  png: { name: 'PNG image', extensions: ['png'] },
  jpg: { name: 'JPEG image', extensions: ['jpg', 'jpeg'] },
  svg: { name: 'SVG image', extensions: ['svg'] },
}

// A picture of a diagram, made by the page. This asks where to put it.
ipcMain.handle('export:save', async (_, name: string, extension: string, data: Uint8Array) => {
  const filter = EXPORT_FILTERS[extension as keyof typeof EXPORT_FILTERS]
  if (!filter || !win) return false
  const { filePath } = await dialog.showSaveDialog(win, { defaultPath: `${path.basename(name)}.${extension}`, filters: [filter] })
  if (!filePath) return false
  // Written to a file of its own first and then moved into place, so a write that fails halfway leaves nothing at the name that was chosen.
  const temporary = `${filePath}.${process.pid}.tmp`
  try {
    fs.writeFileSync(temporary, data)
    fs.renameSync(temporary, filePath)
  } catch (error) {
    fs.rmSync(temporary, { force: true })
    throw error
  }
  return true
})

ipcMain.handle('dialog:answer', (_, id: number, index: number) => {
  waiting.get(id)?.resolve(index)
  waiting.delete(id)
})

// The toolbar menus ask for these by name.
const actions: Record<ActionId, () => unknown> = {
  new: newProject,
  open: openProject,
  save,
  saveAs,
  close: closeProject,
  export: exportTemplate,
  quit: () => app.quit(),
  fullscreen: () => win?.setFullScreen(!win.isFullScreen()),
}
ipcMain.handle('app:action', (_, id: ActionId) => actions[id]?.())

// The UI tells the window what colour its title bar should be, so the colours live in one place.
ipcMain.handle('app:titlebar', (_, color: string, symbolColor: string) => {
  win?.setTitleBarOverlay({ color, symbolColor, height: TITLEBAR_HEIGHT })
})

// Opens a page of the project or of a library in the browser. Any other address is ignored.
/* =========================
   Updates
   ========================= */

// The installed app looks for a new version on GitHub when it starts, downloads it in the background, and installs it on
// Restart or when the app is closed.
let updateState: UpdateState = { status: app.isPackaged ? 'idle' : 'unsupported' }
let installing = false

function setUpdateState(next: UpdateState) {
  updateState = next
  win?.webContents.send('updates:state', next)
}

const checkForUpdates = () => {
  if (app.isPackaged) autoUpdater.checkForUpdates().catch(() => setUpdateState({ status: 'error' }))
}

if (app.isPackaged) {
  autoUpdater.on('checking-for-update', () => setUpdateState({ status: 'checking' }))
  autoUpdater.on('update-not-available', () => setUpdateState({ status: 'none' }))
  autoUpdater.on('update-available', (info) => setUpdateState({ status: 'downloading', version: info.version, percent: 0 }))
  autoUpdater.on('download-progress', (p) => updateState.status === 'downloading' && setUpdateState({ ...updateState, percent: p.percent }))
  autoUpdater.on('update-downloaded', (info) => setUpdateState({ status: 'ready', version: info.version }))
  autoUpdater.on('error', () => updateState.status !== 'ready' && setUpdateState({ status: 'error' }))
}

ipcMain.handle('updates:state', () => updateState)
ipcMain.handle('updates:check', checkForUpdates)
// Restart leaves the project the same way closing does, then installs and opens the new version.
ipcMain.handle('updates:install', async () => {
  if (updateState.status !== 'ready' || !(await leaveProject())) return
  installing = true
  // Installs without the installer's pages, then opens the new version.
  autoUpdater.quitAndInstall(true, true)
})

ipcMain.handle('app:link', (_, url: string) => (isKnownLink(url) ? shell.openExternal(url) : undefined))

// The UI asks for this once on load, to pick up a file given on the command line.
ipcMain.handle('project:initial', () => {
  rendererReady = true // The page has started, so it can show questions.
  const file = process.argv.find((a) => a.endsWith('.aekumi'))
  if (!file) return null
  try {
    return start(path.resolve(file), !fs.existsSync(file))
  } catch (e) {
    void cannotOpen(file, e)
    return null
  }
})

// One command can be several changes, so they are saved together or not at all.
ipcMain.handle('project:write', (_, ops: Op[]) => {
  if (!db) return
  db.transaction(() => ops.forEach((op) => project.apply(db!, op)))()
  dirty = true
})

ipcMain.handle('project:held', (_, value: boolean) => {
  held = value
})


/* =========================
   Window
   ========================= */

const menu = Menu.buildFromTemplate([
  {
    label: 'File',
    submenu: [
      { id: 'new', label: 'New project', accelerator: 'CmdOrCtrl+N', click: newProject },
      { id: 'open', label: 'Open project', accelerator: 'CmdOrCtrl+O', click: openProject },
      { id: 'save', label: 'Save', accelerator: 'CmdOrCtrl+S', click: save, enabled: false },
      { id: 'saveAs', label: 'Save as', accelerator: 'CmdOrCtrl+Shift+S', click: saveAs, enabled: false },
      { id: 'close', label: 'Close project', accelerator: 'CmdOrCtrl+W', click: closeProject, enabled: false },
      { type: 'separator' },
      { id: 'export', label: 'Export as template', click: exportTemplate, enabled: false },
      { type: 'separator' },
      { role: 'quit' },
    ],
  },
  {
    // Undo and redo go to the app's own history, not the browser's text undo.
    label: 'Edit',
    submenu: [
      { id: 'undo', label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: () => win?.webContents.send('edit', 'undo') },
      { id: 'redo', label: 'Redo', accelerator: 'CmdOrCtrl+Shift+Z', click: () => win?.webContents.send('edit', 'redo') },
      { label: 'Redo', accelerator: 'CmdOrCtrl+Y', visible: false, click: () => win?.webContents.send('edit', 'redo') },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'selectAll' },
    ],
  },
  {
    // The page is not zoomed as a whole. Zooming is done by each diagram, from the View menu in the app.
    label: 'View',
    submenu: [{ role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'togglefullscreen' }],
  },
])

app.whenReady().then(() => {
  // The page asks the system whether it is dark, for the System mode. The title bar takes the colours the page sends it.
  nativeTheme.themeSource = 'system'
  Menu.setApplicationMenu(menu)
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    // Tests set AEKUMI_HIDE_WINDOW so nothing pops up: '1' keeps the window hidden, and 'offscreen' shows it
    // without focus, far off the screen, which a screenshot needs because a hidden window does not paint.
    show: !process.env.AEKUMI_HIDE_WINDOW,
    ...(process.env.AEKUMI_HIDE_WINDOW === 'offscreen' ? { x: -4000, y: -4000 } : {}),
    // The system buttons stay, but the bar behind them is drawn by the app. The app sends its real
    // colours on load, so these only cover the first moment.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f4f6f7', symbolColor: '#1d2226', height: TITLEBAR_HEIGHT },
    // The window and taskbar icon. The built app finds it beside the page, and the dev one in assets.
    icon: path.join(__dirname, process.env.VITE_DEV_URL ? '../../assets/icons/aekumi-icon.ico' : '../frontend/icons/aekumi-icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
  })

  win.once('ready-to-show', () => process.env.AEKUMI_HIDE_WINDOW === 'offscreen' && win?.showInactive())
  win.webContents.on('did-start-loading', cancelWaiting)
  win.webContents.on('render-process-gone', cancelWaiting)

  // The menus live in the app's own toolbar. The native menu stays for the keyboard shortcuts.
  win.setMenuBarVisibility(false)

  // Closing the window with unsaved work asks first.
  let closing = false
  win.on('close', (e) => {
    if (closing || installing || !(held || (untitled && dirty))) return
    e.preventDefault()
    leaveProject().then((ok) => {
      if (!ok) return
      closing = true
      win?.close()
    })
  })

  if (process.env.VITE_DEV_URL) win.loadURL(process.env.VITE_DEV_URL)
  else win.loadFile(path.join(__dirname, '../frontend/index.html'))
  checkForUpdates()
})

app.on('before-quit', close)
app.on('window-all-closed', () => app.quit())
