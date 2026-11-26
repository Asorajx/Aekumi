
/* =========================
   Home
   ========================= */

export default function Home() {
  return (
    <div className="welcome">
      <img className="welcome-mark" src={`${import.meta.env.BASE_URL}icons/aekumi-symbol.svg`} width={64} height={64} alt="" />
      <h1>aekumi</h1>
      <div className="welcome-actions">
        <button className="button button-primary button-large" onClick={() => window.aekumi.create()}>New project</button>
        <button className="button button-large" onClick={() => window.aekumi.open()}>Open project</button>
      </div>
    </div>
  )
}
