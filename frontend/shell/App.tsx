import { useEffect, useState } from 'react'
import Dialog from '../components/Dialog'
import { answerDialog, showDialog, useDialog } from '../core/dialogs'
import { closeModel, loadModel, markSaved, redo, undo, useModel, windowTitle } from '../core/model'
import Home from './Home'
import Titlebar from './Titlebar'
import Workspace from './Workspace'
import './shell.css'


/* =========================
   App
   ========================= */

export default function App() {
  const model = useModel()
  const dialog = useDialog()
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
    window.aekumi.initial().then((s) => {
      if (s) loadModel(s)
      setReady(true)
    })
    return () => { stopLoaded(); stopSaved(); stopDialog(); stopEdit() }
  }, [])

  useEffect(() => {
    document.title = windowTitle(model)
  }, [model])

  // The window's title bar takes the app's own colours.
  useEffect(() => {
    const css = getComputedStyle(document.documentElement)
    window.aekumi.titlebar(css.getPropertyValue('--bg').trim(), css.getPropertyValue('--text').trim())
  }, [])

  if (!ready) return null

  return (
    <>
      {/* Everything behind a question is switched off until it is answered. */}
      <div className="app" inert={dialog ? true : undefined}>
        <Titlebar />
        {model.file ? <Workspace key={model.session} view={view} onView={setView} activeId={activeId} onOpenId={setOpenId} /> : <Home />}
      </div>
      {dialog && <Dialog request={dialog} onAnswer={answerDialog} />}
    </>
  )
}
