import { useEffect, useState } from 'react'


/* =========================
   Home
   ========================= */

type Recent = { file: string; name: string; folder: string }

export default function Home() {
  const [recent, setRecent] = useState<Recent[]>([])

  // The list is read each time Home appears, so it is up to date after a project is closed.
  useEffect(() => {
    window.aekumi.recent().then(setRecent)
  }, [])

  return (
    <div className="welcome">
      <img className="welcome-mark" src={`${import.meta.env.BASE_URL}icons/aekumi-symbol.svg`} width={64} height={64} alt="" />
      <h1>aekumi</h1>
      <div className="welcome-actions">
        <button className="button button-primary button-large" onClick={() => window.aekumi.create()}>New project</button>
        <button className="button button-large" onClick={() => window.aekumi.open()}>Open project</button>
      </div>
      {recent.length > 0 && (
        <div className="recent">
          <div className="section-label">Recent</div>
          <ul>
            {recent.map((r) => (
              <li key={r.file}>
                <button onClick={() => window.aekumi.openFile(r.file)}>
                  <span className="recent-name">{r.name}</span>
                  <span className="recent-folder">{r.folder}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
