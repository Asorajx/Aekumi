import { useEffect, useState } from 'react'
import Dialog from '../components/Dialog'
import Toast from '../components/Toast'
import Tooltip from '../components/Tooltip'
import { answerDialog, showDialog, useDialog } from '../core/dialogs'
import { closeModel, loadModel, markSaved, redo, undo, useModel, windowTitle } from '../core/model'
import { openSettings, useSettingsOpen } from '../core/settingsPage'
import { startUpdates } from '../core/updates'
import Home from './Home'
import SaveBanner from './SaveBanner'
import Settings from './Settings'
import Titlebar from './Titlebar'
import Workspace from './Workspace'
import { useApplyAppearance } from './useAppearance'
import './shell.css'


/* =========================
   App
   ========================= */

export default function App() {
  const model = useModel()
  const dialog = useDialog()
  const settings = useSettingsOpen()
  const [ready, setReady] = useState(false)
  const [view, setView] = useState<'model' | 'board'>('model')
  const [openId, setOpenId] = useState('')

  // The diagram on screen. It falls back to the first one when the open one was deleted or the project changed.
  const activeId = model.diagrams[openId] ? openId : Object.keys(model.diagrams)[0] ?? ''

  // Each project opens on the model.
  useEffect(() => setView('model'), [model.session])

  // Picks up a file passed on the command line, then follows the menu and buttons.
  useEffect(() => {
    const stopLoaded = window.aekumi.onLoaded((s) => (s ? loadModel(s) : closeModel()))
    const stopSaved = window.aekumi.onSaved(markSaved)
    const stopDialog = window.aekumi.onDialog(showDialog)
    const stopEdit = window.aekumi.onEdit((action) => (action === 'undo' ? undo() : redo()))
    const stopUpdates = startUpdates()
    window.aekumi.initial().then((s) => {
      if (s) loadModel(s)
      setReady(true)
    })
    return () => { stopLoaded(); stopSaved(); stopDialog(); stopEdit(); stopUpdates() }
  }, [])

  useEffect(() => {
    document.title = windowTitle(model)
  }, [model])

  // The appearance, and the window's title bar, which takes the app's own colours.
  useApplyAppearance()

  // Undo and Redo by the keys are the app's own. Without this, once something was typed in a field, such as the search, the browser undoes that text first,
  // also from the canvas, and the key never reaches the menu. A field that has the focus keeps its own undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (key !== 'z' && key !== 'y')) return
      if ((document.activeElement as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Ctrl+, opens Settings, in the project and on the start page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === ',') {
        e.preventDefault()
        openSettings()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!ready) return null

  return (
    <>
      {/* Everything behind a question is switched off until it is answered. */}
      <div className="app" inert={dialog ? true : undefined}>
        <Titlebar view={view} onView={setView} />
        <SaveBanner />
        {/* The workspace stays mounted while Settings is open, so the view, diagram, selection and zoom are as they were. */}
        <div className="app-body">
          <div className="app-body" inert={settings ? true : undefined}>
            {model.file ? <Workspace key={model.session} view={view} onView={setView} activeId={activeId} onOpenId={setOpenId} /> : <Home />}
          </div>
          {settings && <Settings />}
        </div>
      </div>
      <Toast />
      <Tooltip />
      {dialog && <Dialog request={dialog} onAnswer={answerDialog} />}
    </>
  )
}
