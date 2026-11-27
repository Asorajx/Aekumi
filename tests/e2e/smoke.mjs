// Creates a project, edits it, closes the app, reopens it and checks the data survived.
import Database from 'better-sqlite3'
import { _electron } from 'playwright-core'
import electronPath from 'electron'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Test windows stay hidden, so running the tests never takes over the screen. Set SHOW_WINDOWS=1 to watch them.
if (!process.env.SHOW_WINDOWS) process.env.AEKUMI_HIDE_WINDOW = '1'

// Keeps checking for up to three seconds, so a test never reads the screen before it has caught up.
const eventually = async (check, message) => {
  for (let i = 0; i < 30; i++) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  assert.fail(message)
}

const file = path.join(os.tmpdir(), `aekumi-smoke-${Date.now()}.aekumi`)
// A throwaway settings folder, so the test never reads or changes the real app's saved settings.
const settingsDir = path.join(os.tmpdir(), `aekumi-settings-${Date.now()}`)
const settingsFlag = `--user-data-dir=${settingsDir}`
const launch = async () => {
  const app = await _electron.launch({ executablePath: String(electronPath), args: ['.', file, settingsFlag] })
  return { app, page: await app.firstWindow() }
}

// Run 1: new file, add a class, edit it, show it in a second diagram.
let { app, page } = await launch()
const sidebar = page.locator('.sidebar')
// Diagrams are added from the + in the sidebar, and everything else from the Add button's menu.
const addDiagramFromMenu = async (label) => {
  await page.getByRole('button', { name: 'Add diagram' }).click()
  await page.getByRole('menuitem', { name: label }).click()
}
const addFromMenu = async (label) => {
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('menuitem', { name: label, exact: true }).click()
}
await addFromMenu('Add class')

// A new class opens with its name selected, so typing replaces it.
await page.getByLabel('Edit name').fill('Order')
await page.keyboard.press('Enter')
await page.locator('.class-node').getByText('Order').waitFor()

// The grid is on by default.
await page.locator('.page-grid').waitFor()

// Undo and redo go through the Edit menu.
// The menus are behind the logo: open it, then choose File, Edit or View.
const openMenu = async (name) => {
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitem', { name }).click()
}
const menuClick = (id) => app.evaluate(({ Menu }, id) => Menu.getApplicationMenu().getMenuItemById(id).click(), id)
await menuClick('undo')
await page.locator('.class-node').getByText('NewClass').waitFor()
await menuClick('redo')
await page.locator('.class-node').getByText('Order').waitFor()

await page.getByRole('button', { name: 'Add attribute' }).click()
await page.getByLabel('Edit attribute').fill('id: string')
await page.keyboard.press('Enter')

// Deleting from the model and undoing restores the class with its attribute.
await page.locator('.class-node').click({ button: 'right' })
const deleteItem = page.getByRole('menuitem', { name: /^Delete from model/ })
assert.match(await deleteItem.textContent(), /On Diagram 1/)
await deleteItem.click()
await page.locator('.class-node').waitFor({ state: 'detached' })
await menuClick('undo')
await page.locator('.class-node').getByText('id: string').waitFor()

await addDiagramFromMenu('Class diagram')
await addFromMenu(/^Add Order/) // Existing elements also show the word Existing.
await page.locator('.class-node').getByText('id: string').waitFor()

// Sidebar: rename a diagram, and add then delete another.
await sidebar.getByRole('button', { name: 'Diagram 2', exact: true }).dblclick()
await page.getByLabel('Diagram name').fill('Orders')
await page.keyboard.press('Enter')
await sidebar.getByRole('button', { name: 'Orders', exact: true }).waitFor()
await addDiagramFromMenu('Class diagram')
await page.getByRole('button', { name: 'Delete Diagram 3' }).click()
await sidebar.getByRole('button', { name: 'Diagram 3', exact: true }).waitFor({ state: 'detached' })
await sidebar.getByRole('button', { name: 'Order', exact: true }).first().waitFor() // It is listed under each diagram it is on.

// Board: add a task, link it to Order, and move it by status and by drag.
await page.getByRole('button', { name: 'Board', exact: true }).click()
await page.getByRole('button', { name: 'Add task to Backlog' }).click()
await page.getByLabel('Title').fill('Build checkout')
await page.getByLabel('Link element').selectOption({ label: 'Order' })
await page.getByRole('region', { name: 'Backlog' }).locator('.chip', { hasText: 'Order' }).waitFor()
await page.getByLabel('Status').selectOption({ label: 'Ready' })
const card = page.getByRole('region', { name: 'Ready' }).getByRole('button', { name: /Build checkout/ })
await card.dragTo(page.getByRole('region', { name: 'In Progress' }))
const inProgress = page.getByRole('region', { name: 'In Progress' })
await inProgress.getByRole('button', { name: /Build checkout/ }).waitFor()

// From the model side, the element lists its task and opens it.
await sidebar.getByRole('button', { name: 'Order', exact: true }).first().click()
await page.locator('.class-node').click({ button: 'right' })
await page.getByRole('menuitem', { name: /Build checkout/ }).click()
assert.equal(await page.getByLabel('Title').inputValue(), 'Build checkout')

// Deleting the element drops the link; undo brings it back.
await sidebar.getByRole('button', { name: 'Order', exact: true }).first().click()
await page.locator('.class-node').click({ button: 'right' })
await page.getByRole('menuitem', { name: /^Delete from model/ }).click()
await page.getByRole('button', { name: 'Board', exact: true }).click()
await inProgress.getByRole('button', { name: /Build checkout/ }).waitFor()
assert.equal(await inProgress.locator('.chip').count(), 0)
await menuClick('undo')
await inProgress.locator('.chip', { hasText: 'Order' }).waitFor()

// Export ModelSpec (the save dialog is replaced so the test can answer it).
const specFile = file.replace('.aekumi', '.modelspec.json')
await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }) }, specFile)
await menuClick('export')
for (let i = 0; i < 50 && !fs.existsSync(specFile); i++) await new Promise((r) => setTimeout(r, 100))
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'))
assert.deepEqual([spec.format, spec.version, spec.elements.length], ['aekumi-modelspec', 1, 1])
assert.equal(spec.elements[0].name, 'Order')
assert.deepEqual(spec.diagrams.map((d) => [d.name, d.elementIds.length]), [['Diagram 1', 1], ['Orders', 1]])
fs.rmSync(specFile)

// File > Close project returns to the welcome screen and frees the lock.
await menuClick('close')
await page.getByRole('button', { name: 'New project' }).waitFor()
assert.equal(fs.existsSync(`${file}.lock`), false, 'lock file should be removed on close')

// File > Open project brings it back.
await app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }) }, file)
await menuClick('open')
await page.locator('.sidebar').getByRole('button', { name: 'Orders', exact: true }).waitFor()
await app.close()

// Run 2: reopen the same file.
;({ app, page } = await launch())
await page.locator('.sidebar').getByRole('button', { name: 'Orders', exact: true }).click()
await page.locator('.class-node').getByText('Order').waitFor()
await page.locator('.sidebar').getByRole('button', { name: 'Diagram 1', exact: true }).click()
await page.locator('.class-node').getByText('id: string').waitFor()
assert.equal(await page.locator('.sidebar').getByRole('button', { name: 'Diagram 3', exact: true }).count(), 0)
await page.getByRole('button', { name: 'Board', exact: true }).click()
await page.getByRole('region', { name: 'In Progress' }).locator('.chip', { hasText: 'Order' }).waitFor()
await app.close()

fs.rmSync(file)

// Architecture diagram: add building blocks, draw an allowed connection, and refuse a disallowed one.
const archFile = path.join(os.tmpdir(), `aekumi-arch-${Date.now()}.aekumi`)
app = await _electron.launch({ executablePath: String(electronPath), args: ['.', archFile, settingsFlag] })
page = await app.firstWindow()
await addDiagramFromMenu('Architecture diagram')
await addFromMenu('Add container')
await addFromMenu('Add datastore')
const nodeOf = (name) => page.locator('.react-flow__node').filter({ hasText: name })

// Drags in small steps, which React Flow needs to notice the movement.
const centre = async (locator) => { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
const dragTo = async (from, to) => {
  const a = await centre(from)
  const b = await centre(to)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 15 })
  await page.mouse.up()
}

await page.waitForFunction(() => document.activeElement?.classList.contains('node-input')) // The newest element is open for naming.
await page.keyboard.press('Escape')

// Move the datastore away so the two nodes do not overlap.
const datastore = await centre(nodeOf('New datastore'))
await page.mouse.move(datastore.x, datastore.y)
await page.mouse.down()
await page.mouse.move(datastore.x + 350, datastore.y + 200, { steps: 15 })
await page.mouse.up()

await nodeOf('New container').click()
await nodeOf('New container').locator('.arch-technology').dblclick()
await page.getByLabel('Edit technology').fill('React')
await page.keyboard.press('Enter')
await nodeOf('New container').getByText('React').waitFor()

const sourceHandle = (name) => nodeOf(name).locator('.anchor[data-handleid="right-0.5"]')
const targetHandle = (name) => nodeOf(name).locator('.anchor[data-handleid="left-0.5"]')
await dragTo(sourceHandle('New datastore'), targetHandle('New container')) // Not allowed: datastores use nothing.
await page.waitForTimeout(300)
assert.equal(await page.locator('.react-flow__edge').count(), 0)
await dragTo(sourceHandle('New container'), targetHandle('New datastore')) // Allowed: a container uses a datastore.
await page.locator('.react-flow__edge').waitFor()
await app.close()

const archDb = new Database(archFile, { readonly: true })
assert.deepEqual(archDb.prepare('SELECT type FROM relationship').all(), [{ type: 'uses' }])
assert.deepEqual(archDb.prepare('SELECT type FROM element ORDER BY type').all().map((r) => r.type), ['container', 'datastore'])
assert.equal(archDb.prepare("SELECT type FROM diagram WHERE name LIKE 'Architecture%'").get().type, 'architecture')
archDb.close()
fs.rmSync(archFile)

// Untitled project: New project asks for no location, and only Save picks one.
const dataDir = path.join(os.tmpdir(), `aekumi-userdata-${Date.now()}`)
const untitledDir = path.join(dataDir, 'untitled')
const savedFile = path.join(os.tmpdir(), `aekumi-saved-${Date.now()}.aekumi`)
const copyFile = path.join(os.tmpdir(), `aekumi-copy-${Date.now()}.aekumi`)
const launchClean = async () => {
  app = await _electron.launch({ executablePath: String(electronPath), args: ['.', `--user-data-dir=${dataDir}`] })
  page = await app.firstWindow()
}
const answer = (button) => page.getByRole('alertdialog').getByRole('button', { name: button }).click()
const leftover = () => (fs.existsSync(untitledDir) ? fs.readdirSync(untitledDir).length : 0)
const addClassNode = async () => {
  await addFromMenu('Add class')
  await page.locator('.class-node').waitFor()
}

await launchClean()
await page.getByRole('button', { name: 'New project' }).click()
await page.waitForFunction(() => document.title === 'Untitled - Aekumi')
assert.equal(leftover(), 1)

// With no changes, closing does not ask and removes the temporary file.
await menuClick('close')
await page.getByRole('button', { name: 'New project' }).waitFor()
assert.equal(leftover(), 0)

// With changes, Cancel keeps working and Don't Save discards.
await page.getByRole('button', { name: 'New project' }).click()
await addClassNode()
await menuClick('close')
await page.getByRole('alertdialog', { name: 'Save changes to Untitled?' }).waitFor()
await answer('Cancel')
await page.locator('.class-node').waitFor()
await menuClick('close') // Escape answers Cancel too.
await page.getByRole('alertdialog').waitFor()
await page.keyboard.press('Escape')
await page.getByRole('alertdialog').waitFor({ state: 'detached' })
await page.locator('.class-node').waitFor()
await menuClick('close')
await answer("Don't Save")
await page.getByRole('button', { name: 'New project' }).waitFor()
assert.equal(leftover(), 0)

// Save moves the project to the chosen file, and undo still works afterwards.
await page.getByRole('button', { name: 'New project' }).click()
await addClassNode()
await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }) }, savedFile)
await openMenu('File')
await page.getByRole('menuitem', { name: /^Save(?! as)/ }).click()
await page.waitForFunction((t) => document.title === t, `${path.basename(savedFile, '.aekumi')} - Aekumi`)
assert.equal(fs.existsSync(`${savedFile}.lock`), true)
assert.equal(leftover(), 0)
await menuClick('undo')
await page.locator('.class-node').waitFor({ state: 'detached' })
await menuClick('redo')
await page.locator('.class-node').waitFor()

// Save as copies the project to a new file and carries on in the copy. The old file stays and is unlocked.
await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }) }, copyFile)
await openMenu('File')
await page.getByRole('menuitem', { name: /^Save as/ }).click()
await page.waitForFunction((t) => document.title === t, `${path.basename(copyFile, '.aekumi')} - Aekumi`)
assert.equal(fs.existsSync(copyFile), true)
assert.equal(fs.existsSync(`${copyFile}.lock`), true)
assert.equal(fs.existsSync(`${savedFile}.lock`), false)
assert.equal(fs.existsSync(savedFile), true)
await page.locator('.class-node').waitFor()

// Home lists the projects that were opened or saved, and clicking one opens it.
await menuClick('close')
await page.getByRole('button', { name: 'New project' }).waitFor()
await page.getByRole('button', { name: path.basename(savedFile, '.aekumi') }).waitFor()
await page.getByRole('button', { name: path.basename(copyFile, '.aekumi') }).click()
await page.waitForFunction((t) => document.title === t, `${path.basename(copyFile, '.aekumi')} - Aekumi`)
await page.locator('.class-node').waitFor()
await app.close()
fs.rmSync(copyFile)

const savedDb = new Database(savedFile, { readonly: true })
assert.equal(savedDb.prepare('SELECT COUNT(*) AS n FROM element').get().n, 1)
savedDb.close()
fs.rmSync(savedFile)

// Closing the window with unsaved work asks first, and Don't Save leaves nothing behind.
await launchClean()
await page.getByRole('button', { name: 'New project' }).click()
await addClassNode()
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()) // Like clicking the window's close button.
// The click closes the window, so Playwright may report the page as gone; that is the expected result.
await Promise.all([app.waitForEvent('close'), answer("Don't Save").catch(() => {})])
assert.equal(leftover(), 0)
fs.rmSync(dataDir, { recursive: true, force: true })
fs.rmSync(settingsDir, { recursive: true, force: true })

// Toolbar: the app's own menus and Undo and Redo buttons, the keyboard shortcuts, and the themed window.
const toolbarFile = path.join(os.tmpdir(), `aekumi-toolbar-${Date.now()}.aekumi`)
app = await _electron.launch({ executablePath: String(electronPath), args: ['.', toolbarFile, settingsFlag] })
page = await app.firstWindow()
await page.bringToFront()
const windowState = await app.evaluate(({ BrowserWindow, nativeTheme }) => ({
  theme: nativeTheme.themeSource,
  nativeMenuBarShown: BrowserWindow.getAllWindows()[0].isMenuBarVisible(),
}))
assert.deepEqual(windowState, { theme: 'light', nativeMenuBarShown: false })

// The title bar uses the app's own grey.
await page.locator('.titlebar').waitFor()
const colourOf = (selector) => page.evaluate((sel) => getComputedStyle(document.querySelector(sel)).backgroundColor, selector)
const appGrey = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
assert.equal(await colourOf('.titlebar'), appGrey)

// Undo and Redo buttons start disabled, and work once there is something to undo.
assert.equal(await page.getByRole('button', { name: 'Undo' }).isDisabled(), true)
await addFromMenu('Add class')
await page.locator('.class-node').waitFor()
await page.getByRole('button', { name: 'Undo' }).click()
await page.locator('.class-node').waitFor({ state: 'detached' })
await page.getByRole('button', { name: 'Redo' }).click()
await page.locator('.class-node').waitFor()

// The keyboard shortcuts still work with the native menu bar hidden. Real key presses need a visible,
// focused window, so they are only pressed with SHOW_WINDOWS=1. Otherwise the shortcuts are checked as registered.
if (process.env.SHOW_WINDOWS) {
  const pressKey = (key) => app.evaluate(({ BrowserWindow }, k) => {
    const window = BrowserWindow.getAllWindows()[0]
    window.focus()
    const contents = window.webContents
    contents.sendInputEvent({ type: 'keyDown', keyCode: k, modifiers: ['control'] })
    contents.sendInputEvent({ type: 'keyUp', keyCode: k, modifiers: ['control'] })
  }, key)
  await pressKey('z')
  await page.locator('.class-node').waitFor({ state: 'detached' })
  await pressKey('y')
  await page.locator('.class-node').waitFor()
} else {
  const shortcuts = await app.evaluate(({ Menu }) =>
    ['new', 'open', 'save', 'close', 'undo', 'redo'].map((id) => Menu.getApplicationMenu().getMenuItemById(id).accelerator),
  )
  assert.deepEqual(shortcuts, ['CmdOrCtrl+N', 'CmdOrCtrl+O', 'CmdOrCtrl+S', 'CmdOrCtrl+W', 'CmdOrCtrl+Z', 'CmdOrCtrl+Shift+Z'])
}

// View menu: the grid, with the keyboard to move through items.
await openMenu('View')
await page.getByRole('menuitemcheckbox', { name: 'Grid', exact: true }).click()
await page.locator('.page-grid').waitFor({ state: 'detached' })
await openMenu('View')
await page.getByRole('menuitemcheckbox', { name: 'Grid', exact: true }).click()
await page.locator('.page-grid').waitFor()
await page.getByRole('button', { name: 'Menu' }).focus()
await page.keyboard.press('ArrowDown')
await page.waitForFunction(() => document.activeElement.textContent === 'File')
await page.keyboard.press('ArrowRight') // Opens the File list.
await page.waitForFunction(() => document.activeElement.textContent.startsWith('New project'))
await page.keyboard.press('ArrowLeft') // Goes back to the name.
await page.waitForFunction(() => document.activeElement.textContent === 'File')
await page.keyboard.press('ArrowDown')
await page.keyboard.press('ArrowRight') // Opens the Edit list.
await page.getByRole('menuitem', { name: /^Undo/ }).waitFor()
await page.keyboard.press('Escape')
await page.getByRole('menuitem', { name: /^Undo/ }).waitFor({ state: 'detached' })

// File menu: Close project is enabled with a project open, and ends on Home with the menu still there.
await openMenu('File')
await page.getByRole('menuitem', { name: /^Close project/ }).click()
await page.getByRole('button', { name: 'New project' }).waitFor()
assert.equal(await page.getByRole('button', { name: 'Board', exact: true }).isVisible(), false) // The view switch is for projects.
await openMenu('File')
assert.equal(await page.getByRole('menuitem', { name: /^Save(?! as)/ }).isDisabled(), true)
assert.equal(await page.getByRole('menuitem', { name: /^Close project/ }).isDisabled(), true)
await app.close()
fs.rmSync(toolbarFile, { force: true })

// Canvas: dragging selects and Ctrl+drag pans, a selected group moves as one undo step, and the sidebar resizes.
const canvasFile = path.join(os.tmpdir(), `aekumi-canvas-${Date.now()}.aekumi`)
const launchCanvas = async () => {
  app = await _electron.launch({ executablePath: String(electronPath), args: ['.', canvasFile, settingsFlag] })
  page = await app.firstWindow()
  await page.bringToFront() // Keys such as Ctrl only reach a window that has focus.
}
await launchCanvas()
await addFromMenu('Add class')
await addFromMenu('Add class')
const classNodes = page.locator('.react-flow__node')
await classNodes.nth(1).waitFor()

const paneBox = await page.locator('.react-flow__pane').boundingBox()
const viewportStyle = () => page.locator('.react-flow__viewport').getAttribute('style')
const dragMouse = async (from, to) => {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.mouse.up()
}
const middleOf = async (locator) => { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
const leftEdges = async () => [(await classNodes.nth(0).boundingBox()).x, (await classNodes.nth(1).boundingBox()).x]
await page.waitForTimeout(600) // Wait for the classes to be measured.
const viewBefore = await viewportStyle()

// Dragging on empty canvas draws a selection box around both classes and does not pan.
await dragMouse({ x: paneBox.x + 20, y: paneBox.y + 20 }, { x: paneBox.x + paneBox.width - 60, y: paneBox.y + paneBox.height - 60 })
await eventually(async () => (await page.locator('.react-flow__node.selected').count()) === 2, 'both classes should be selected')
assert.equal(await viewportStyle(), viewBefore)

// Dragging one of the selected classes moves both, and one Undo puts both back.
const xBefore = await leftEdges()
const grab = await middleOf(classNodes.nth(1))
await dragMouse(grab, { x: grab.x + 80, y: grab.y })
await eventually(async () => {
  const moved = (await leftEdges()).map((x, i) => x - xBefore[i])
  return moved.every((d) => d > 50) && Math.abs(moved[0] - moved[1]) <= 2
}, 'both selected nodes should move together')
await page.getByRole('button', { name: 'Undo' }).click()
await eventually(async () => (await leftEdges()).every((x, i) => Math.abs(x - xBefore[i]) <= 2), 'one Undo should restore both nodes')

// Ctrl+drag on empty canvas pans.
await page.mouse.click(paneBox.x + 10, paneBox.y + paneBox.height / 2) // Clears the selection.
await page.keyboard.down('Control')
await dragMouse({ x: paneBox.x + paneBox.width - 160, y: paneBox.y + 60 }, { x: paneBox.x + paneBox.width - 60, y: paneBox.y + 160 }) // Down and right, so the classes stay in view.
await page.keyboard.up('Control')
await eventually(async () => (await viewportStyle()) !== viewBefore, 'Ctrl+drag should pan the canvas')

// Right-click menu: Rename, Remove from diagram (the element stays in the model), and Delete from model for an element on no diagram.
const cornerOf = { button: 'right', position: { x: 20, y: 10 } } // The second class overlaps the first, so click clear of it.
await classNodes.nth(0).click(cornerOf)
await page.getByRole('menuitem', { name: /^Rename/ }).click()
await page.getByLabel('Edit name').fill('Customer')
await page.keyboard.press('Enter')
await classNodes.nth(0).getByText('Customer').waitFor()
await classNodes.nth(1).click({ button: 'right' })
await page.getByRole('menuitem', { name: /^Remove from diagram/ }).click()
await eventually(async () => (await classNodes.count()) === 1, 'the class should leave the diagram')
const orphanRow = page.locator('.sidebar li').filter({ hasText: 'NewClass' })
await eventually(async () => (await orphanRow.count()) === 1, 'the element should stay in the Elements list') // Still in the model.
await orphanRow.first().click({ button: 'right' })
const orphanDelete = page.getByRole('menuitem', { name: /^Delete from model/ })
assert.match(await orphanDelete.textContent(), /On no diagram/)
await orphanDelete.click()
await eventually(async () => (await orphanRow.count()) === 0, 'the element should be deleted from the model')

// Editing a class: Tab walks down the name and the attributes, and ends on a blank row.
await page.keyboard.press('Escape')
await classNodes.nth(0).click({ position: { x: 20, y: 10 } })
await page.keyboard.press('F2') // Renames the selected class.
await page.getByLabel('Edit name').fill('Invoice')
await page.keyboard.press('Tab') // To a new attribute, because there are none yet.
await page.getByLabel('Edit attribute').fill('id: string')
await page.keyboard.press('Tab') // Saves it and opens another blank row.
await page.getByLabel('Edit attribute').fill('total: number')
await page.keyboard.press('Tab')
await page.keyboard.press('Tab') // A blank row ends the list.
await page.getByLabel('Edit attribute').waitFor({ state: 'detached' })
await classNodes.nth(0).getByText('id: string').waitFor()
await classNodes.nth(0).getByText('total: number').waitFor()
assert.equal(await classNodes.nth(0).locator('.class-attributes li').count(), 2)

// Shift+Tab goes back up, and Backspace on an empty attribute deletes it.
await classNodes.nth(0).getByText('total: number').dblclick()
await page.getByLabel('Edit attribute').fill('')
await page.keyboard.press('Backspace')
await classNodes.nth(0).getByText('total: number').waitFor({ state: 'detached' })
await page.keyboard.press('Escape')

// Clicking the name of a selected class renames it, and Escape leaves it as it was.
await classNodes.nth(0).locator('.class-name').click()
await page.getByLabel('Edit name').fill('ignored')
await page.keyboard.press('Escape')
await classNodes.nth(0).getByText('Invoice').waitFor()

// Holding Ctrl ignores the anchors: the line ends where it is dropped on the edge of a class.
await addFromMenu('Add class') // A second class to connect to.
await page.waitForFunction(() => document.activeElement?.classList.contains('node-input'))
await page.keyboard.press('Escape')
await page.waitForTimeout(300)
const dropOn = await classNodes.nth(1).boundingBox()
const startFrom = await middleOf(classNodes.nth(0).locator('.anchor[data-handleid="top-0.5"]'))
await page.keyboard.down('Control')
await dragMouse(startFrom, { x: dropOn.x + dropOn.width * 0.3, y: dropOn.y + dropOn.height - 5 })
await page.keyboard.up('Control')
await page.locator('.react-flow__edge').waitFor({ state: 'attached' }) // A straight line has no width, so it never counts as visible.

// The sidebar edge drags wider, resets on double-click, and nudges with the arrow keys.
const sidebarWidth = async () => Math.round((await page.locator('.sidebar').boundingBox()).width)
const edge = await page.locator('.resizer').boundingBox()
const edgePoint = { x: edge.x, y: edge.y + 300 }
assert.equal(await sidebarWidth(), 216)
await dragMouse(edgePoint, { x: edgePoint.x + 100, y: edgePoint.y })
await eventually(async () => Math.abs((await sidebarWidth()) - 316) <= 2, 'sidebar should be about 100px wider')
await page.mouse.dblclick(edge.x + 100, edgePoint.y)
await eventually(async () => (await sidebarWidth()) === 216, 'double-click should reset the sidebar')
await page.locator('.resizer').focus()
await page.keyboard.press('ArrowRight')
await eventually(async () => (await sidebarWidth()) === 232, 'an arrow key should widen the sidebar by 16px')
await app.close()

// The width is remembered.
await launchCanvas()
await page.locator('.sidebar').waitFor()
await eventually(async () => (await sidebarWidth()) === 232, 'the width should be remembered')
await app.close()

// The line placed with Ctrl was saved with its own anchor on the bottom edge, and a snapped line has none.
const canvasDb = new Database(canvasFile, { readonly: true })
const lines = canvasDb.prepare('SELECT type, properties FROM relationship').all()
assert.equal(lines.length, 1)
const saved = JSON.parse(lines[0].properties)
assert.equal(saved.toAnchor.side, 'bottom')
assert.equal(saved.fromAnchor, null)
canvasDb.close()
fs.rmSync(canvasFile, { force: true })

// Migration: a version 1 project (no task tables) opens, upgrades and keeps a backup.
const legacy = path.join(os.tmpdir(), `aekumi-legacy-${Date.now()}.aekumi`)
const old = new Database(legacy)
old.exec(`
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE element (id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', parent_id TEXT REFERENCES element(id) ON DELETE SET NULL, properties TEXT NOT NULL DEFAULT '{}');
  CREATE TABLE relationship (id TEXT PRIMARY KEY, type TEXT NOT NULL, from_id TEXT NOT NULL REFERENCES element(id) ON DELETE CASCADE, to_id TEXT NOT NULL REFERENCES element(id) ON DELETE CASCADE, properties TEXT NOT NULL DEFAULT '{}');
  CREATE TABLE diagram (id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL);
  CREATE TABLE diagram_node (diagram_id TEXT NOT NULL REFERENCES diagram(id) ON DELETE CASCADE, element_id TEXT NOT NULL REFERENCES element(id) ON DELETE CASCADE, x REAL NOT NULL, y REAL NOT NULL, PRIMARY KEY (diagram_id, element_id));
  INSERT INTO meta VALUES ('schema_version', '1');
  INSERT INTO diagram VALUES ('d1', 'class', 'Diagram 1');
  INSERT INTO element (id, type, name, properties) VALUES ('e1', 'class', 'Legacy', '{"attributes":[]}');
  INSERT INTO diagram_node VALUES ('d1', 'e1', 40, 40);
`)
old.close()


app = await _electron.launch({ executablePath: String(electronPath), args: ['.', legacy, settingsFlag] })
page = await app.firstWindow()
await page.locator('.class-node').getByText('Legacy').waitFor()
await page.getByRole('button', { name: 'Board', exact: true }).click()
await page.getByRole('button', { name: 'Add task to Backlog' }).click()
await page.getByRole('region', { name: 'Backlog' }).getByRole('button', { name: /New task/ }).waitFor()
await app.close()

assert.equal(fs.existsSync(`${legacy}.v1.bak`), true, 'backup of the old file should exist')
const upgraded = new Database(legacy, { readonly: true })
assert.equal(upgraded.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get().value, '2')
assert.equal(upgraded.prepare('SELECT COUNT(*) AS n FROM task').get().n, 1)
upgraded.close()
for (const f of [legacy, `${legacy}.v1.bak`]) fs.rmSync(f)
console.log('smoke test passed')
