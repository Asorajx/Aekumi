import { useEffect, useState } from 'react'
import ContextMenu from '../components/ContextMenu'
import { FolderIcon, PlusIcon } from '../components/icons'
import { mod } from '../core/shortcuts'
import { ago } from '../../shared/recent'


/* =========================
   Home
   ========================= */

type Recent = { file: string; name: string; folder: string; changedAt: number }
type Recovered = { file: string; savedAt: number }

export default function Home() {
  const [recent, setRecent] = useState<Recent[]>([])
  const [recovered, setRecovered] = useState<Recovered[]>([])
  const [menu, setMenu] = useState<{ x: number; y: number; file: string } | null>(null)
  const [dropping, setDropping] = useState(false)

  // The list is read each time Home appears, so it is up to date after a project is closed.
  useEffect(() => {
    window.aekumi.recent().then(setRecent)
    window.aekumi.recovered().then(setRecovered)
  }, [])

  const forget = (file: string) => window.aekumi.forgetRecent(file).then(() => setRecent((all) => all.filter((r) => r.file !== file)))
  // A project file dropped anywhere on the page is opened. Other files are ignored.
  const project = (e: React.DragEvent) => [...e.dataTransfer.files].find((f) => f.name.toLowerCase().endsWith('.aekumi'))
  const drop = (e: React.DragEvent) => {
    e.preventDefault()
    setDropping(false)
    const file = project(e)
    if (file) window.aekumi.openFile(window.aekumi.pathOf(file))
  }

  const discard = (file: string) => window.aekumi.discard(file).then((removed) => removed && setRecovered((all) => all.filter((r) => r.file !== file)))

  return (
    <div
      className={`welcome${dropping ? ' dropping' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDropping(false)}
      onDrop={drop}
    >
      <img className="welcome-mark" src={`${import.meta.env.BASE_URL}icons/aekumi-symbol.svg`} width={64} height={64} alt="" />
      <h1>aekumi</h1>
      <div className="welcome-actions">
        <button className="button button-primary button-large" data-tip="New project" data-shortcut={`${mod}N`} onClick={() => window.aekumi.create()}><PlusIcon />New project</button>
        <button className="button button-large" data-tip="Open project" data-shortcut={`${mod}O`} onClick={() => window.aekumi.open()}><FolderIcon />Open project</button>
      </div>
      {recovered.length > 0 && (
        <div className="recent">
          <div className="section-label">Unsaved</div>
          <ul>
            {recovered.map((r) => (
              <li key={r.file} className="recovered">
                <span className="recent-name">Untitled</span>
                <span className="recent-folder">{new Date(r.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                <button onClick={() => window.aekumi.restore(r.file)}>Restore</button>
                <button className="button-danger" onClick={() => discard(r.file)}>Discard</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {recent.length > 0 && (
        <div className="recent">
          <div className="section-label">Recent</div>
          <ul>
            {recent.map((r) => (
              <li key={r.file}>
                <button
                  onClick={() => window.aekumi.openFile(r.file)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setMenu({ x: e.clientX, y: e.clientY, file: r.file })
                  }}
                >
                  <span className="recent-name">{r.name}</span>
                  <span className="recent-folder">{r.folder}</span>
                  <span className="recent-time">{ago(r.changedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Open', onSelect: () => window.aekumi.openFile(menu.file) },
            { label: 'Show in folder', onSelect: () => window.aekumi.revealRecent(menu.file) },
            'separator',
            { label: 'Remove from list', onSelect: () => forget(menu.file) },
          ]}
        />
      )}
    </div>
  )
}
